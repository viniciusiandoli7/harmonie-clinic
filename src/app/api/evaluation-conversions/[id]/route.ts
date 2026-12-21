import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createAuditLog } from "@/lib/audit";
import { requireUser } from "@/lib/session";
import { ownsRecord } from "@/lib/commercialScope";
import { CONVERSION_STATUSES } from "@/lib/commercialScope";

type Ctx = { params: Promise<{ id: string }> };

/** Atualiza o andamento da oportunidade (ex.: follow-up virou fechamento). */
export async function PATCH(req: NextRequest, ctx: Ctx) {
  const guard = await requireUser();
  if ("error" in guard) return guard.error;
  const { id } = await ctx.params;
  const before = await prisma.evaluationConversion.findUnique({ where: { id } });
  if (!before) return NextResponse.json({ error: "Oportunidade não encontrada." }, { status: 404 });
  if (!ownsRecord(guard.actor, before)) return NextResponse.json({ error: "Oportunidade de outra vendedora." }, { status: 403 });

  const body = await req.json().catch(() => ({}));
  const data: Record<string, unknown> = {};
  if (CONVERSION_STATUSES.includes(body.status)) data.status = body.status;
  if (body.closedValue !== undefined) data.closedValue = Number(body.closedValue) || 0;
  if (body.lostReason !== undefined) data.lostReason = body.lostReason || null;
  if (body.notes !== undefined) data.notes = body.notes || null;
  if (body.followUpDate !== undefined) data.followUpDate = body.followUpDate ? new Date(body.followUpDate) : null;

  const updated = await prisma.evaluationConversion.update({ where: { id }, data });
  await prisma.patient
    .update({ where: { id: updated.patientId }, data: { conversionStatus: updated.status, closedValue: updated.closedValue, lostReason: updated.lostReason, nextSuggestedAt: updated.followUpDate } })
    .catch(() => null);
  await createAuditLog({ action: "UPDATE", entity: "EvaluationConversion", entityId: id, description: `Oportunidade atualizada: ${updated.status}`, beforeJson: before, afterJson: updated });
  return NextResponse.json(updated);
}

export async function DELETE(_: NextRequest, ctx: Ctx) {
  const guard = await requireUser();
  if ("error" in guard) return guard.error;
  const { id } = await ctx.params;
  const before = await prisma.evaluationConversion.findUnique({ where: { id } });
  if (!before) return NextResponse.json({ error: "Oportunidade não encontrada." }, { status: 404 });
  if (!ownsRecord(guard.actor, before)) return NextResponse.json({ error: "Oportunidade de outra vendedora." }, { status: 403 });
  await prisma.evaluationConversion.delete({ where: { id } });
  await createAuditLog({ action: "DELETE", entity: "EvaluationConversion", entityId: id, description: "Oportunidade excluída.", beforeJson: before });
  return NextResponse.json({ success: true });
}
