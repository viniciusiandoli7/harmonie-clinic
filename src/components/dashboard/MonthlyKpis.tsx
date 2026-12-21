"use client";

import { useEffect, useMemo, useState } from "react";

type AppointmentStatus = "SCHEDULED" | "CONFIRMED" | "COMPLETED" | "NO_SHOW" | "RESCHEDULED" | "CANCELED" | "RETURN" | "FIT_IN";
type PaymentStatus = "PENDING" | "PAID" | "CANCELED";

type Appointment = {
  id: string;
  date: string;
  status: AppointmentStatus;
  price?: number | null;
  paymentStatus?: PaymentStatus;
};

function formatPrice(value: number) {
  return value.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function isSameMonth(dateString: string, baseDate: Date) {
  const date = new Date(dateString);
  return (
    date.getMonth() === baseDate.getMonth() &&
    date.getFullYear() === baseDate.getFullYear()
  );
}

export default function MonthlyKpis() {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      setError("");

      try {
        const now = new Date();
        const start = new Date(now.getFullYear(), now.getMonth(), 1);
        const end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
        end.setMilliseconds(-1);

        const params = new URLSearchParams({
          dateFrom: start.toISOString(),
          dateTo: end.toISOString(),
          limit: "500",
        });

        const response = await fetch(`/api/appointments?${params.toString()}`, {
          cache: "no-store",
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data?.error || "Erro ao carregar dashboard");
        }

        setAppointments(Array.isArray(data) ? data : []);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Erro inesperado");
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, []);

  const summary = useMemo(() => {
    const now = new Date();

    const currentMonthAppointments = appointments.filter((appointment) =>
      isSameMonth(appointment.date, now)
    );

    const totalAppointments = currentMonthAppointments.length;

    const scheduled = currentMonthAppointments.filter(
      (appointment) => appointment.status === "SCHEDULED"
    ).length;

    const completed = currentMonthAppointments.filter(
      (appointment) => appointment.status === "COMPLETED"
    ).length;

    const canceled = currentMonthAppointments.filter(
      (appointment) => appointment.status === "CANCELED"
    ).length;

    const revenuePaid = currentMonthAppointments
      .filter((appointment) => appointment.paymentStatus === "PAID")
      .reduce((acc, appointment) => acc + (appointment.price ?? 0), 0);

    const revenuePending = currentMonthAppointments
      .filter((appointment) => appointment.paymentStatus === "PENDING")
      .reduce((acc, appointment) => acc + (appointment.price ?? 0), 0);

    const avgTicket =
      completed > 0
        ? currentMonthAppointments
            .filter(
              (appointment) =>
                appointment.status === "COMPLETED" &&
                appointment.price !== null &&
                appointment.price !== undefined
            )
            .reduce((acc, appointment) => acc + (appointment.price ?? 0), 0) /
          completed
        : 0;

    return {
      totalAppointments,
      scheduled,
      completed,
      canceled,
      revenuePaid,
      revenuePending,
      avgTicket,
    };
  }, [appointments]);

  if (loading) {
    return <div className="text-sm text-brand-text">Carregando indicadores...</div>;
  }

  if (error) {
    return (
      <div className="rounded-xl border border-brand-ruby/20 bg-brand-ruby/5 p-4 text-sm text-brand-ruby">
        {error}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-6">
      <div className="rounded-md border bg-brand-surface p-5 shadow-sm">
        <p className="text-sm text-brand-text">Consultas no mês</p>
        <h2 className="mt-2 text-3xl font-semibold">{summary.totalAppointments}</h2>
      </div>

      <div className="rounded-md border bg-brand-surface p-5 shadow-sm">
        <p className="text-sm text-brand-text">Agendadas</p>
        <h2 className="mt-2 text-3xl font-semibold">{summary.scheduled}</h2>
      </div>

      <div className="rounded-md border bg-brand-surface p-5 shadow-sm">
        <p className="text-sm text-brand-text">Concluídas</p>
        <h2 className="mt-2 text-3xl font-semibold">{summary.completed}</h2>
      </div>

      <div className="rounded-md border bg-brand-surface p-5 shadow-sm">
        <p className="text-sm text-brand-text">Canceladas</p>
        <h2 className="mt-2 text-3xl font-semibold">{summary.canceled}</h2>
      </div>

      <div className="rounded-md border bg-brand-surface p-5 shadow-sm">
        <p className="text-sm text-brand-text">Recebido no mês</p>
        <h2 className="mt-2 text-2xl font-semibold">{formatPrice(summary.revenuePaid)}</h2>
      </div>

      <div className="rounded-md border bg-brand-surface p-5 shadow-sm">
        <p className="text-sm text-brand-text">Valor médio por venda</p>
        <h2 className="mt-2 text-2xl font-semibold">{formatPrice(summary.avgTicket)}</h2>
        <p className="mt-2 text-xs text-brand-text">
          Pendente: {formatPrice(summary.revenuePending)}
        </p>
      </div>
    </div>
  );
}