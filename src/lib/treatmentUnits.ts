/** Unidades de saldo de tratamento (o que a paciente "tem" para usar). */
export const TREATMENT_UNITS = [
  { value: "SESSAO", label: "Sessões", singular: "sessão", short: "sessões" },
  { value: "UI", label: "Unidades (UI)", singular: "UI", short: "UI" },
  { value: "ML", label: "Mililitros (ml)", singular: "ml", short: "ml" },
  { value: "SERINGA", label: "Seringas", singular: "seringa", short: "seringas" },
  { value: "AMPOLA", label: "Ampolas / frascos", singular: "ampola", short: "ampolas" },
  { value: "AREA", label: "Áreas / regiões", singular: "área", short: "áreas" },
] as const;

export type TreatmentUnit = (typeof TREATMENT_UNITS)[number]["value"];

export function normalizeTreatmentUnit(value?: string | null): TreatmentUnit {
  const upper = String(value || "").trim().toUpperCase();
  return (TREATMENT_UNITS.find((unit) => unit.value === upper)?.value ?? "SESSAO") as TreatmentUnit;
}

export function unitShort(value?: string | null) {
  return TREATMENT_UNITS.find((unit) => unit.value === normalizeTreatmentUnit(value))?.short ?? "sessões";
}

export function formatAmount(value: number) {
  return Number.isInteger(value) ? String(value) : value.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
}

/** Sugere a unidade a partir do nome do procedimento (ex.: Botox => UI). */
export function guessUnitFromName(name?: string | null): TreatmentUnit {
  const text = String(name || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (/botox|toxina|dysport|xeomin|botulinica/.test(text)) return "UI";
  if (/seringa|preenchimento|acido hialuronico/.test(text)) return "SERINGA";
  if (/\bml\b|bioestimulador|sculptra|radiesse/.test(text)) return "ML";
  return "SESSAO";
}

/** "1 sessão", "3 sessões", "15 UI", "1 seringa"... */
export function amountWithUnit(value: number, unit?: string | null) {
  const def = TREATMENT_UNITS.find((u) => u.value === normalizeTreatmentUnit(unit))!;
  return `${formatAmount(value)} ${value === 1 ? def.singular : def.short}`;
}
