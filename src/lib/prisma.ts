import { PrismaClient } from "@prisma/client";

/**
 * Modelos que guardam a autoria (createdById/createdByName).
 * Todo registro criado por um usuário logado recebe automaticamente o nome da conta.
 */
const AUTHORED_MODELS = new Set([
  "Patient",
  "Appointment",
  "BlockedTime",
  "ClinicalEvolution",
  "ClinicalEvolutionPlan",
  "ClinicalEvolutionSession",
  "Sale",
  "PatientContract",
  "FinancialTransaction",
  "PatientPhoto",
  "PostProcedureTask",
  "EvaluationConversion",
  "StructuredClinicalEvolution",
  "InventoryMovement",
  "PatientConsentDocument",
  "PatientImageAuthorization",
  "TreatmentPlan",
]);

/**
 * Modelos sem auditoria manual nas rotas: registramos a atividade automaticamente
 * (quem criou, alterou ou excluiu) para o histórico por usuário.
 */
const AUTO_AUDITED_MODELS = new Set([
  "Appointment",
  "BlockedTime",
  "ClinicalEvolutionPlan",
  "ClinicalEvolutionSession",
  "PatientContract",
  "PatientConsentDocument",
  "PatientAnamnesis",
  "User",
]);

type AnyRecord = Record<string, any>;

function describeRecord(model: string, record: AnyRecord | null | undefined) {
  if (!record || typeof record !== "object") return model;
  const date = record.date || record.sessionDate || record.start;
  const when = date ? new Date(date).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }) : null;
  const label =
    record.procedureName ||
    record.treatmentName ||
    record.performedProcedure ||
    record.title ||
    record.reason ||
    record.name ||
    null;
  const patientName = record.patient?.name || null;
  return [patientName, label, when].filter(Boolean).join(" • ") || model;
}

const ACTION_LABEL: Record<string, string> = {
  create: "CREATE",
  update: "UPDATE",
  upsert: "UPDATE",
  delete: "DELETE",
};

async function currentActor() {
  try {
    const { getActor } = await import("@/lib/session");
    return await getActor();
  } catch {
    return null;
  }
}

function createClient() {
  const base = new PrismaClient({ log: ["error"] });

  return base.$extends({
    query: {
      $allModels: {
        async create({ model, args, query }) {
          const actor = AUTHORED_MODELS.has(model) || AUTO_AUDITED_MODELS.has(model) ? await currentActor() : null;
          const data = (args as AnyRecord).data as AnyRecord | undefined;
          if (actor && data && AUTHORED_MODELS.has(model) && !data.createdByName) {
            data.createdById = actor.id;
            data.createdByName = actor.name;
          }
          const result = await query(args);
          if (actor && AUTO_AUDITED_MODELS.has(model)) await writeAudit(base, "create", model, result as AnyRecord, actor);
          return result;
        },
        async createMany({ model, args, query }) {
          if (AUTHORED_MODELS.has(model)) {
            const actor = await currentActor();
            const data = (args as AnyRecord).data;
            const rows = Array.isArray(data) ? data : data ? [data] : [];
            if (actor) {
              for (const row of rows) {
                if (!row.createdByName) {
                  row.createdById = actor.id;
                  row.createdByName = actor.name;
                }
              }
            }
          }
          return query(args);
        },
        async update({ model, args, query }) {
          const result = await query(args);
          if (AUTO_AUDITED_MODELS.has(model)) {
            const actor = await currentActor();
            if (actor) await writeAudit(base, "update", model, result as AnyRecord, actor);
          }
          return result;
        },
        async delete({ model, args, query }) {
          const result = await query(args);
          if (AUTO_AUDITED_MODELS.has(model)) {
            const actor = await currentActor();
            if (actor) await writeAudit(base, "delete", model, result as AnyRecord, actor);
          }
          return result;
        },
      },
    },
  });
}

async function writeAudit(
  base: PrismaClient,
  operation: string,
  model: string,
  record: AnyRecord | null,
  actor: { id: string | null; name: string },
) {
  try {
    await base.auditLog.create({
      data: {
        action: ACTION_LABEL[operation] || operation.toUpperCase(),
        entity: model,
        entityId: record?.id ? String(record.id) : null,
        description: describeRecord(model, record),
        userName: actor.name,
        userId: actor.id,
      },
    });
  } catch (error) {
    console.error("Falha ao registrar atividade:", error);
  }
}

type ExtendedClient = ReturnType<typeof createClient>;

const globalForPrisma = globalThis as unknown as { prisma: ExtendedClient | undefined };

export const prisma = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
