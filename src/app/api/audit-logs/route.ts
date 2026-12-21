import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isAdmin, requireUser } from "@/lib/session";

/**
 * Histórico de atividades.
 * - ADMIN vê tudo e pode filtrar por usuário.
 * - COMERCIAL vê somente as próprias atividades.
 */
export async function GET(req: NextRequest) {
  const guard = await requireUser();
  if (guard.error) return guard.error;
  const { actor } = guard;

  const url = new URL(req.url);
  const entity = url.searchParams.get("entity");
  const entityId = url.searchParams.get("entityId");
  const userParam = url.searchParams.get("user");
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  const take = Math.min(Math.max(Number(url.searchParams.get("take") || 100), 1), 500);

  const userName = isAdmin(actor) ? userParam || undefined : actor.name;
  const createdAt =
    from || to
      ? {
          ...(from ? { gte: new Date(from) } : {}),
          ...(to ? { lte: new Date(to) } : {}),
        }
      : undefined;

  const logs = await prisma.auditLog.findMany({
    where: {
      ...(entity ? { entity } : {}),
      ...(entityId ? { entityId } : {}),
      ...(userName ? { userName } : {}),
      ...(createdAt ? { createdAt } : {}),
      // Comercial não vê movimentações financeiras nem no histórico.
      ...(isAdmin(actor)
        ? {}
        : { NOT: { entity: { in: ["FinancialTransaction", "FinancialInstallment", "MonthlyClosing", "BusinessGoal", "BackupHistory"] } } }),
    },
    orderBy: { createdAt: "desc" },
    take,
    select: {
      id: true,
      action: true,
      entity: true,
      entityId: true,
      description: true,
      userName: true,
      createdAt: true,
    },
  });

  return NextResponse.json(logs);
}
