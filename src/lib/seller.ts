import { prisma } from "@/lib/prisma";

/**
 * Comercial escolhida no formulário (venda ou agendamento); precisa ser uma conta ativa.
 * Vazio, inválido ou a própria conta: fica quem está registrando.
 */
export async function resolveSeller(sellerId: unknown, actor: { id: string; name: string }) {
  if (typeof sellerId !== "string" || !sellerId || sellerId === actor.id) return { id: actor.id, name: actor.name };
  const user = await prisma.user.findFirst({ where: { id: sellerId, isActive: true }, select: { id: true, name: true } });
  return user ? { id: user.id, name: user.name } : { id: actor.id, name: actor.name };
}
