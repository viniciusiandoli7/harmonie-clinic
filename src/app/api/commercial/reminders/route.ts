import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";

const ACTIVE_STATUSES = ["SCHEDULED", "CONFIRMED", "RETURN", "FIT_IN"] as const;

function tomorrowSaoPaulo() {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
  const date = new Date(`${today}T12:00:00-03:00`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

/** Consultas do dia (padrão: amanhã) para enviar o lembrete por WhatsApp. */
export async function GET(req: NextRequest) {
  const guard = await requireUser();
  if ("error" in guard) return guard.error;
  const raw = req.nextUrl.searchParams.get("date");
  const day = raw && /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : tomorrowSaoPaulo();
  const start = new Date(`${day}T00:00:00-03:00`);
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);

  const appointments = await prisma.appointment.findMany({
    where: { date: { gte: start, lt: end }, status: { in: [...ACTIVE_STATUSES] } },
    select: {
      id: true,
      date: true,
      room: true,
      status: true,
      procedureName: true,
      durationMinutes: true,
      reminderSentAt: true,
      patient: { select: { id: true, name: true, phone: true } },
    },
    orderBy: { date: "asc" },
  });
  return NextResponse.json({ date: day, appointments });
}
