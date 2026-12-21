import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { sellerScope } from "@/lib/commercialScope";
import { monthRange, normalizeMonth } from "@/services/commercialService";

const OUTCOMES = ["AGENDOU", "INTERESSE", "RETORNAR", "SEM_INTERESSE", "NAO_ATENDEU"];

export async function GET(req: NextRequest) {
  const guard = await requireUser();
  if ("error" in guard) return guard.error;
  const { start, end } = monthRange(normalizeMonth(req.nextUrl.searchParams.get("month")));
  const calls = await prisma.commercialCall.findMany({
    where: { ...sellerScope(guard.actor), calledAt: { gte: start, lt: end } },
    orderBy: { calledAt: "desc" },
    take: 500,
  });
  return NextResponse.json(calls);
}

/** E.1: ligação precisa ser atendida, real e registrada; sem telefone/contato não entra. */
export async function POST(req: NextRequest) {
  const guard = await requireUser();
  if ("error" in guard) return guard.error;
  const body = await req.json().catch(() => ({}));
  const outcome = OUTCOMES.includes(body?.outcome) ? body.outcome : "INTERESSE";
  const contactName = String(body?.contactName || "").trim().slice(0, 120);
  const phone = String(body?.phone || "").trim().slice(0, 40);
  const patientId = typeof body?.patientId === "string" && body.patientId ? body.patientId : null;
  if (!patientId && !contactName) return NextResponse.json({ error: "Informe a paciente ou o nome do contato." }, { status: 400 });

  const call = await prisma.commercialCall.create({
    data: {
      sellerId: guard.actor.id,
      sellerName: guard.actor.name,
      patientId,
      contactName: contactName || null,
      phone: phone || null,
      answered: outcome !== "NAO_ATENDEU",
      outcome,
      notes: body?.notes ? String(body.notes).slice(0, 2000) : null,
      calledAt: body?.calledAt ? new Date(body.calledAt) : new Date(),
    },
  });
  return NextResponse.json(call, { status: 201 });
}
