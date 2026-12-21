import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";

type Ctx = { params: Promise<{ id: string }> };

/** action "sent": marca lembrete enviado. action "confirmed": paciente confirmou presença. */
export async function PATCH(req: NextRequest, ctx: Ctx) {
  const guard = await requireUser();
  if ("error" in guard) return guard.error;
  const { id } = await ctx.params;
  const body = await req.json().catch(() => ({}));
  const action = body?.action;
  if (action !== "sent" && action !== "confirmed") {
    return NextResponse.json({ error: "Ação inválida." }, { status: 400 });
  }
  const exists = await prisma.appointment.findUnique({ where: { id }, select: { id: true } });
  if (!exists) return NextResponse.json({ error: "Consulta não encontrada." }, { status: 404 });
  const appointment = await prisma.appointment.update({
    where: { id },
    data: action === "sent" ? { reminderSentAt: new Date() } : { status: "CONFIRMED", reminderSentAt: new Date() },
    select: { id: true, status: true, reminderSentAt: true },
  });
  return NextResponse.json(appointment);
}
