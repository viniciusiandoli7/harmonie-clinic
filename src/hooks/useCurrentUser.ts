"use client";

import { useSession } from "next-auth/react";

/** Usuário logado no navegador (nome + papel). */
export function useCurrentUser() {
  const { data, status } = useSession();
  const user = data?.user;
  return {
    loading: status === "loading",
    id: user?.id ?? null,
    name: user?.name ?? "",
    firstName: (user?.name ?? "").replace(/^Dra?\.\s*/i, "").split(" ")[0] || "",
    role: user?.role ?? null,
    isAdmin: user?.role === "ADMIN",
  };
}
