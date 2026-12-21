import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { sellerScope } from "@/lib/commercialScope";
import { monthRange, normalizeMonth } from "@/services/commercialService";

export async function GET(req: NextRequest) {
  const guard = await requireUser();
  if ("error" in guard) return guard.error;
  const { start, end } = monthRange(normalizeMonth(req.nextUrl.searchParams.get("month")));
  const rows = await prisma.internalFeedback.findMany({
    where: { ...sellerScope(guard.actor), createdAt: { gte: start, lt: end } },
    orderBy: { createdAt: "desc" },
    take: 500,
  });
  const patientIds = [...new Set(rows.map((r) => r.patientId))];
  const patients = await prisma.patient.findMany({ where: { id: { in: patientIds } }, select: { id: true, name: true } });
  const names = new Map(patients.map((p) => [p.id, p.name]));
  return NextResponse.json(rows.map((r) => ({ ...r, patientName: names.get(r.patientId) || "—" })));
}

/** E.4: feedback voluntário e autêntico, um por paciente no mês; a administração aprova. */
export async function POST(req: NextRequest) {
  const guard = await requireUser();
  if ("error" in guard) return guard.error;
  const body = await req.json().catch(() => ({}));
  const patientId = typeof body?.patientId === "string" ? body.patientId : "";
  const content = String(body?.content || "").trim();
  if (!patientId || content.length < 10) {
    return NextResponse.json({ error: "Escolha a paciente e escreva o feedback (mínimo 10 caracteres)." }, { status: 400 });
  }
  const now = new Date();
  const { start, end } = monthRange(normalizeMonth(null));
  const duplicate = await prisma.internalFeedback.findFirst({
    where: { patientId, createdAt: { gte: start, lt: end } },
    select: { sellerName: true },
  });
  if (duplicate) {
    return NextResponse.json({ error: `Esta paciente já tem feedback registrado neste mês (${duplicate.sellerName}).` }, { status: 409 });
  }
  const rating = Number(body?.rating);
  const row = await prisma.internalFeedback.create({
    data: {
      sellerId: guard.actor.id,
      sellerName: guard.actor.name,
      patientId,
      content: content.slice(0, 3000),
      rating: rating >= 1 && rating <= 5 ? Math.round(rating) : null,
      createdAt: now,
    },
  });
  return NextResponse.json(row, { status: 201 });
}
