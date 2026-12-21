"use client";

import { useEffect, useState } from "react";

export type SellerOption = { id: string; name: string; role: "ADMIN" | "COMERCIAL" };

/** Contas ativas que podem constar como vendedor(a) de uma venda. */
export function useSellers() {
  const [sellers, setSellers] = useState<SellerOption[]>([]);
  useEffect(() => {
    let alive = true;
    fetch("/api/commercial/sellers")
      .then((res) => (res.ok ? res.json() : []))
      .then((list) => alive && setSellers(Array.isArray(list) ? list : []))
      .catch(() => null);
    return () => {
      alive = false;
    };
  }, []);
  return sellers;
}
