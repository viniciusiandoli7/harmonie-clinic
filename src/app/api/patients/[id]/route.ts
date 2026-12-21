import { NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createAuditLog } from "@/lib/audit";
import { requireAdmin } from "@/lib/session";
import { buildPatientUpdateData, patientErrorMessage, patientErrorStatus, toAuditJson } from "@/lib/patient-data";

const paramsSchema = z.object({ id: z.string().min(1, "ID inválido") });
type Ctx = { params: Promise<{ id: string }> };

export async function GET(_: Request, context: Ctx) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  try {
    const { id } = paramsSchema.parse(await context.params);

    // O prontuário principal nunca deve depender de módulos opcionais/novos.
    // Primeiro carregamos somente a paciente e a anamnese; a autorização de
    // imagem é enriquecimento secundário e possui fallback para o campo legado.
    const patient = await prisma.patient.findUnique({
      where: { id },
      include: { anamnesis: true },
    });

    if (!patient) return NextResponse.json({ error: "Paciente não encontrado" }, { status: 404 });

    let imageAuthorized = patient.imageAuthorized;
    try {
      const activeImageAuthorizations = await prisma.patientImageAuthorization.count({
        where: { patientId: id, status: "SIGNED" },
      });
      imageAuthorized = activeImageAuthorizations > 0;
    } catch (imageAuthorizationError) {
      // Compatibilidade com ambientes em que a migration de autorização de
      // imagem ainda não foi aplicada. A ficha continua abrindo normalmente.
      console.warn(
        "Autorização de imagem indisponível ao carregar paciente; usando status legado.",
        imageAuthorizationError,
      );
    }

    return NextResponse.json({ ...patient, imageAuthorized });
  } catch (error) {
    console.error("GET /api/patients/[id] error:", error);
    return NextResponse.json({ error: "Não foi possível carregar a paciente. Atualize a página e tente novamente." }, { status: 500 });
  }
}

export async function PATCH(req: Request, context: Ctx) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  try {

    const { id } = paramsSchema.parse(await context.params);
    const body = await req.json();

    const before = await prisma.patient.findUnique({ where: { id }, include: { anamnesis: true } });
    const patient = await prisma.patient.update({
      where: { id },
      data: buildPatientUpdateData(body),
      include: { anamnesis: true },
    });

    await createAuditLog({
      action: "UPDATE",
      entity: "Patient",
      entityId: id,
      description: `Paciente atualizada: ${patient.name}`,
      beforeJson: toAuditJson(before),
      afterJson: toAuditJson(patient),
    });

    return NextResponse.json(patient);
  } catch (error) {
    console.error("PATCH /api/patients/[id] error:", error);
    return NextResponse.json({ error: patientErrorMessage(error) }, { status: patientErrorStatus(error) });
  }
}

export async function DELETE(_: Request, context: Ctx) {
  // Exclusão definitiva só pela administração e só de ficha sem histórico
  // (ex.: cadastro duplicado). Ficha com registros deve ser inativada.
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  try {
    const { id } = paramsSchema.parse(await context.params);

    const [sessions, sales, transactions, contracts, consents, appointments, evolutions] = await Promise.all([
      prisma.clinicalEvolutionSession.count({ where: { plan: { patientId: id } } }),
      prisma.sale.count({ where: { patientId: id } }),
      prisma.financialTransaction.count({ where: { patientId: id } }),
      prisma.patientContract.count({ where: { patientId: id } }),
      prisma.patientConsentDocument.count({ where: { patientId: id } }),
      prisma.appointment.count({ where: { patientId: id } }),
      prisma.clinicalEvolution.count({ where: { patientId: id } }),
    ]);
    if (sessions + sales + transactions + contracts + consents + appointments + evolutions > 0) {
      return NextResponse.json(
        { error: "Esta ficha tem histórico (consultas, evoluções, vendas ou documentos) e não pode ser excluída. Use \"Inativar paciente\" para tirá-la da lista sem perder nada." },
        { status: 409 },
      );
    }

    const before = await prisma.patient.findUnique({ where: { id }, select: { id: true, name: true, phone: true, email: true } });

    await prisma.$transaction([
      prisma.clinicalEvolutionSession.deleteMany({ where: { plan: { patientId: id } } }),
      prisma.clinicalEvolutionPlan.deleteMany({ where: { patientId: id } }),
      (prisma as any).postProcedureTask.deleteMany({ where: { patientId: id } }),
      (prisma as any).evaluationConversion.deleteMany({ where: { patientId: id } }),
      (prisma as any).structuredClinicalEvolution.deleteMany({ where: { patientId: id } }),
      (prisma as any).treatmentPlanStep.deleteMany({ where: { plan: { patientId: id } } }),
      (prisma as any).treatmentPlan.deleteMany({ where: { patientId: id } }),
      prisma.clinicalEvolution.deleteMany({ where: { patientId: id } }),
      prisma.medicalRecord.deleteMany({ where: { patientId: id } }),
      prisma.patientAnamnesis.deleteMany({ where: { patientId: id } }),
      prisma.saleItem.deleteMany({ where: { sale: { patientId: id } } }),
      prisma.salePayment.deleteMany({ where: { sale: { patientId: id } } }),
      (prisma as any).patientPhoto.deleteMany({ where: { patientId: id } }),
      (prisma as any).financialInstallment.updateMany({ where: { patientId: id }, data: { patientId: null } }),
      (prisma as any).inventoryMovement.updateMany({ where: { patientId: id }, data: { patientId: null } }),
      prisma.financialTransaction.deleteMany({ where: { patientId: id } }),
      prisma.sale.deleteMany({ where: { patientId: id } }),
      prisma.patientConsentDocument.deleteMany({ where: { patientId: id } }),
      prisma.patientContract.deleteMany({ where: { patientId: id } }),
      prisma.appointment.deleteMany({ where: { patientId: id } }),
      prisma.patient.delete({ where: { id } }),
    ]);

    await createAuditLog({ action: "DELETE", entity: "Patient", entityId: id, description: `Paciente excluída: ${before?.name || id}`, beforeJson: toAuditJson(before) });

    return NextResponse.json({ message: "Excluído com sucesso" });
  } catch (error) {
    console.error("ERRO CRÍTICO NA EXCLUSÃO:", error);
    return NextResponse.json({ error: "Falha ao excluir registros vinculados." }, { status: 500 });
  }
}
