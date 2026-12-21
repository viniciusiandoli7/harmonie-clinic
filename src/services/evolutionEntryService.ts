import { prisma } from "@/lib/prisma";
import { schedulePatientReturn } from "@/services/returnSchedulingService";
import { encodeEntryMeta, nextPlanCounters, planBalance, round, type EntryType } from "@/lib/evolutionBalance";
import { formatAmount, unitShort } from "@/lib/treatmentUnits";

export class EvolutionEntryError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

const GENERAL_PLAN_NAME = "Acompanhamento geral";

function nullableText(value: unknown) {
  const text = String(value ?? "").trim();
  return text || null;
}

export function validateImageUrls(value: unknown) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) throw new EvolutionEntryError("Formato de imagens inválido.");
  const urls = value.filter((item): item is string => typeof item === "string" && /^https:\/\//i.test(item));
  if (urls.length !== value.length) {
    throw new EvolutionEntryError("As fotos precisam estar armazenadas externamente antes de salvar o prontuário.");
  }
  return urls.slice(0, 20);
}

/** Plano "Acompanhamento geral" (sem saldo) para registros que não consomem tratamento. */
async function getOrCreateGeneralPlan(patientId: string) {
  const existing = await prisma.clinicalEvolutionPlan.findFirst({
    where: { patientId, treatmentName: GENERAL_PLAN_NAME, totalAmount: 0 },
  });
  if (existing) return existing;
  return prisma.clinicalEvolutionPlan.create({
    data: {
      patientId,
      treatmentName: GENERAL_PLAN_NAME,
      packageName: "Registros sem consumo de tratamento",
      totalSessions: 0,
      unit: "SESSAO",
      totalAmount: 0,
      usedAmount: 0,
      status: "ACTIVE",
    },
  });
}

export type EvolutionEntryInput = {
  patientId?: string;
  planId?: string | null;
  sessionDate?: string;
  description?: string;
  bodyMeasurements?: string | null;
  images?: unknown;
  /** Quanto consumiu do saldo (1 sessão, 15 UI...). 0 = só acompanhamento. */
  amountUsed?: number | null;
  /** Compatibilidade com o formulário antigo. */
  entryType?: string;
  performedProcedure?: string | null;
  patientSignatureName?: string | null;
  signatureImage?: string | null;
  recommendedReturn?: string | null;
  returnTime?: string | null;
};

export async function createEvolutionEntry(input: EvolutionEntryInput) {
  const description = nullableText(input.description);
  if (!description) throw new EvolutionEntryError("Descreva o registro desta evolução.");

  let plan = input.planId
    ? await prisma.clinicalEvolutionPlan.findUnique({ where: { id: input.planId } })
    : null;
  if (input.planId && !plan) throw new EvolutionEntryError("Tratamento não encontrado.", 404);
  if (!plan) {
    if (!input.patientId) throw new EvolutionEntryError("Paciente não informado.");
    plan = await getOrCreateGeneralPlan(input.patientId);
  }

  const balance = planBalance(plan);

  // Quanto consome: valor explícito, ou regra antiga (Sessão realizada = 1 sessão).
  let amount: number;
  if (input.amountUsed !== undefined && input.amountUsed !== null && String(input.amountUsed) !== "") {
    amount = round(Number(input.amountUsed));
  } else {
    const legacyType = String(input.entryType || "SESSION").toUpperCase();
    amount = legacyType === "SESSION" && !balance.isGeneral ? 1 : 0;
  }
  if (!Number.isFinite(amount) || amount < 0) throw new EvolutionEntryError("Quantidade utilizada inválida.");
  if (balance.isGeneral) amount = 0;

  if (amount > 0 && amount > balance.remaining + 1e-9) {
    throw new EvolutionEntryError(
      `Saldo insuficiente em ${plan.treatmentName}: restam ${formatAmount(balance.remaining)} ${unitShort(balance.unit)}.` +
        " Ajuste a quantidade ou registre como acompanhamento (sem consumo).",
    );
  }

  const entryType: EntryType = amount > 0 ? "SESSION" : String(input.entryType).toUpperCase() === "RETURN" ? "RETURN" : "FOLLOW_UP";
  const lastSession = await prisma.clinicalEvolutionSession.findFirst({
    where: { planId: plan.id },
    orderBy: { sessionNumber: "desc" },
    select: { sessionNumber: true },
  });

  const created = await prisma.clinicalEvolutionSession.create({
    data: {
      planId: plan.id,
      sessionNumber: (lastSession?.sessionNumber || 0) + 1,
      sessionDate: input.sessionDate ? new Date(input.sessionDate) : new Date(),
      performedProcedure: nullableText(input.performedProcedure) || plan.treatmentName,
      bodyMeasurements: encodeEntryMeta(entryType, nullableText(input.bodyMeasurements)),
      clinicalNotes: description,
      amountUsed: amount,
      patientSignatureName: nullableText(input.patientSignatureName),
      signatureImage: input.signatureImage || null,
      signedAt: input.signatureImage ? new Date() : null,
      imagesJson: validateImageUrls(input.images),
    },
  });

  if (amount > 0) {
    await prisma.clinicalEvolutionPlan.update({ where: { id: plan.id }, data: nextPlanCounters(plan, amount) });
  }

  if (input.recommendedReturn) {
    await schedulePatientReturn({
      patientId: plan.patientId,
      procedureName: nullableText(input.performedProcedure) || plan.treatmentName,
      returnDate: input.recommendedReturn,
      returnTime: input.returnTime ?? undefined,
      notes: "Retorno definido ao registrar evolução do prontuário.",
      sourceRef: `clinicalEvolutionSession:${created.id}; clinicalEvolutionPlan:${plan.id}`,
    });
  }

  return created;
}
