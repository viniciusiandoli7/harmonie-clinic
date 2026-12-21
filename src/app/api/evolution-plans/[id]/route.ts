import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isAdmin, requireUser } from "@/lib/session";
import { planBalance } from "@/lib/evolutionBalance";
import { normalizeTreatmentUnit } from "@/lib/treatmentUnits";

type Ctx = {
  params: Promise<{ id: string }>;
};

/**
 * Ajusta o saldo do tratamento: unidade (sessões, UI, ml...) e quantidade contratada.
 * Ex.: "Botox" vendido como 1 item vira 150 UI. Não altera nenhuma evolução registrada.
 */
export async function PATCH(req: Request, ctx: Ctx) {
  const guard = await requireUser();
  if (guard.error) return guard.error;

  const { id } = await ctx.params;
  const body = await req.json().catch(() => ({}));
  const plan = await prisma.clinicalEvolutionPlan.findUnique({ where: { id } });
  if (!plan) return NextResponse.json({ error: "Tratamento não encontrado." }, { status: 404 });

  const balance = planBalance(plan);
  const unit = body.unit !== undefined ? normalizeTreatmentUnit(body.unit) : balance.unit;
  const totalAmount = body.totalAmount !== undefined ? Number(body.totalAmount) : balance.total;
  if (!Number.isFinite(totalAmount) || totalAmount <= 0) {
    return NextResponse.json({ error: "Informe a quantidade contratada (maior que zero)." }, { status: 400 });
  }
  if (totalAmount < balance.used) {
    return NextResponse.json({ error: `Já foram utilizados ${balance.used}. O total não pode ser menor que isso.` }, { status: 400 });
  }

  const updated = await prisma.clinicalEvolutionPlan.update({
    where: { id },
    data: {
      unit,
      totalAmount,
      usedAmount: balance.used,
      ...(unit === "SESSAO" ? { totalSessions: Math.max(1, Math.round(totalAmount)) } : {}),
      ...(body.treatmentName ? { treatmentName: String(body.treatmentName).trim() } : {}),
      status: plan.status === "CANCELED" ? "CANCELED" : balance.used >= totalAmount ? "FINISHED" : "ACTIVE",
    },
  });
  return NextResponse.json(updated);
}

export async function DELETE(_: Request, ctx: Ctx) {
  const guard = await requireUser();
  if (guard.error) return guard.error;
  // Excluir um tratamento inteiro apaga as evoluções dele: somente ADMIN.
  if (!isAdmin(guard.actor)) {
    return NextResponse.json({ error: "Somente a administração pode excluir um tratamento." }, { status: 403 });
  }

  try {
    const { id } = await ctx.params;

    const plan = await prisma.clinicalEvolutionPlan.findUnique({
      where: { id },
      select: { id: true, patientId: true, treatmentName: true },
    });

    await prisma.$transaction([
      // Remove retornos automáticos criados a partir desse prontuário.
      prisma.appointment.deleteMany({
        where: {
          status: "RETURN",
          notes: { contains: `clinicalEvolutionPlan:${id}` },
        },
      }),
      // Remove alertas antigos/legados de retorno criados antes da agenda automática.
      plan
        ? (prisma as any).postProcedureTask.deleteMany({
            where: {
              patientId: plan.patientId,
              title: { contains: plan.treatmentName, mode: "insensitive" },
            },
          })
        : prisma.clinicalEvolutionSession.deleteMany({ where: { id: "__no_plan__" } }),
      prisma.clinicalEvolutionSession.deleteMany({ where: { planId: id } }),
      prisma.clinicalEvolutionPlan.delete({ where: { id } }),
    ]);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Erro ao deletar plano:", error);
    return NextResponse.json({ error: "Erro ao deletar plano" }, { status: 500 });
  }
}
