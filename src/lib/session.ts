import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions, type UserRole } from "@/lib/auth";

export type Actor = { id: string | null; name: string; role: UserRole };

/** Usuário logado na requisição atual (ou null fora de uma requisição autenticada). */
export async function getActor(): Promise<Actor | null> {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) return null;
    return {
      id: session.user.id ?? null,
      name: session.user.name || "Usuário",
      role: session.user.role ?? "COMERCIAL",
    };
  } catch {
    // Sem contexto de requisição (scripts, jobs): sem autor.
    return null;
  }
}

export function isAdmin(actor: Actor | null | undefined) {
  return actor?.role === "ADMIN";
}

type Guard = { actor: Actor; error?: undefined } | { actor?: undefined; error: NextResponse };

export async function requireUser(): Promise<Guard> {
  const actor = await getActor();
  if (!actor) return { error: NextResponse.json({ error: "Não autorizado" }, { status: 401 }) };
  return { actor };
}

/** Somente a Dra. Mariana (ADMIN): financeiro, relatórios, metas, usuários. */
export async function requireAdmin(): Promise<Guard> {
  const actor = await getActor();
  if (!actor) return { error: NextResponse.json({ error: "Não autorizado" }, { status: 401 }) };
  if (!isAdmin(actor)) {
    return { error: NextResponse.json({ error: "Acesso restrito à administração (financeiro)." }, { status: 403 }) };
  }
  return { actor };
}

/** Sessão apenas se a conta for ADMIN; caso contrário null (a rota responde 401). */
export async function getAdminSession() {
  const actor = await getActor();
  return isAdmin(actor) ? actor : null;
}
