import { prisma } from "@/lib/prisma";
import { commissionRate, roundMoney } from "@/lib/commission";
import { AUTO_GOAL_NOTE, getActiveBusinessGoalRaw } from "@/lib/goalsSql";
import { safeQuery } from "@/lib/safeSql";

/** Meta usada só enquanto a Dra. nunca definiu nenhuma (mesmo padrão do Executivo). */
export const DEFAULT_CYCLE_GOAL = 30000;

/** Data (AAAA-MM-DD) guardada em UTC na meta do Executivo. */
const utcDayString = (value: Date | string) => new Date(value).toISOString().slice(0, 10);
const PAID_STATUSES = ["PAID", "COMPLETED"];

export type PendingItem = { text: string; done: boolean };
export type Seller = { id: string | null; name: string };

export function todaySaoPaulo() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

export function isValidDay(value?: string | null): value is string {
  return !!value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(new Date(`${value}T12:00:00-03:00`).getTime());
}

export function dayRange(day: string) {
  const start = new Date(`${day}T00:00:00-03:00`);
  return { start, end: new Date(start.getTime() + 24 * 60 * 60 * 1000) };
}

function defaultCycle(day: string) {
  const [y, m] = day.split("-").map(Number);
  const start = new Date(`${day.slice(0, 7)}-01T00:00:00-03:00`);
  const nextY = m === 12 ? y + 1 : y;
  const nextM = m === 12 ? 1 : m + 1;
  const end = new Date(new Date(`${nextY}-${String(nextM).padStart(2, "0")}-01T00:00:00-03:00`).getTime() - 1);
  return { start, end };
}

function sellerWhere(seller: Seller, idField: string, nameField: string) {
  return { OR: [...(seller.id ? [{ [idField]: seller.id }] : []), { [nameField]: seller.name }] };
}

