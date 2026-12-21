import { NextResponse } from "next/server";
import { requireUser } from "@/lib/session";
import { createEvolutionEntry, EvolutionEntryError } from "@/services/evolutionEntryService";

type Ctx = {
  params: Promise<{ id: string }>;
};

/** Registra uma evolução dentro de um tratamento específico (mantido por compatibilidade). */
export async function POST(req: Request, ctx: Ctx) {
  const guard = await requireUser();
  if (guard.error) return guard.error;

  try {
    const { id } = await ctx.params;
    const body = await req.json().catch(() => ({}));
    const created = await createEvolutionEntry({
      ...body,
      planId: id,
      description: body.description ?? body.clinicalNotes,
    });
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    if (error instanceof EvolutionEntryError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Erro ao criar evolução clínica:", error);
    return NextResponse.json({ error: "Erro ao salvar a evolução." }, { status: 500 });
  }
}
