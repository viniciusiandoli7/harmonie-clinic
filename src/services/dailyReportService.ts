import { prisma } from "@/lib/prisma";
import { commissionRate, roundMoney } from "@/lib/commission";

export const DEFAULT_CYCLE_GOAL = 50000;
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
      missing: roundMoney(Math.max(0, cycleGoal - soldInCycle)),
    },
  };
}

export type DailySummary = Awaited<ReturnType<typeof buildDailySummary>>;

/**
 * Ciclo e meta definidos pela Dra. que cobrem o dia. Sem ciclo cadastrado, usa o mês
 * corrente e a meta padrão.
 */
export async function getActiveCycle(day: string) {
  const noon = new Date(`${day}T12:00:00-03:00`);
  const cycle = await prisma.commercialCycle.findFirst({
    where: { start: { lte: noon }, end: { gte: noon } },
    orderBy: { updatedAt: "desc" },
  });
  if (cycle) return { id: cycle.id, start: cycle.start, end: cycle.end, goal: cycle.goal, defined: true };
  const fallback = defaultCycle(day);
  return { id: null, start: fallback.start, end: fallback.end, goal: DEFAULT_CYCLE_GOAL, defined: false };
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
    `Ciclo comercial ${fmtDay(summary.cycle.start)} a ${fmtDay(summary.cycle.end)}`,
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
    `💸 Vendas no ciclo: ${brl(summary.cycle.sold)} (${summary.cycle.salesCount})`,
    "",
    "🔄 Meta financeira do ciclo",
    `* Meta: ${brl(summary.cycle.goal)}`,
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
