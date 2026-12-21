import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import {
  DEFAULT_CYCLE_GOAL,
  buildDailySummary,
  getDailyDraft,
  isValidDay,
  reportAsText,
  todaySaoPaulo,
  type PendingItem,
  type Seller,
} from "@/services/dailyReportService";

/**
 * Fechamento diário da comercial.
 * COMERCIAL: o próprio relatório do dia (rascunho pré-preenchido se ainda não existir).
 * ADMIN: ?seller=<id> abre o relatório de uma vendedora; sem seller, visão do dia de toda a equipe.
 */
export async function GET(req: NextRequest) {
  const guard = await requireUser();
  if ("error" in guard) return guard.error;
  const { actor } = guard;
  const params = req.nextUrl.searchParams;
  const day = isValidDay(params.get("date")) ? (params.get("date") as string) : todaySaoPaulo();

  try {
    if (actor.role === "ADMIN") {
      const sellerId = params.get("seller");
      if (sellerId) {
        const user = await prisma.user.findUnique({ where: { id: sellerId }, select: { id: true, name: true } });
        if (!user) return NextResponse.json({ error: "Vendedora não encontrada." }, { status: 404 });
        const draft = await getDailyDraft({ id: user.id, name: user.name }, day);
        return NextResponse.json({ ...draft, date: day, text: reportAsText(draft.report as any, draft.summary) });
      }

      const sellers = await prisma.user.findMany({
        where: { role: "COMERCIAL", isActive: true },
        select: { id: true, name: true },
        orderBy: { name: "asc" },
      });
      const reports = await prisma.dailyReport.findMany({ where: { date: day } });
      const team = await Promise.all(
        sellers.map(async (seller) => {
          const report = reports.find((r) => r.sellerId === seller.id || r.sellerName === seller.name) || null;
          const draft = await getDailyDraft({ id: seller.id, name: seller.name }, day);
          return {
            seller,
            submittedAt: report?.submittedAt ?? null,
            updatedAt: report?.updatedAt ?? null,
            report: draft.report,
            summary: draft.summary,
            text: reportAsText(draft.report as any, draft.summary),
          };
        }),
      );
      return NextResponse.json({ date: day, isAdmin: true, team });
    }

    const seller: Seller = { id: actor.id, name: actor.name };
    const draft = await getDailyDraft(seller, day);
    return NextResponse.json({ ...draft, date: day, isAdmin: false, text: reportAsText(draft.report as any, draft.summary) });
  } catch (error) {
    console.error("Erro ao carregar fechamento diário:", error);
    return NextResponse.json({ error: "Não foi possível carregar o fechamento do dia." }, { status: 500 });
  }
}

function cleanText(value: unknown, max = 4000) {
  return typeof value === "string" ? value.slice(0, max) : null;
}

function parseDate(value: unknown) {
  if (typeof value !== "string" || !value) return null;
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00-03:00` : value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Salva (rascunho) ou envia (submit: true) o fechamento do dia da própria conta. */
export async function PUT(req: NextRequest) {
  const guard = await requireUser();
  if ("error" in guard) return guard.error;
  const { actor } = guard;
  const body = await req.json().catch(() => ({}));

  const day = isValidDay(body?.date) ? (body.date as string) : todaySaoPaulo();
  if (day > todaySaoPaulo()) return NextResponse.json({ error: "Não dá para fechar um dia que ainda não chegou." }, { status: 400 });

  const cycleStart = parseDate(body?.cycleStart);
  let cycleEnd = parseDate(body?.cycleEnd);
  if (cycleEnd && body?.cycleEnd && /^\d{4}-\d{2}-\d{2}$/.test(body.cycleEnd)) {
    cycleEnd = new Date(cycleEnd.getTime() + 24 * 60 * 60 * 1000 - 1); // fim do dia
  }
  if (cycleStart && cycleEnd && cycleEnd < cycleStart) {
    return NextResponse.json({ error: "O fim do ciclo precisa ser depois do início." }, { status: 400 });
  }

  const pending: PendingItem[] = Array.isArray(body?.pending)
    ? body.pending
        .map((p: any) => ({ text: String(p?.text || "").trim().slice(0, 300), done: Boolean(p?.done) }))
        .filter((p: PendingItem) => p.text)
        .slice(0, 60)
    : [];

  const goal = Number(body?.cycleGoal);
  const data = {
    sellerId: actor.id,
    sellerName: actor.name,
    date: day,
    cycleStart,
    cycleEnd,
    cycleGoal: Number.isFinite(goal) && goal > 0 ? goal : DEFAULT_CYCLE_GOAL,
    videoPosted: Boolean(body?.videoPosted),
    newContacts: Math.max(0, Math.min(9999, Math.round(Number(body?.newContacts) || 0))),
    answeredCalls: Math.max(0, Math.min(9999, Math.round(Number(body?.answeredCalls) || 0))),
    recoveryCalls: cleanText(body?.recoveryCalls),
    broadcastDone: Boolean(body?.broadcastDone),
    broadcastNotes: cleanText(body?.broadcastNotes),
    pendingJson: pending,
    notes: cleanText(body?.notes),
  };

  const submit = Boolean(body?.submit);
  let summaryJson: any = undefined;
  if (submit && data.cycleStart && data.cycleEnd) {
    summaryJson = await buildDailySummary({ id: actor.id, name: actor.name }, day, data.cycleStart, data.cycleEnd, data.cycleGoal);
  }

  const saved = await prisma.dailyReport.upsert({
    where: { sellerName_date: { sellerName: actor.name, date: day } },
    create: { ...data, ...(submit ? { submittedAt: new Date(), summaryJson } : {}) },
    update: { ...data, ...(submit ? { submittedAt: new Date(), summaryJson } : {}) },
  });

  if (submit) {
    await prisma.auditLog
      .create({
        data: {
          action: "UPDATE",
          entity: "DailyReport",
          entityId: saved.id,
          userName: actor.name,
          userId: actor.id,
          description: `Fechamento do dia ${day.split("-").reverse().join("/")} enviado`,
        },
      })
      .catch(() => null);
  }

  return NextResponse.json(saved);
}
