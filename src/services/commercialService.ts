import { prisma } from "@/lib/prisma";
import { computeCommissions, type SellerStats } from "@/lib/commission";

export const CLOSED_CONVERSION_STATUSES = ["CLOSED_SAME_DAY", "CLOSED_LATER"];
const PAID_STATUSES = ["PAID", "COMPLETED"];
const CONSULTATION_REGEX = /consulta|avalia/i;

export function currentMonth() {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit" }).format(now);
  return parts.slice(0, 7);
}

export function normalizeMonth(value?: string | null) {
  return value && /^\d{4}-(0[1-9]|1[0-2])$/.test(value) ? value : currentMonth();
}

/** Início e fim do mês no fuso de São Paulo (UTC-3, sem horário de verão). */
export function monthRange(month: string) {
  const [year, m] = month.split("-").map(Number);
  const start = new Date(`${month}-01T00:00:00-03:00`);
  const nextYear = m === 12 ? year + 1 : year;
  const nextMonth = m === 12 ? 1 : m + 1;
  const end = new Date(`${nextYear}-${String(nextMonth).padStart(2, "0")}-01T00:00:00-03:00`);
  return { start, end };
}

type Seller = { id: string | null; name: string };

/** Vendedoras = contas COMERCIAL ativas + quem tiver venda no mês (ex.: conta desativada). */
async function loadSellers(start: Date, end: Date): Promise<Seller[]> {
  const users = await prisma.user.findMany({
    where: { role: "COMERCIAL", isActive: true },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });
  const list: Seller[] = users.map((u) => ({ id: u.id, name: u.name }));
  const soldBy = await prisma.sale.findMany({
    where: { createdAt: { gte: start, lt: end }, sellerName: { not: null } },
    select: { sellerId: true, sellerName: true },
    distinct: ["sellerName"],
  });
  const admins = new Set(
    (await prisma.user.findMany({ where: { role: "ADMIN" }, select: { name: true } })).map((u) => u.name),
  );
  for (const s of soldBy) {
    if (!s.sellerName || admins.has(s.sellerName)) continue;
    if (!list.some((x) => x.name === s.sellerName || (s.sellerId && x.id === s.sellerId))) {
      list.push({ id: s.sellerId, name: s.sellerName });
    }
  }
  return list;
}

