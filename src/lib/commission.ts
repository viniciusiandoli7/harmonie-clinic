/**
 * Regras de comissão e bonificação do time comercial (Anexo I do contrato).
 *
 * A.1 A comissão incide sobre o TOTAL individual elegível do mês, pela faixa atingida
 *     (não é progressiva). Base: valor pago pela paciente após descontos, antes de taxas.
 * B   Faixas: até 19.999,99 = 6% | 20 mil = 7% | 30 mil = 8% | 40 mil = 9% | 50 mil+ = 10%.
 * C   Metas: individual 30/35/40/50 mil; coletiva 60/70/80/90 mil.
 * D   Os dois prêmios de R$ 1.000 não se acumulam. Empate positivo divide o prêmio;
 *     empate em zero não gera bônus.
 * E   Regras de conferência (ligações atendidas, comparecimento por paciente distinto,
 *     conversão com no mínimo 15 oportunidades, feedbacks 6 = R$ 50).
 *
 * Tudo aqui é cálculo puro: a validação final é sempre da administração.
 */

export const COMMISSION_TIERS = [
  { min: 50000, rate: 0.1 },
  { min: 40000, rate: 0.09 },
  { min: 30000, rate: 0.08 },
  { min: 20000, rate: 0.07 },
  { min: 0, rate: 0.06 },
] as const;

export const INDIVIDUAL_GOALS = [
  { key: "minima", label: "Meta mínima", value: 30000 },
  { key: "principal", label: "Meta principal", value: 35000 },
  { key: "supermeta", label: "Supermeta", value: 40000 },
  { key: "excepcional", label: "Desempenho excepcional", value: 50000 },
] as const;

export const COLLECTIVE_GOALS = [
  { key: "minima", label: "Meta mínima", value: 60000 },
  { key: "principal", label: "Meta principal", value: 70000 },
  { key: "supermeta", label: "Supermeta", value: 80000 },
  { key: "excepcional", label: "Desempenho excepcional", value: 90000 },
] as const;

export const BONUS = {
  supermetaColetiva: { label: "Supermeta coletiva", value: 1000 },
  desempenhoExcepcional: { label: "Desempenho excepcional", value: 1000 },
  ligacoes: { label: "Ligações produtivas", value: 50 },
  comparecimentos: { label: "Comparecimentos", value: 100 },
  conversao: { label: "Conversão comercial", value: 100 },
  consultasPagantes: { label: "Consultas pagantes", value: 50 },
  feedbacks: { label: "Feedbacks internos", value: 50 },
} as const;

export const MIN_OPPORTUNITIES_FOR_CONVERSION = 15;
export const FEEDBACKS_PER_BONUS = 6;

export function commissionRate(eligible: number) {
  const value = Math.max(0, eligible || 0);
  return COMMISSION_TIERS.find((tier) => value >= tier.min)?.rate ?? 0.06;
}

export function roundMoney(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export type SellerStats = {
  sellerName: string;
  sellerId?: string | null;
  eligible: number;
  answeredCalls: number;
  attendances: number;
  opportunities: number;
  conversions: number;
  paidConsultations: number;
  feedbacks: number;
};

export type BonusLine = { key: keyof typeof BONUS; label: string; value: number; note?: string };

export type SellerResult = SellerStats & {
  rate: number;
  commission: number;
  conversionRate: number | null;
  bonuses: BonusLine[];
  bonusTotal: number;
  total: number;
  nextTier: { min: number; rate: number; missing: number } | null;
};

/** Prêmio para quem tem o maior número. Empate positivo divide; zero não premia. */
function awardLeader(
  sellers: SellerStats[],
  metric: (s: SellerStats) => number | null,
  key: keyof typeof BONUS,
  result: Map<string, BonusLine[]>,
) {
  const values = sellers.map((s) => ({ name: s.sellerName, value: metric(s) }));
  const valid = values.filter((v): v is { name: string; value: number } => v.value !== null && v.value > 0);
  if (!valid.length) return;
  const best = Math.max(...valid.map((v) => v.value));
  const winners = valid.filter((v) => v.value === best);
  const share = roundMoney(BONUS[key].value / winners.length);
  for (const winner of winners) {
    result.get(winner.name)!.push({
      key,
      label: BONUS[key].label,
      value: share,
      note: winners.length > 1 ? `Empate entre ${winners.length}: prêmio dividido` : undefined,
    });
  }
}

export function computeCommissions(sellers: SellerStats[]) {
  const collective = roundMoney(sellers.reduce((sum, s) => sum + Math.max(0, s.eligible), 0));
  const bonusMap = new Map<string, BonusLine[]>(sellers.map((s) => [s.sellerName, []]));

  // Prêmios de R$ 1.000 (não acumulam: fica o maior, que é igual — então só um).
  for (const s of sellers) {
    const lines = bonusMap.get(s.sellerName)!;
    if (s.eligible >= 50000 && collective >= 90000) {
      lines.push({ key: "desempenhoExcepcional", label: BONUS.desempenhoExcepcional.label, value: BONUS.desempenhoExcepcional.value });
    } else if (collective >= 80000 && s.eligible >= 35000) {
      lines.push({ key: "supermetaColetiva", label: BONUS.supermetaColetiva.label, value: BONUS.supermetaColetiva.value });
    }
  }

  awardLeader(sellers, (s) => s.answeredCalls, "ligacoes", bonusMap);
  awardLeader(sellers, (s) => s.attendances, "comparecimentos", bonusMap);
  awardLeader(
    sellers,
    (s) => (s.opportunities >= MIN_OPPORTUNITIES_FOR_CONVERSION ? s.conversions / s.opportunities : null),
    "conversao",
    bonusMap,
  );
  awardLeader(sellers, (s) => s.paidConsultations, "consultasPagantes", bonusMap);

  for (const s of sellers) {
    const blocks = Math.floor(s.feedbacks / FEEDBACKS_PER_BONUS);
    if (blocks > 0) {
      bonusMap.get(s.sellerName)!.push({
        key: "feedbacks",
        label: BONUS.feedbacks.label,
        value: blocks * BONUS.feedbacks.value,
        note: `${s.feedbacks} feedbacks válidos`,
      });
    }
  }

  const results: SellerResult[] = sellers.map((s) => {
    const eligible = roundMoney(Math.max(0, s.eligible));
    const rate = commissionRate(eligible);
    const commission = roundMoney(eligible * rate);
    const bonuses = bonusMap.get(s.sellerName) || [];
    const bonusTotal = roundMoney(bonuses.reduce((sum, b) => sum + b.value, 0));
    const next = [...COMMISSION_TIERS].reverse().find((tier) => tier.min > eligible) || null;
    return {
      ...s,
      eligible,
      rate,
      commission,
      conversionRate: s.opportunities > 0 ? s.conversions / s.opportunities : null,
      bonuses,
      bonusTotal,
      total: roundMoney(commission + bonusTotal),
      nextTier: next ? { min: next.min, rate: next.rate, missing: roundMoney(next.min - eligible) } : null,
    };
  });

  return { collective, sellers: results };
}
