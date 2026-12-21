import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { deactivatePatient } from "@/services/patientService";

const paramsSchema = z.object({
  id: z.string().min(1, "ID inválido"),
});

type Ctx = {
  params: Promise<{ id: string }>;
};

export async function PATCH(_: Request, context: Ctx) {
  // BLOQUEIO DE SEGURANÇA
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  try {
    const { id } = paramsSchema.parse(await context.params);

    // Só altera o status; paciente inexistente cai no P2025 abaixo.
    const updated = await deactivatePatient(id);

    return NextResponse.json(updated);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2025") {
        return NextResponse.json(
          { error: "Paciente não encontrado" },
          { status: 404 }
        );
      }
    }

    console.error("PATCH /api/patients/[id]/deactivate error:", error);
    return NextResponse.json(
      { error: "Erro ao inativar paciente" },
      { status: 400 }
    );
  }
}