/** Dados que o sistema já sabe: não precisam ser digitados no fechamento. */
export async function buildDailySummary(seller: Seller, day: string, cycleStart: Date, cycleEnd: Date, cycleGoal: number) {
  const { start, end } = dayRange(day);
  const cycleEndInclusive = new Date(Math.max(cycleEnd.getTime(), cycleStart.getTime()));

  const [appointments, salesToday, cycleSales, cycleInstallments, callsToday] = await Promise.all([
    prisma.appointment.findMany({
      where: { createdAt: { gte: start, lt: end }, ...sellerWhere(seller, "createdById", "createdByName") },
      select: { id: true, date: true, procedureName: true, status: true, patient: { select: { id: true, name: true } } },
      orderBy: { date: "asc" },
    }),
    prisma.sale.findMany({
      where: { createdAt: { gte: start, lt: end }, ...sellerWhere(seller, "sellerId", "sellerName") },
      select: {
        id: true,
        finalPrice: true,
        patient: { select: { id: true, name: true } },
        saleItems: { select: { productName: true } },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.sale.findMany({
      where: { createdAt: { gte: cycleStart, lte: cycleEndInclusive }, ...sellerWhere(seller, "sellerId", "sellerName") },
      select: { finalPrice: true },
    }),
    prisma.financialInstallment.findMany({
      where: {
        status: { in: PAID_STATUSES },
        paidAt: { gte: cycleStart, lte: cycleEndInclusive },
        sale: sellerWhere(seller, "sellerId", "sellerName"),
      },
      select: { amount: true },
    }),
    prisma.commercialCall.count({
      where: { calledAt: { gte: start, lt: end }, answered: true, ...sellerWhere(seller, "sellerId", "sellerName") },
    }),
  ]);

  const soldInCycle = roundMoney(cycleSales.reduce((sum, s) => sum + (s.finalPrice || 0), 0));
  // Realizado da meta = todas as vendas da clínica no período (mesma janela das vendas da comercial).
  const clinicSales = await prisma.sale.findMany({
    where: { createdAt: { gte: cycleStart, lte: cycleEndInclusive } },
    select: { finalPrice: true, price: true },
  });
  const clinicSold = roundMoney(clinicSales.reduce((sum, s) => sum + (Number(s.finalPrice) || Number(s.price) || 0), 0));
  const receivedInCycle = roundMoney(cycleInstallments.reduce((sum, i) => sum + (i.amount || 0), 0));
  const rate = commissionRate(receivedInCycle);

  return {
    appointments: appointments.map((a) => ({
      id: a.id,
      date: a.date,
      procedureName: a.procedureName,
      status: a.status,
      patientId: a.patient?.id ?? null,
      patientName: a.patient?.name ?? "Paciente",
    })),
    salesToday: salesToday.map((s) => ({
      id: s.id,
      patientId: s.patient?.id ?? null,
      patientName: s.patient?.name ?? "Paciente",
      description: s.saleItems.map((i) => i.productName).filter(Boolean).join(" + ") || "Venda",
      value: s.finalPrice || 0,
    })),
    salesTodayTotal: roundMoney(salesToday.reduce((sum, s) => sum + (s.finalPrice || 0), 0)),
    answeredCallsToday: callsToday,
    cycle: {
      start: cycleStart,
      end: cycleEnd,
      goal: cycleGoal,
      sold: soldInCycle,
      salesCount: cycleSales.length,
      received: receivedInCycle,
      rate,
      commission: roundMoney(receivedInCycle * rate),
      clinicSold,
      missing: roundMoney(Math.max(0, cycleGoal - clinicSold)),
    },
  };
}

export type DailySummary = Awaited<ReturnType<typeof buildDailySummary>>;

/**
 * Meta em vigor no dia: a mesma meta do Executivo (período + valor definidos pela Dra.).
 * Sem meta para o período, usa o mês corrente com o último valor que a Dra. definiu.
 */
export async function getActiveCycle(day: string) {
  const noon = new Date(`${day}T12:00:00-03:00`);
  const goal = await getActiveBusinessGoalRaw(prisma as any, noon).catch(() => null);
  if (goal?.startDate && goal?.endDate && Number(goal.revenueGoal) > 0) {
    return {
      id: String(goal.id),
      start: new Date(`${utcDayString(goal.startDate)}T00:00:00-03:00`),
      end: new Date(`${utcDayString(goal.endDate)}T23:59:59.999-03:00`),
      goal: Number(goal.revenueGoal),
      defined: goal.notes !== AUTO_GOAL_NOTE,
    };
  }
  // Ciclo salvo pela tela antiga do Comercial (antes da meta única), se ainda cobrir o dia.
  const legacy = await prisma.commercialCycle
    .findFirst({ where: { start: { lte: noon }, end: { gte: noon } }, orderBy: { updatedAt: "desc" } })
    .catch(() => null);
  if (legacy) return { id: legacy.id, start: legacy.start, end: legacy.end, goal: legacy.goal, defined: true };

  const fallback = defaultCycle(day);
  const last = await safeQuery<{ revenueGoal: number }>(
    prisma as any,
    `SELECT "revenueGoal" FROM "BusinessGoal" WHERE "revenueGoal" > 0 ORDER BY "updatedAt" DESC LIMIT 1`,
  ).catch(() => []);
  const goalValue = Number(last[0]?.revenueGoal) > 0 ? Number(last[0].revenueGoal) : DEFAULT_CYCLE_GOAL;
  return { id: null, start: fallback.start, end: fallback.end, goal: goalValue, defined: false };
}

/** Relatório do dia (ou rascunho pré-preenchido com o ciclo e as pendências em aberto do último dia). */
export async function getDailyDraft(seller: Seller, day: string) {
  const existing = await prisma.dailyReport.findUnique({ where: { sellerName_date: { sellerName: seller.name, date: day } } });
  const previous = existing
    ? null
    : await prisma.dailyReport.findFirst({
        where: { sellerName: seller.name, date: { lt: day } },
        orderBy: { date: "desc" },
      });

  // Ciclo e meta vêm sempre do que a Dra. definiu (não mais da comercial).
  const active = await getActiveCycle(day);
  const cycleStart = active.start;
  const cycleEnd = active.end;
  const cycleGoal = active.goal;

  const carried = ((previous?.pendingJson as PendingItem[] | null) || []).filter((p) => p && !p.done && p.text);

  const report = existing ? { ...existing, cycleStart, cycleEnd, cycleGoal } : {
    id: null,
    sellerId: seller.id,
    sellerName: seller.name,
    date: day,
    cycleStart,
    cycleEnd,
    cycleGoal,
    videoPosted: false,
    newContacts: 0,
    answeredCalls: 0,
    recoveryCalls: "",
    broadcastDone: false,
    broadcastNotes: "",
    pendingJson: carried,
    notes: "",
    summaryJson: null,
    submittedAt: null,
    updatedAt: null,
  };

  const summary = await buildDailySummary(seller, day, cycleStart, cycleEnd, cycleGoal);
  return { report, summary, carriedCount: existing ? 0 : carried.length };
}

function fmtDay(value: Date | string) {
  return new Date(value).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" });
}

function brl(value: number) {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

/** Texto no formato da mensagem antiga, para quem ainda quiser colar no grupo. */
export function reportAsText(report: {
  sellerName: string;
  date: string;
  videoPosted: boolean;
  newContacts: number;
  answeredCalls?: number | null;
  recoveryCalls?: string | null;
  broadcastDone: boolean;
  broadcastNotes?: string | null;
  pendingJson?: unknown;
  notes?: string | null;
}, summary: DailySummary) {
  const day = new Date(`${report.date}T12:00:00-03:00`);
  const lines = [
    `🤎 FECHAMENTO DIÁRIO — ${report.sellerName}`,
    `Período da meta ${fmtDay(summary.cycle.start)} a ${fmtDay(summary.cycle.end)}`,
    `📅 Data do relatório: ${fmtDay(day)}`,
    "",
    `🎥 Vídeo no status: ${report.videoPosted ? "✅" : "—"}`,
    `🚀 Novos contatos: ${report.newContacts}`,
    `📞 Ligações atendidas: ${(report.answeredCalls || 0) + summary.answeredCallsToday}`,
    `📲 Ligações de repescagem: ${report.recoveryCalls?.trim() || "—"}`,
    `📢 Disparo do plano anual: ${report.broadcastDone ? "✅" : "—"}`,
    ...(report.broadcastNotes?.trim() ? report.broadcastNotes.trim().split("\n").map((l) => `* ${l.trim()}`) : []),
    "",
    `📆 Agendamentos novos feitos hoje: ${summary.appointments.length}`,
    ...summary.appointments.map((a) => `* ${a.patientName} — ${fmtDay(a.date)}${a.procedureName ? ` (${a.procedureName})` : ""}`),
    "",
    `💰 Vendas fechadas hoje: ${summary.salesToday.length ? brl(summary.salesTodayTotal) : "—"}`,
    ...summary.salesToday.map((s) => `* ${s.patientName} — ${s.description} (${brl(s.value)})`),
    `💸 Minhas vendas no período: ${brl(summary.cycle.sold)} (${summary.cycle.salesCount})`,
    "",
    "🔄 Meta da clínica",
    `* Meta: ${brl(summary.cycle.goal)}`,
    `* Vendido pela clínica: ${brl(summary.cycle.clinicSold)}`,
    `* Comissão até agora: ${brl(summary.cycle.commission)}`,
    `* Faltam para a meta: ${brl(summary.cycle.missing)}`,
  ];
  const pending = ((report.pendingJson as PendingItem[] | null) || []).filter((p) => p?.text);
  if (pending.length) {
    lines.push("", "📌 Pendências e retornos", ...pending.map((p) => `* ${p.text}${p.done ? " ✅" : ""}`));
  }
  if (report.notes?.trim()) lines.push("", "📝 Observações", report.notes.trim());
  return lines.join("\n");
}