export async function getMonthStats(month: string): Promise<SellerStats[]> {
  const { start, end } = monthRange(month);
  const sellers = await loadSellers(start, end);
  if (!sellers.length) return [];

  const idToName = new Map(sellers.filter((s) => s.id).map((s) => [s.id as string, s.name]));
  const names = new Set(sellers.map((s) => s.name));
  const keyOf = (id?: string | null, name?: string | null) => {
    const byId = id ? idToName.get(id) : undefined;
    if (byId) return byId;
    return name && names.has(name) ? name : null;
  };
  const sellerIds = sellers.map((s) => s.id).filter(Boolean) as string[];
  const sellerNames = [...names];

  const dayFrom = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(start);
  const dayTo = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(end.getTime() - 1));

  const [installments, calls, appointments, conversions, feedbacks, dailyReports] = await Promise.all([
    // A.1: valor efetivamente recebido no mês (parcelas pagas), antes de taxas.
    prisma.financialInstallment.findMany({
      where: {
        status: { in: PAID_STATUSES },
        paidAt: { gte: start, lt: end },
        sale: { OR: [{ sellerId: { in: sellerIds } }, { sellerName: { in: sellerNames } }] },
      },
      select: { amount: true, sale: { select: { sellerId: true, sellerName: true } } },
    }),
    prisma.commercialCall.findMany({
      where: { answered: true, calledAt: { gte: start, lt: end } },
      select: { sellerId: true, sellerName: true },
    }),
    prisma.appointment.findMany({
      where: {
        status: "COMPLETED",
        date: { gte: start, lt: end },
        OR: [{ createdById: { in: sellerIds } }, { createdByName: { in: sellerNames } }],
      },
      select: { patientId: true, createdById: true, createdByName: true, procedureName: true, price: true, paymentStatus: true },
    }),
    prisma.evaluationConversion.findMany({
      where: { evaluationDate: { gte: start, lt: end }, OR: [{ sellerId: { in: sellerIds } }, { sellerName: { in: sellerNames } }] },
      select: { sellerId: true, sellerName: true, status: true, patientId: true },
    }),
    prisma.internalFeedback.findMany({
      where: { approved: true, createdAt: { gte: start, lt: end } },
      select: { sellerId: true, sellerName: true, patientId: true },
    }),
    // Ligações atendidas informadas no fechamento do dia.
    prisma.dailyReport.findMany({
      where: { date: { gte: dayFrom, lte: dayTo }, answeredCalls: { gt: 0 } },
      select: { sellerId: true, sellerName: true, answeredCalls: true },
    }),
  ]);

  const stats = new Map<string, SellerStats>(
    sellers.map((s) => [
      s.name,
      { sellerName: s.name, sellerId: s.id, eligible: 0, answeredCalls: 0, attendances: 0, opportunities: 0, conversions: 0, paidConsultations: 0, feedbacks: 0 },
    ]),
  );

  for (const row of installments) {
    const key = keyOf(row.sale?.sellerId, row.sale?.sellerName);
    if (key) stats.get(key)!.eligible += row.amount || 0;
  }
  // Ligações: registros antigos da aba Ligações + o número informado em cada fechamento do dia.
  for (const row of calls) {
    const key = keyOf(row.sellerId, row.sellerName);
    if (key) stats.get(key)!.answeredCalls += 1;
  }
  for (const row of dailyReports) {
    const key = keyOf(row.sellerId, row.sellerName);
    if (key) stats.get(key)!.answeredCalls += row.answeredCalls || 0;
  }

  // E.1: comparecimento conta por paciente distinto.
  const attended = new Map<string, Set<string>>();
  const paidConsults = new Map<string, Set<string>>();
  for (const row of appointments) {
    const key = keyOf(row.createdById, row.createdByName);
    if (!key) continue;
    if (!attended.has(key)) attended.set(key, new Set());
    attended.get(key)!.add(row.patientId);
    // E.2: consulta paga integralmente e realizada (exclui gratuitas e retornos sem cobrança).
    if (CONSULTATION_REGEX.test(row.procedureName || "") && row.paymentStatus === "PAID" && (row.price || 0) > 0) {
      if (!paidConsults.has(key)) paidConsults.set(key, new Set());
      paidConsults.get(key)!.add(row.patientId);
    }
  }
  for (const [key, set] of attended) stats.get(key)!.attendances = set.size;
  for (const [key, set] of paidConsults) stats.get(key)!.paidConsultations = set.size;

  // E.3: cada contato com interesse real conta uma vez.
  const opps = new Map<string, Set<string>>();
  const wins = new Map<string, Set<string>>();
  for (const row of conversions) {
    const key = keyOf(row.sellerId, row.sellerName);
    if (!key) continue;
    if (!opps.has(key)) opps.set(key, new Set());
    opps.get(key)!.add(row.patientId);
    if (CLOSED_CONVERSION_STATUSES.includes(row.status)) {
      if (!wins.has(key)) wins.set(key, new Set());
      wins.get(key)!.add(row.patientId);
    }
  }
  for (const [key, set] of opps) stats.get(key)!.opportunities = set.size;
  for (const [key, set] of wins) stats.get(key)!.conversions = set.size;

  // E.4: feedbacks de pacientes distintos.
  const fb = new Map<string, Set<string>>();
  for (const row of feedbacks) {
    const key = keyOf(row.sellerId, row.sellerName);
    if (!key) continue;
    if (!fb.has(key)) fb.set(key, new Set());
    fb.get(key)!.add(row.patientId);
  }
  for (const [key, set] of fb) stats.get(key)!.feedbacks = set.size;

  return [...stats.values()];
}

