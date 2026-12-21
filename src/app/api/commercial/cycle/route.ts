import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { AUTO_GOAL_NOTE, createBusinessGoalRaw, getBusinessGoalByMonthRaw, updateBusinessGoalRaw } from "@/lib/goalsSql";
import { requireAdmin, requireUser } from "@/lib/session";
import { createAuditLog } from "@/lib/audit";
import { getActiveCycle, isValidDay, todaySaoPaulo } from "@/services/dailyReportService";

const toDay = (value: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(value);

/** Meta em vigor (a mesma do Executivo). Toda a equipe vê. */
export async function GET() {
  const guard = await requireUser();
  if ("error" in guard) return guard.error;
  const cycle = await getActiveCycle(todaySaoPaulo());
  return NextResponse.json({ start: toDay(cycle.start), end: toDay(cycle.end), goal: cycle.goal, defined: cycle.defined });
}

/**
 * Define o período e o valor da meta (somente a Dra.). Grava na meta do Executivo
 * (BusinessGoal do mês em que o período começa), então só existe uma meta no sistema.
 */
export async function PUT(req: NextRequest) {
  const guard = await requireAdmin();
  if ("error" in guard) return guard.error;
  const body = await req.json().catch(() => ({}));
  const goal = Number(body?.goal);

  if (!isValidDay(body?.start) || !isValidDay(body?.end)) {
    return NextResponse.json({ error: "Informe o início e o fim do período." }, { status: 400 });
  }
  if (body.end < body.start) {
    return NextResponse.json({ error: "O fim do período precisa ser depois do início." }, { status: 400 });
  }
  if (!Number.isFinite(goal) || goal <= 0) {
    return NextResponse.json({ error: "Informe uma meta maior que zero." }, { status: 400 });
  }

  const month = String(body.start).slice(0, 7);
  const startDate = new Date(`${body.start}T00:00:00.000Z`);
  const endDate = new Date(`${body.end}T00:00:00.000Z`);
  const existing = await getBusinessGoalByMonthRaw(prisma as any, month);

  // Uma meta por mês de início: não deixa o próximo período apagar o que está em vigor.
  const today = todaySaoPaulo();
  if (existing?.startDate && existing?.endDate) {
    const currentStart = new Date(existing.startDate).toISOString().slice(0, 10);
    const currentEnd = new Date(existing.endDate).toISOString().slice(0, 10);
    const runningNow = currentStart <= today && today <= currentEnd;
    if (runningNow && body.start > today && body.start !== currentStart) {
      const br = (d: string) => d.split("-").reverse().join("/");
      return NextResponse.json(
        { error: `A meta de ${br(currentStart)} a ${br(currentEnd)} está em vigor. Para planejar a próxima, comece o período no mês seguinte ou ajuste o período atual.` },
        { status: 409 },
      );
    }
  }
  const before = existing ? { startDate: existing.startDate, endDate: existing.endDate, revenueGoal: existing.revenueGoal } : null;
  const saved = existing
    ? await updateBusinessGoalRaw(prisma as any, month, {
        startDate,
        endDate,
        revenueGoal: goal,
        ...(existing.notes === AUTO_GOAL_NOTE ? { notes: null } : {}),
      })
    : await createBusinessGoalRaw(prisma as any, {
        month,
        startDate,
        endDate,
        revenueGoal: goal,
        patientGoal: 25,
        evaluationGoal: 15,
        conversionGoal: 60,
        averageTicketGoal: 1200,
        notes: null,
      });

  await createAuditLog({
    action: existing ? "UPDATE" : "CREATE",
    entity: "BusinessGoal",
    entityId: saved?.id,
    description: `Meta ${body.start} a ${body.end}: ${goal}`,
    beforeJson: before,
    afterJson: { startDate, endDate, revenueGoal: goal },
  }).catch(() => null);

  return NextResponse.json({ start: body.start, end: body.end, goal, defined: true });
}
