import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin, requireUser } from "@/lib/session";
import { ownsRecord } from "@/lib/commercialScope";

type Ctx = { params: Promise<{ id: string }> };

/** Aprovação do feedback (somente ADMIN) — só aprovados contam para o bônus. */
export async function PATCH(req: NextRequest, ctx: Ctx) {
  const guard = await requireAdmin();
  if ("error" in guard) return guard.error;
  const { id } = await ctx.params;
  const body = await req.json().catch(() => ({}));
  const row = await prisma.internalFeedback.update({ where: { id }, data: { approved: Boolean(body?.approved) } });
  return NextResponse.json(row);
}

export async function DELETE(_: NextRequest, ctx: Ctx) {
  const guard = await requireUser();
  if ("error" in guard) return guard.error;
  const { id } = await ctx.params;
  const row = await prisma.internalFeedback.findUnique({ where: { id } });
  if (!row) return NextResponse.json({ error: "Feedback não encontrado." }, { status: 404 });
  if (!ownsRecord(guard.actor, row)) return NextResponse.json({ error: "Você só pode excluir os seus feedbacks." }, { status: 403 });
  if (row.approved && guard.actor.role !== "ADMIN") {
    return NextResponse.json({ error: "Feedback já aprovado: só a administração pode excluir." }, { status: 403 });
  }
  await prisma.internalFeedback.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
