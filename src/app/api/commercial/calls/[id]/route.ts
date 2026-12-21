import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { ownsRecord } from "@/lib/commercialScope";

type Ctx = { params: Promise<{ id: string }> };

export async function DELETE(_: NextRequest, ctx: Ctx) {
  const guard = await requireUser();
  if ("error" in guard) return guard.error;
  const { id } = await ctx.params;
  const call = await prisma.commercialCall.findUnique({ where: { id } });
  if (!call) return NextResponse.json({ error: "Ligação não encontrada." }, { status: 404 });
  if (!ownsRecord(guard.actor, call)) return NextResponse.json({ error: "Você só pode excluir as suas ligações." }, { status: 403 });
  await prisma.commercialCall.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
