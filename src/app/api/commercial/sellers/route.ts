import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";

/** Comerciais ativas que podem constar como vendedor(a) de uma venda (nome e id apenas). */
export async function GET() {
  const guard = await requireUser();
  if ("error" in guard) return guard.error;
  const users = await prisma.user.findMany({
    where: { isActive: true, role: "COMERCIAL" },
    select: { id: true, name: true, role: true },
    orderBy: { name: "asc" },
  });
  return NextResponse.json(users);
}
