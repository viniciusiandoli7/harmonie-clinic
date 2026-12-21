import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/session";
import { getIdleBalances } from "@/services/commercialService";

/** Pacientes com tratamento pago e saldo parado há X dias (padrão 60). */
export async function GET(req: NextRequest) {
  const guard = await requireUser();
  if ("error" in guard) return guard.error;
  const days = Math.min(365, Math.max(15, Number(req.nextUrl.searchParams.get("days")) || 60));
  return NextResponse.json(await getIdleBalances(days, 200));
}
