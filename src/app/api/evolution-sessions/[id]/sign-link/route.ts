import { randomBytes } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";

type Ctx = { params: Promise<{ id: string }> };

/**
 * Gera (ou reaproveita) o link público para a paciente dar o visto
 * na evolução pelo próprio celular. O link só vale enquanto a evolução
 * não tiver visto; depois de assinado, não pode ser reutilizado.
 */
export async function POST(req: NextRequest, ctx: Ctx) {
  const guard = await requireUser();
  if ("error" in guard) return guard.error;

  const { id } = await ctx.params;
  const session = await prisma.clinicalEvolutionSession.findUnique({
    where: { id },
    select: { id: true, signedAt: true, signToken: true },
  });
  if (!session) return NextResponse.json({ error: "Evolução não encontrada." }, { status: 404 });
  if (session.signedAt) {
    return NextResponse.json({ error: "Esta evolução já tem o visto da paciente." }, { status: 409 });
  }

  let token = session.signToken;
  if (!token) {
    token = randomBytes(24).toString("base64url");
    await prisma.clinicalEvolutionSession.update({ where: { id }, data: { signToken: token } });
  }

  // Mesmo domínio que a equipe está usando (o fetch do navegador envia Origin).
  const origin = req.headers.get("origin") || process.env.NEXTAUTH_URL?.replace(/\/$/, "") || req.nextUrl.origin;
  return NextResponse.json({ token, url: `${origin}/visto/${token}` });
}
