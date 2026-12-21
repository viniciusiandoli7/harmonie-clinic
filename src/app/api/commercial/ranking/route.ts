import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/session";
import { getMonthRanking, normalizeMonth } from "@/services/commercialService";

/** Ranking do mês entre as comerciais (visível para toda a equipe). */
export async function GET(req: NextRequest) {
  const guard = await requireUser();
  if ("error" in guard) return guard.error;
  const month = normalizeMonth(req.nextUrl.searchParams.get("month"));
  try {
    return NextResponse.json({ month, ranking: await getMonthRanking(month) });
  } catch (error) {
    console.error("Erro ao montar o ranking:", error);
    return NextResponse.json({ error: "Não foi possível carregar o ranking." }, { status: 500 });
  }
}