export async function getMonthCommissions(month: string) {
  const stats = await getMonthStats(month);
  const computed = computeCommissions(stats);
  const closings = await prisma.commissionClosing.findMany({ where: { month }, orderBy: { sellerName: "asc" } });
  return { month, ...computed, closings };
}

/** Tratamentos pagos com saldo sobrando e sem uso há X dias (oportunidade de reativação). */
export async function getIdleBalances(days = 60, take = 100) {
  const limit = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const plans = await prisma.clinicalEvolutionPlan.findMany({
    where: { status: "ACTIVE", OR: [{ totalAmount: { gt: 0 } }, { totalSessions: { gt: 0 } }] },
    select: {
      id: true,
      treatmentName: true,
      unit: true,
      totalAmount: true,
      usedAmount: true,
      totalSessions: true,
      completedSessions: true,
      createdAt: true,
      patient: { select: { id: true, name: true, phone: true, isActive: true } },
      sessions: { orderBy: { sessionDate: "desc" }, take: 1, select: { sessionDate: true } },
    },
    orderBy: { createdAt: "asc" },
    take: 2000,
  });

  return plans
    .map((plan) => {
      const total = plan.totalAmount ?? plan.totalSessions ?? 0;
      const used = plan.totalAmount != null ? plan.usedAmount ?? 0 : plan.completedSessions ?? 0;
      const lastUse = plan.sessions[0]?.sessionDate ?? plan.createdAt;
      return {
        planId: plan.id,
        treatmentName: plan.treatmentName,
        unit: plan.unit || "SESSAO",
        total,
        used,
        remaining: Math.max(0, total - used),
        lastUse,
        idleDays: Math.floor((Date.now() - new Date(lastUse).getTime()) / 86400000),
        patient: plan.patient,
      };
    })
    .filter((p) => p.patient?.isActive !== false && p.remaining > 0 && new Date(p.lastUse) <= limit)
    .sort((a, b) => b.idleDays - a.idleDays)
    .slice(0, take);
}

export type RankingRow = {
  sellerName: string;
  sellerId: string | null;
  soldValue: number;
  salesCount: number;
  answeredCalls: number;
  attendances: number;
  conversions: number;
};

/**
 * Ranking do mês para a competição entre as comerciais: valor vendido (vendas fechadas
 * no mês), quantidade de vendas, ligações atendidas e comparecimentos. Não expõe comissão.
 */
export async function getMonthRanking(month: string): Promise<RankingRow[]> {
  const { start, end } = monthRange(month);
  const [sellers, stats, sales] = await Promise.all([
    loadSellers(start, end),
    getMonthStats(month),
    prisma.sale.findMany({
      where: { createdAt: { gte: start, lt: end }, OR: [{ sellerId: { not: null } }, { sellerName: { not: null } }] },
      select: { sellerId: true, sellerName: true, finalPrice: true, price: true, discount: true },
    }),
  ]);

  const rows = new Map<string, RankingRow>(
    sellers.map((s) => [s.name, { sellerName: s.name, sellerId: s.id, soldValue: 0, salesCount: 0, answeredCalls: 0, attendances: 0, conversions: 0 }]),
  );
  const byId = new Map(sellers.filter((s) => s.id).map((s) => [s.id as string, s.name]));

  for (const sale of sales) {
    const key = (sale.sellerId && byId.get(sale.sellerId)) || sale.sellerName || "";
    const row = rows.get(key);
    if (!row) continue;
    row.soldValue += sale.finalPrice || Math.max(0, (sale.price || 0) - (sale.discount || 0));
    row.salesCount += 1;
  }
  for (const s of stats) {
    const row = rows.get(s.sellerName);
    if (!row) continue;
    row.answeredCalls = s.answeredCalls;
    row.attendances = s.attendances;
    row.conversions = s.conversions;
  }

  return [...rows.values()].sort(
    (a, b) => b.soldValue - a.soldValue || b.salesCount - a.salesCount || b.answeredCalls - a.answeredCalls,
  );
}
