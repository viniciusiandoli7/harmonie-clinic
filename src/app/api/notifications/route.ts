import { NextRequest, NextResponse } from "next/server";
import { isAdmin, requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { getIdleBalances } from "@/services/commercialService";
import { amountWithUnit } from "@/lib/treatmentUnits";

type NotificationItem = {
  id: string;
  type: "alert" | "activity";
  severity: "danger" | "warning" | "success" | "info" | "neutral";
  title: string;
  message: string;
  href?: string;
  createdAt: string;
  dueAt?: string | null;
  group: string;
};

function addDays(date: Date, days: number) {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

function safeDate(date?: Date | string | null) {
  if (!date) return new Date().toISOString();
  return new Date(date).toISOString();
}

function firstName(name?: string | null) {
  return name?.split(" ").filter(Boolean)[0] || "Paciente";
}

function hrefForAudit(entity?: string | null, entityId?: string | null) {
  const normalized = (entity || "").toLowerCase();
  if (normalized.includes("patient") && entityId) return `/patients/${entityId}`;
  if (normalized.includes("appointment")) return "/appointments";
  if (normalized.includes("financial") || normalized.includes("sale") || normalized.includes("installment")) return "/finance";
  if (normalized.includes("inventory")) return "/inventory";
  if (normalized.includes("treatment") || normalized.includes("procedure")) return "/procedures";
  if (normalized.includes("backup") || normalized.includes("goal") || normalized.includes("template")) return "/settings";
  return undefined;
}

function actionTitle(action?: string | null, entity?: string | null) {
  const label = entity || "registro";
  const actionUpper = (action || "").toUpperCase();
  if (actionUpper.includes("CREATE")) return "Novo registro criado";
  if (actionUpper.includes("UPDATE")) return "Registro atualizado";
  if (actionUpper.includes("DELETE")) return "Registro removido";
  if (actionUpper.includes("CLOSE")) return "Fechamento realizado";
  if (actionUpper.includes("PAID") || actionUpper.includes("PAY")) return "Pagamento atualizado";
  if (actionUpper.includes("BACKUP")) return "Backup realizado";
  return `Atividade em ${label}`;
}

export async function GET(req: NextRequest) {
  const guard = await requireUser();
  if (guard.error) return guard.error;
  const admin = isAdmin(guard.actor);

  const url = new URL(req.url);
  const inactiveDays = Number(url.searchParams.get("inactiveDays") || 90);
  const take = Math.min(Number(url.searchParams.get("take") || 30), 80);
  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const inactiveLimit = addDays(now, -inactiveDays);
  const expiringLimit = addDays(now, 60);
  const tomorrowLimit = addDays(now, 2);
  const followUpLimit = addDays(now, 15);
  const birthdayLimit = addDays(now, 30);

  const [patients, overdueInstallments, lowStockItems, expiringItems, upcomingAppointments, followUpTasks, auditLogs] = await Promise.all([
    // Só os campos necessários (antes trazia a ficha inteira de 300 pacientes a cada minuto
    // e ignorava quem estava depois da posição 300 em ordem alfabética).
    prisma.patient.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        birthDate: true,
        createdAt: true,
        appointments: { orderBy: { date: "desc" }, take: 1, select: { date: true } },
        transactions: { orderBy: { date: "desc" }, take: 1, select: { date: true } },
      },
      orderBy: { name: "asc" },
      take: 3000,
    }),
    // Parcelas vencidas são informação financeira: somente ADMIN.
    !admin ? Promise.resolve([]) : (prisma as any).financialInstallment.findMany({
      where: { status: "PENDING", dueDate: { lt: now } },
      include: { patient: { select: { id: true, name: true, phone: true } } },
      orderBy: { dueDate: "asc" },
      take: 20,
    }),
    prisma.inventoryItem
      .findMany({ orderBy: { product: "asc" }, take: 500, select: { id: true, product: true, quantity: true, minimumQuantity: true, updatedAt: true, createdAt: true } })
      .then((all) => all.filter((item) => item.quantity <= item.minimumQuantity).slice(0, 20)),
    prisma.inventoryItem.findMany({
      where: { expiresAt: { not: null, lte: expiringLimit } },
      orderBy: { expiresAt: "asc" },
      take: 20,
    }),
    prisma.appointment.findMany({
      where: {
        status: { in: ["SCHEDULED", "CONFIRMED", "RETURN", "FIT_IN"] },
        date: { gte: now, lte: tomorrowLimit },
      },
      include: { patient: { select: { id: true, name: true, phone: true } } },
      orderBy: { date: "asc" },
      take: 20,
    }),
    (prisma as any).postProcedureTask.findMany({
      where: { status: "PENDING", dueDate: { gte: addDays(now, -2), lte: followUpLimit } },
      include: { patient: { select: { id: true, name: true, phone: true } }, treatment: true },
      orderBy: { dueDate: "asc" },
      take: 20,
    }),
    (prisma as any).auditLog.findMany({
      where: admin ? undefined : { NOT: { entity: { in: ["FinancialTransaction", "FinancialInstallment", "MonthlyClosing", "BusinessGoal", "BackupHistory", "Sale"] } } },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
  ]);

  const items: NotificationItem[] = [];

  patients
    .map((patient) => {
      const lastAppointment = patient.appointments[0]?.date || null;
      const lastTransaction = patient.transactions[0]?.date || null;
      const lastInteraction = [lastAppointment, lastTransaction, patient.createdAt]
        .filter(Boolean)
        .sort((a, b) => new Date(b as Date).getTime() - new Date(a as Date).getTime())[0] as Date;
      return { id: patient.id, name: patient.name, lastInteraction };
    })
    .filter((patient) => new Date(patient.lastInteraction).getTime() <= inactiveLimit.getTime())
    .slice(0, 12)
    .forEach((patient) => {
      items.push({
        id: `reactivation-${patient.id}-${safeDate(patient.lastInteraction).slice(0, 10)}`,
        type: "alert",
        severity: "info",
        title: "Paciente para reativação",
        message: `${patient.name} está há ${inactiveDays}+ dias sem nova interação.`,
        href: `/patients/${patient.id}`,
        createdAt: safeDate(patient.lastInteraction),
        dueAt: safeDate(patient.lastInteraction),
        group: "Relacionamento",
      });
    });

  patients
    .filter((patient) => {
      if (!patient.birthDate) return false;
      const birth = new Date(patient.birthDate);
      const birthdayThisYear = new Date(now.getFullYear(), birth.getMonth(), birth.getDate());
      return birthdayThisYear >= startOfToday && birthdayThisYear <= birthdayLimit;
    })
    .slice(0, 12)
    .forEach((patient) => {
      const birth = new Date(patient.birthDate as Date);
      const birthdayThisYear = new Date(now.getFullYear(), birth.getMonth(), birth.getDate());
      items.push({
        id: `birthday-${patient.id}-${now.getFullYear()}`,
        type: "alert",
        severity: "success",
        title: "Aniversário próximo",
        message: `${firstName(patient.name)} faz aniversário em ${birthdayThisYear.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}.`,
        href: `/patients/${patient.id}`,
        createdAt: now.toISOString(),
        dueAt: birthdayThisYear.toISOString(),
        group: "Relacionamento",
      });
    });

  overdueInstallments.forEach((installment: any) => {
    items.push({
      id: `installment-overdue-${installment.id}`,
      type: "alert",
      severity: "danger",
      title: "Parcela vencida",
      message: `${installment.description} ${installment.patient?.name ? `• ${installment.patient.name}` : ""}`.trim(),
      href: installment.patientId ? `/patients/${installment.patientId}` : "/finance",
      createdAt: safeDate(installment.createdAt),
      dueAt: safeDate(installment.dueDate),
      group: "Financeiro",
    });
  });

  lowStockItems.forEach((item) => {
    items.push({
      id: `low-stock-${item.id}-${item.quantity}`,
      type: "alert",
      severity: "warning",
      title: "Estoque baixo",
      message: `${item.product}: ${item.quantity} em estoque. Mínimo: ${item.minimumQuantity}.`,
      href: "/inventory",
      createdAt: safeDate(item.updatedAt),
      group: "Estoque",
    });
  });

  expiringItems.forEach((item) => {
    items.push({
      id: `expiring-item-${item.id}-${safeDate(item.expiresAt).slice(0, 10)}`,
      type: "alert",
      severity: "warning",
      title: "Produto perto do vencimento",
      message: `${item.product} vence em ${item.expiresAt ? new Date(item.expiresAt).toLocaleDateString("pt-BR") : "breve"}.`,
      href: "/inventory",
      createdAt: safeDate(item.updatedAt),
      dueAt: safeDate(item.expiresAt),
      group: "Estoque",
    });
  });

  upcomingAppointments.forEach((appointment) => {
    items.push({
      id: `appointment-${appointment.id}`,
      type: "alert",
      severity: "info",
      title: "Consulta próxima",
      message: `${appointment.patient?.name || "Paciente"} • ${appointment.procedureName || "Consulta"}`,
      href: "/appointments",
      createdAt: safeDate(appointment.createdAt),
      dueAt: safeDate(appointment.date),
      group: "Agenda",
    });
  });

  followUpTasks.forEach((task: any) => {
    items.push({
      id: `follow-up-${task.id}`,
      type: "alert",
      severity: "info",
      title: "Acompanhamento pendente",
      message: `${task.title}${task.patient?.name ? ` • ${task.patient.name}` : ""}`,
      href: task.patientId ? `/patients/${task.patientId}` : "/patients",
      createdAt: safeDate(task.createdAt),
      dueAt: safeDate(task.dueDate),
      group: "Pós-procedimento",
    });
  });

  auditLogs.forEach((log: any) => {
    items.push({
      id: `audit-${log.id}`,
      type: "activity",
      severity: "neutral",
      title: actionTitle(log.action, log.entity),
      message: log.description || `${log.userName || "Sistema"} registrou uma atividade em ${log.entity}.`,
      href: hrefForAudit(log.entity, log.entityId),
      createdAt: safeDate(log.createdAt),
      group: "Atividades",
    });
  });

  const severityWeight: Record<NotificationItem["severity"], number> = {
    danger: 5,
    warning: 4,
    info: 3,
    success: 2,
    neutral: 1,
  };

  // Comercial: tratamento pago com saldo parado e lembretes de amanhã ainda não enviados.
  const tomorrowStart = new Date(`${new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(addDays(now, 1))}T00:00:00-03:00`);
  const [idleBalances, pendingReminders] = await Promise.all([
    getIdleBalances(60, 8).catch(() => []),
    prisma.appointment
      .count({
        where: {
          date: { gte: tomorrowStart, lt: addDays(tomorrowStart, 1) },
          status: { in: ["SCHEDULED", "RETURN", "FIT_IN"] },
          reminderSentAt: null,
        },
      })
      .catch(() => 0),
  ]);

  if (pendingReminders > 0) {
    items.push({
      id: `reminders-${tomorrowStart.toISOString().slice(0, 10)}`,
      type: "alert",
      severity: "warning",
      title: "Lembretes de amanhã",
      message: `${pendingReminders} paciente(s) ainda sem lembrete de WhatsApp para amanhã.`,
      href: "/commercial?tab=lembretes",
      createdAt: now.toISOString(),
      dueAt: tomorrowStart.toISOString(),
      group: "Comercial",
    });
  }

  idleBalances.forEach((plan) => {
    items.push({
      id: `idle-${plan.planId}-${Math.floor(plan.idleDays / 30)}`,
      type: "alert",
      severity: "info",
      title: "Saldo parado",
      message: `${plan.patient.name}: restam ${amountWithUnit(plan.remaining, plan.unit)} de ${plan.treatmentName}, sem uso há ${plan.idleDays} dias.`,
      href: `/patients/${plan.patient.id}`,
      createdAt: safeDate(plan.lastUse),
      dueAt: safeDate(plan.lastUse),
      group: "Comercial",
    });
  });

  // Fechamento do dia: a partir das 17h (São Paulo) avisa quem ainda não enviou.
  const spNow = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }));
  if (spNow.getHours() >= 17) {
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
    const sent = await prisma.dailyReport
      .findMany({ where: { date: today, submittedAt: { not: null } }, select: { sellerName: true } })
      .catch(() => []);
    const sentNames = new Set(sent.map((r) => r.sellerName));
    if (admin) {
      const sellers = await prisma.user.findMany({ where: { role: "COMERCIAL", isActive: true }, select: { name: true } }).catch(() => []);
      const missing = sellers.map((u) => u.name).filter((name) => !sentNames.has(name));
      if (missing.length) {
        items.push({
          id: `daily-team-${today}`,
          type: "alert",
          severity: "info",
          title: "Fechamentos do dia",
          message: `Ainda não enviaram: ${missing.join(", ")}.`,
          href: "/commercial?tab=dia",
          createdAt: now.toISOString(),
          group: "Comercial",
        });
      }
    } else if (guard.actor.role === "COMERCIAL" && !sentNames.has(guard.actor.name)) {
      items.push({
        id: `daily-mine-${today}`,
        type: "alert",
        severity: "warning",
        title: "Fechamento do dia",
        message: "Seu fechamento de hoje ainda não foi enviado.",
        href: "/commercial?tab=dia",
        createdAt: now.toISOString(),
        group: "Comercial",
      });
    }
  }

  const ordered = items
    .sort((a, b) => {
      const severityDiff = severityWeight[b.severity] - severityWeight[a.severity];
      if (severityDiff !== 0) return severityDiff;
      return new Date(b.dueAt || b.createdAt).getTime() - new Date(a.dueAt || a.createdAt).getTime();
    })
    .slice(0, take);

  return NextResponse.json({
    generatedAt: now.toISOString(),
    inactiveDays,
    count: ordered.length,
    items: ordered,
  });
}
