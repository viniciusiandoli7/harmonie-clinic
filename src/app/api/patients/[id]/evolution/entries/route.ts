import { NextResponse } from "next/server";
import { requireUser } from "@/lib/session";
import { createEvolutionEntry, EvolutionEntryError } from "@/services/evolutionEntryService";

type Ctx = { params: Promise<{ id: string }> };

/**
 * Evolução única da paciente: um só formulário (foto, dia, descrição) e,
 * opcionalmente, o tratamento e a quantidade utilizada (1 sessão, 15 UI, 0,5 ml...).
 */
export async function POST(req: Request, ctx: Ctx) {
  const guard = await requireUser();
  if (guard.error) return guard.error;

  try {
    const { id } = await ctx.params;
    const body = await req.json().catch(() => ({}));
    const created = await createEvolutionEntry({ ...body, patientId: id, planId: body.planId || null });
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    if (error instanceof EvolutionEntryError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Erro ao registrar evolução:", error);
    return NextResponse.json({ error: "Erro ao salvar a evolução." }, { status: 500 });
  }
}
