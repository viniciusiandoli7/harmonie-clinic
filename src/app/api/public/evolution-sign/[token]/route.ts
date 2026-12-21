import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { amountWithUnit } from "@/lib/treatmentUnits";

type Ctx = { params: Promise<{ token: string }> };

const MAX_SIGNATURE_LENGTH = 600_000; // ~450 KB em base64

function firstName(name?: string | null) {
  return (name || "").trim().split(/\s+/)[0] || "";
}

async function findByToken(token: string) {
  if (!token || token.length < 20) return null;
  return prisma.clinicalEvolutionSession.findUnique({
    where: { signToken: token },
    select: {
      id: true,
      sessionDate: true,
      clinicalNotes: true,
      performedProcedure: true,
      amountUsed: true,
      signedAt: true,
      plan: { select: { treatmentName: true, unit: true, patient: { select: { name: true } } } },
    },
  });
}

/** Dados mínimos da evolução para a paciente conferir antes de dar o visto. */
export async function GET(_: NextRequest, ctx: Ctx) {
  const { token } = await ctx.params;
  const session = await findByToken(token);
  if (!session) return NextResponse.json({ error: "Link inválido ou expirado." }, { status: 404 });

  const unit = session.plan.unit || "SESSAO";
  return NextResponse.json({
    patientFirstName: firstName(session.plan.patient.name),
    treatmentName: session.plan.treatmentName,
    sessionDate: session.sessionDate,
    description: session.clinicalNotes || session.performedProcedure || "",
    used: session.amountUsed && session.amountUsed > 0 ? amountWithUnit(session.amountUsed, unit) : null,
    signedAt: session.signedAt,
  });
}

/** Registra o visto. Depois de assinado, não pode ser sobrescrito. */
export async function POST(req: NextRequest, ctx: Ctx) {
  const { token } = await ctx.params;
  const session = await findByToken(token);
  if (!session) return NextResponse.json({ error: "Link inválido ou expirado." }, { status: 404 });
  if (session.signedAt) {
    return NextResponse.json({ error: "O visto desta evolução já foi registrado." }, { status: 409 });
  }

  const body = await req.json().catch(() => ({}));
  const signatureImage = typeof body.signatureImage === "string" ? body.signatureImage.trim() : "";
  if (!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(signatureImage) || signatureImage.length > MAX_SIGNATURE_LENGTH) {
    return NextResponse.json({ error: "Assinatura inválida. Desenhe novamente e confirme." }, { status: 400 });
  }

  // updateMany com signedAt: null evita dupla assinatura em cliques simultâneos.
  const result = await prisma.clinicalEvolutionSession.updateMany({
    where: { id: session.id, signedAt: null },
    data: {
      signatureImage,
      patientSignatureName: session.plan.patient.name,
      signedAt: new Date(),
    },
  });
  if (result.count === 0) {
    return NextResponse.json({ error: "O visto desta evolução já foi registrado." }, { status: 409 });
  }

  await prisma.auditLog
    .create({
      data: {
        action: "UPDATE",
        entity: "ClinicalEvolutionSession",
        entityId: session.id,
        userName: `Paciente (link): ${session.plan.patient.name}`,
        description: `Visto da paciente registrado pelo celular na evolução de ${session.plan.treatmentName}`,
      },
    })
    .catch(() => null);

  return NextResponse.json({ success: true });
}
