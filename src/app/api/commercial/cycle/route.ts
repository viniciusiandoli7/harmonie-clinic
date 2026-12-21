import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin, requireUser } from "@/lib/session";
import { createAuditLog } from "@/lib/audit";
import { getActiveCycle, isValidDay, todaySaoPaulo } from "@/services/dailyReportService";

const toDay = (value: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(value);

/** Ciclo comercial e meta em vigor (toda a equipe vê). */
export async function GET() {
  const guard = await requireUser();
  if ("error" in guard) return guard.error;
  const cycle = await getActiveCycle(todaySaoPaulo());
  return NextResponse.json({ start: toDay(cycle.start), end: toDay(cycle.end), goal: cycle.goal, defined: cycle.defined });
}

/** Define o ciclo e a meta da equipe comercial (somente a Dra.). */
export async function PUT(req: NextRequest) {
  const guard = await requireAdmin();
  if ("error" in guard) return guard.error;
  const body = await req.json().catch(() => ({}));
  const goal = Number(body?.goal);

  if (!isValidDay(body?.start) || !isValidDay(body?.end)) {
    return NextResponse.json({ error: "Informe o início e o fim do ciclo." }, { status: 400 });
  }
  if (body.end < body.start) {
    return NextResponse.json({ error: "O fim do ciclo precisa ser depois do início." }, { status: 400 });
  }
  if (!Number.isFinite(goal) || goal <= 0) {
    return NextResponse.json({ error: "Informe uma meta maior que zero." }, { status: 400 });
  }

  const start = new Date(`${body.start}T00:00:00-03:00`);
  const end = new Date(`${body.end}T23:59:59.999-03:00`);
  const cycle = await prisma.commercialCycle.create({
    data: { start, end, goal, createdByName: guard.actor.name },
  });

  await createAuditLog({
    action: "CREATE",
    entity: "CommercialCycle",
    entityId: cycle.id,
    description: `Ciclo comercial ${body.start} a ${body.end}, meta ${goal}`,
    afterJson: cycle,
  }).catch(() => null);

  return NextResponse.json({ start: body.start, end: body.end, goal, defined: true });
}
