import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createAuditLog } from "@/lib/audit";
import { requireUser } from "@/lib/session";
import { CONVERSION_STATUSES, sellerScope } from "@/lib/commercialScope";
import { monthRange } from "@/services/commercialService";

const n = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);

/**
 * Oportunidades (avaliações) trabalhadas pela comercial.
 * ?patientId= histórico da paciente; ?month=YYYY-MM oportunidades do mês.
 * COMERCIAL vê só as próprias no filtro por mês.
 */
export async function GET(req: NextRequest) {
  const guard = await requireUser();
  if ("error" in guard) return guard.error;
  const url = new URL(req.url);
  const patientId = url.searchParams.get("patientId") || undefined;
  const month = url.searchParams.get("month");
  const where: any = {};
  if (patientId) where.patientId = patientId;
  if (month && /^\d{4}-\d{2}$/.test(month)) {
    const { start, end } = monthRange(month);
    where.evaluationDate = { gte: start, lt: end };
    Object.assign(where, sellerScope(guard.actor));
  }
  const rows = await prisma.evaluationConversion.findMany({
    where,
    include: { patient: { select: { id: true, name: true, phone: true, crmSource: true } } },
    orderBy: { evaluationDate: "desc" },
    take: 500,
  });
  return NextResponse.json(rows);
}

export async function POST(req: NextRequest) {
  const guard = await requireUser();
  if ("error" in guard) return guard.error;
  const body = await req.json().catch(() => ({}));
  if (!body.patientId) return NextResponse.json({ error: "Paciente é obrigatória." }, { status: 400 });
  const status = CONVERSION_STATUSES.includes(body.status) ? body.status : "FOLLOW_UP";
  const conversion = await prisma.evaluationConversion.create({
    data: {
      patientId: body.patientId,
      evaluationDate: body.evaluationDate ? new Date(body.evaluationDate) : new Date(),
      proposedPlan: body.proposedPlan || null,
      proposedValue: n(body.proposedValue),
      closedValue: n(body.closedValue),
      status,
      lostReason: body.lostReason || null,
      followUpDate: body.followUpDate ? new Date(body.followUpDate) : null,
      notes: body.notes || null,
      sellerId: guard.actor.id,
      sellerName: guard.actor.name,
    },
  });
  await prisma.patient.update({
    where: { id: body.patientId },
    data: {
      conversionStatus: conversion.status,
      proposedValue: conversion.proposedValue,
      closedValue: conversion.closedValue,
      lostReason: conversion.lostReason,
      firstEvaluationAt: conversion.evaluationDate,
      nextSuggestedAt: conversion.followUpDate,
    },
  });
  await createAuditLog({ action: "CREATE", entity: "EvaluationConversion", entityId: conversion.id, description: "Oportunidade comercial registrada.", afterJson: conversion });
  return NextResponse.json(conversion, { status: 201 });
}
