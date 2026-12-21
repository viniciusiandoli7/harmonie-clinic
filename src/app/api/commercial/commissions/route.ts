import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin, requireUser } from "@/lib/session";
import { COLLECTIVE_GOALS, INDIVIDUAL_GOALS, roundMoney } from "@/lib/commission";
import { getMonthCommissions, normalizeMonth } from "@/services/commercialService";

/**
 * Painel de metas e comissões do mês.
 * ADMIN: todas as vendedoras e o fechamento. COMERCIAL: só os próprios números
 * e o percentual da meta coletiva (sem o valor das colegas).
 */
export async function GET(req: NextRequest) {
  const guard = await requireUser();
  if ("error" in guard) return guard.error;
  const { actor } = guard;
  const month = normalizeMonth(req.nextUrl.searchParams.get("month"));

  try {
    const data = await getMonthCommissions(month);
    const collectiveTarget = COLLECTIVE_GOALS[COLLECTIVE_GOALS.length - 1].value;
    const goals = { individual: INDIVIDUAL_GOALS, collective: COLLECTIVE_GOALS };

    if (actor.role === "ADMIN") {
      return NextResponse.json({ ...data, goals, isAdmin: true });
    }

    const mine = data.sellers.filter((s) => (actor.id && s.sellerId === actor.id) || s.sellerName === actor.name);
    const myClosing = data.closings.filter((c) => (actor.id && c.sellerId === actor.id) || c.sellerName === actor.name);
    return NextResponse.json({
      month,
      isAdmin: false,
      goals: { individual: INDIVIDUAL_GOALS, collective: COLLECTIVE_GOALS.map((g) => ({ ...g, reached: data.collective >= g.value })) },
      collectivePct: Math.min(100, Math.round((data.collective / collectiveTarget) * 100)),
      sellers: mine,
      closings: myClosing,
    });
  } catch (error) {
    console.error("Erro ao calcular comissões:", error);
    return NextResponse.json({ error: "Não foi possível calcular as comissões." }, { status: 500 });
  }
}

/**
 * Fechamento do mês (somente ADMIN): grava um retrato do cálculo com ajustes manuais
 * (ex.: estorno de venda de mês anterior, A.1). Pode ser refeito enquanto não pago.
 */
export async function POST(req: NextRequest) {
  const guard = await requireAdmin();
  if ("error" in guard) return guard.error;
  const body = await req.json().catch(() => ({}));
  const month = normalizeMonth(body?.month);
  const adjustments: Record<string, { amount?: number; notes?: string }> = body?.adjustments || {};

  const data = await getMonthCommissions(month);
  if (!data.sellers.length) return NextResponse.json({ error: "Nenhuma vendedora com movimento neste mês." }, { status: 400 });

  const saved = [];
  for (const seller of data.sellers) {
    const adjustment = Number(adjustments[seller.sellerName]?.amount) || 0;
    const notes = adjustments[seller.sellerName]?.notes?.toString().slice(0, 1000) || null;
    const total = roundMoney(seller.total + adjustment);
    const details = { ...seller, adjustment, collective: data.collective };
    saved.push(
      await prisma.commissionClosing.upsert({
        where: { month_sellerName: { month, sellerName: seller.sellerName } },
        create: {
          month,
          sellerName: seller.sellerName,
          sellerId: seller.sellerId ?? null,
          eligible: seller.eligible,
          rate: seller.rate,
          commission: seller.commission,
          bonus: seller.bonusTotal,
          total,
          detailsJson: details as any,
          approvedBy: guard.actor.name,
          notes,
        },
        update: {
          eligible: seller.eligible,
          rate: seller.rate,
          commission: seller.commission,
          bonus: seller.bonusTotal,
          total,
          detailsJson: details as any,
          approvedBy: guard.actor.name,
          approvedAt: new Date(),
          notes,
        },
      }),
    );
  }

  await prisma.auditLog.create({
    data: {
      action: "UPDATE",
      entity: "CommissionClosing",
      entityId: month,
      userName: guard.actor.name,
      userId: guard.actor.id,
      description: `Comissões de ${month} validadas: ${saved.map((s) => `${s.sellerName} R$ ${s.total.toFixed(2)}`).join("; ")}`,
    },
  });

  return NextResponse.json({ success: true, closings: saved });
}

/** Reabre o mês (apaga o fechamento validado). Somente ADMIN. */
export async function DELETE(req: NextRequest) {
  const guard = await requireAdmin();
  if ("error" in guard) return guard.error;
  const month = normalizeMonth(req.nextUrl.searchParams.get("month"));
  const result = await prisma.commissionClosing.deleteMany({ where: { month } });
  await prisma.auditLog.create({
    data: { action: "DELETE", entity: "CommissionClosing", entityId: month, userName: guard.actor.name, userId: guard.actor.id, description: `Fechamento de comissões de ${month} reaberto` },
  });
  return NextResponse.json({ success: true, removed: result.count });
}
