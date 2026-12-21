import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { hashPassword, validatePasswordStrength, verifyPassword } from "@/lib/password";

/** Qualquer usuário logado pode trocar a própria senha. */
export async function PATCH(req: NextRequest) {
  const guard = await requireUser();
  if (guard.error) return guard.error;
  if (!guard.actor.id) return NextResponse.json({ error: "Sessão antiga: saia e entre novamente." }, { status: 400 });

  const body = await req.json().catch(() => ({}));
  const currentPassword = String(body.currentPassword || "");
  const newPassword = String(body.newPassword || "");

  const user = await prisma.user.findUnique({ where: { id: guard.actor.id } });
  if (!user || !verifyPassword(currentPassword, user.passwordHash)) {
    return NextResponse.json({ error: "Senha atual incorreta." }, { status: 400 });
  }

  const weak = validatePasswordStrength(newPassword);
  if (weak) return NextResponse.json({ error: weak }, { status: 400 });

  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: hashPassword(newPassword) } });
  return NextResponse.json({ ok: true });
}
