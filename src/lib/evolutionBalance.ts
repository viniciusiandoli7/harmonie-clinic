import { normalizeTreatmentUnit, type TreatmentUnit } from "@/lib/treatmentUnits";

export type EntryType = "SESSION" | "FOLLOW_UP" | "RETURN";

export const ENTRY_TYPE_MARKER = "__HARMONIE_ENTRY_TYPE__:";

type PlanLike = {
  unit?: string | null;
  totalAmount?: number | null;
  usedAmount?: number | null;
  totalSessions: number;
  completedSessions: number;
};

/** Saldo do tratamento. Planos antigos (sem totalAmount) usam o contador de sessões. */
export function planBalance(plan: PlanLike) {
  const unit: TreatmentUnit = normalizeTreatmentUnit(plan.unit);
  const legacy = plan.totalAmount === null || plan.totalAmount === undefined;
  const total = legacy ? plan.totalSessions : Number(plan.totalAmount);
  const used = legacy ? plan.completedSessions : Number(plan.usedAmount || 0);
  const remaining = Math.max(0, round(total - used));
  return { unit, total, used, remaining, finished: total > 0 && used >= total, isGeneral: total <= 0 };
}

export function round(value: number) {
  return Math.round(value * 100) / 100;
}

export function readEntryMeta(bodyMeasurements?: string | null) {
  const raw = String(bodyMeasurements || "");
  const match = raw.match(/^__HARMONIE_ENTRY_TYPE__:(SESSION|FOLLOW_UP|RETURN)(?:\r?\n([\s\S]*))?$/);
  if (!match) return { entryType: "SESSION" as EntryType, bodyMeasurements: bodyMeasurements || null };
  return { entryType: match[1] as EntryType, bodyMeasurements: (match[2] || "").trim() || null };
}

export function encodeEntryMeta(entryType: EntryType, bodyMeasurements: string | null) {
  return `${ENTRY_TYPE_MARKER}${entryType}${bodyMeasurements ? `\n${bodyMeasurements}` : ""}`;
}

/**
 * Quanto um registro consumiu do saldo.
 * Registros antigos (amountUsed nulo) seguem a regra anterior: "Sessão realizada" = 1.
 */
export function sessionConsumption(session: { amountUsed?: number | null; bodyMeasurements?: string | null }) {
  if (session.amountUsed !== null && session.amountUsed !== undefined) return Number(session.amountUsed) || 0;
  return readEntryMeta(session.bodyMeasurements).entryType === "SESSION" ? 1 : 0;
}

/** Próximos valores do plano após somar (ou subtrair) um consumo. */
export function nextPlanCounters(plan: PlanLike & { status: string }, delta: number) {
  const balance = planBalance(plan);
  const used = Math.max(0, round(balance.used + delta));
  const applications = delta > 0 ? 1 : delta < 0 ? -1 : 0;
  const completedSessions =
    balance.unit === "SESSAO"
      ? Math.max(0, Math.min(plan.totalSessions, Math.round(used)))
      : Math.max(0, plan.completedSessions + applications);
  const status = plan.status === "CANCELED" ? "CANCELED" : balance.total > 0 && used >= balance.total ? "FINISHED" : "ACTIVE";
  return {
    usedAmount: used,
    // planos antigos ganham o total na primeira movimentação
    totalAmount: balance.total,
    completedSessions,
    status: status as "ACTIVE" | "FINISHED" | "CANCELED",
  };
}
