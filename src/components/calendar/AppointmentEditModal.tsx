"use client";

import { useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";
import { CLINIC_PROCEDURES } from "@/constants/procedures";
import ScheduledBySelect from "@/components/calendar/ScheduledBySelect";

type Patient = {
  id: string;
  name: string;
};

type Room = "A" | "B";
type AppointmentStatus = "SCHEDULED" | "CONFIRMED" | "COMPLETED" | "NO_SHOW" | "RESCHEDULED" | "CANCELED" | "RETURN" | "FIT_IN";
type PaymentStatus = "PENDING" | "PAID" | "CANCELED";

type Appointment = {
  id: string;
  date: string;
  patientId: string;
  patient?: Patient;
  durationMinutes?: number;
  procedureName?: string | null;
  price?: number | null;
  status?: AppointmentStatus;
  paymentStatus?: PaymentStatus;
  notes?: string | null;
  room?: Room;
  createdById?: string | null;
  createdByName?: string | null;
};

type Props = {
  open: boolean;
  appointment: Appointment | null;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
};

// 🛡️ REFINAMENTO: Lista de Procedimentos Atualizada
const PROCEDURES = CLINIC_PROCEDURES;

function toLocalInputValue(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  const yyyy = date.getFullYear();
  const mm = pad(date.getMonth() + 1);
  const dd = pad(date.getDate());
  const hh = pad(date.getHours());
  const mi = pad(date.getMinutes());
  return `${yyyy}-${mm}-${dd}T${hh}:${mi}`;
}

function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <label className="mb-2">
      {children}
    </label>
  );
}

export default function AppointmentEditModal({
  open,
  appointment,
  onClose,
  onSaved,
}: Props) {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [patientId, setPatientId] = useState("");
  const [date, setDate] = useState("");
  const [durationMinutes, setDurationMinutes] = useState("30");
  const [procedureName, setProcedureName] = useState("");
  const [price, setPrice] = useState("");
  const [notes, setNotes] = useState("");
  const [room, setRoom] = useState<Room>("A");
  const [status, setStatus] = useState<AppointmentStatus>("SCHEDULED");
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>("PENDING");
  const [scheduledBy, setScheduledBy] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;

    async function loadPatients() {
      try {
        const res = await fetch("/api/patients?compact=true", { cache: "no-store" });
        const data = await res.json();
        setPatients(Array.isArray(data) ? data : []);
      } catch {
        setPatients([]);
      }
    }

    loadPatients();
  }, [open]);

  useEffect(() => {
    if (!open || !appointment) return;

    setPatientId(appointment.patientId);
    setDate(toLocalInputValue(new Date(appointment.date)));
    setDurationMinutes(String(appointment.durationMinutes ?? 30));
    setProcedureName(appointment.procedureName ?? "");
    setPrice(
      appointment.price !== null && appointment.price !== undefined
        ? String(appointment.price)
        : ""
    );
    setNotes(appointment.notes ?? "");
    setRoom(appointment.room ?? "A");
    setStatus(appointment.status ?? "SCHEDULED");
    setPaymentStatus(appointment.paymentStatus ?? "PENDING");
    setScheduledBy(appointment.createdById ?? "");
    setError("");
  }, [open, appointment]);

  const canRender = open && appointment;

  const title = useMemo(() => {
    if (!appointment) return "Editar consulta";
    return appointment.patient?.name
      ? `Editar • ${appointment.patient.name}`
      : "Editar consulta";
  }, [appointment]);

  if (!canRender) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!appointment) return;

    setSaving(true);
    setError("");

    try {
      const res = await fetch(`/api/appointments/${appointment.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientId,
          date: new Date(date).toISOString(),
          durationMinutes: Number(durationMinutes),
          procedureName: procedureName || null,
          price: price ? Number(price) : null,
          notes: notes || null,
          room,
          status,
          paymentStatus,
          // Só troca quem agendou se o campo foi alterado.
          ...(scheduledBy !== (appointment.createdById ?? "") ? { sellerId: scheduledBy } : {}),
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data?.error ?? "Erro ao atualizar consulta.");
        return;
      }

      await onSaved();
      onClose();
    } catch {
      setError("Erro ao atualizar consulta.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!appointment) return;

    const confirmed = window.confirm("Tem certeza que deseja excluir esta consulta?");
    if (!confirmed) return;

    setDeleting(true);
    setError("");

    try {
      const res = await fetch(`/api/appointments/${appointment.id}`, {
        method: "DELETE",
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data?.error ?? "Erro ao excluir consulta.");
        return;
      }

      await onSaved();
      onClose();
    } catch {
      setError("Erro ao excluir consulta.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="modal-overlay">
      <div className="modal-panel max-w-2xl">
        <div className="modal-head">
          <div>
            <p className="micro-label text-brand-taupe">Agenda</p>
            <h2 className="mt-2 text-[28px] text-brand-strong" style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}>
              {title}
            </h2>
          </div>

          <button onClick={onClose} className="inline-flex h-10 w-10 items-center justify-center border border-brand-champagne/70 text-brand-taupe transition hover:text-brand-strong">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-6">
          {error && (
            <div className="border border-brand-ruby/20 bg-brand-ruby/5 px-4 py-3 text-sm text-brand-ruby">
              {error}
            </div>
          )}

          <div>
            <FieldLabel>Paciente</FieldLabel>
            <select
              value={patientId}
              onChange={(e) => setPatientId(e.target.value)}
              className="h-11 w-full border border-brand-champagne/70 px-3 text-sm outline-none bg-brand-surface"
              required
            >
              <option value="">Selecione...</option>
              {patients.map((patient) => (
                <option key={patient.id} value={patient.id}>
                  {patient.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="md:col-span-2">
              <FieldLabel>Data e hora</FieldLabel>
              <input
                type="datetime-local"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="h-11 w-full border border-brand-champagne/70 px-3 text-sm outline-none"
                required
              />
            </div>

            <div>
              <FieldLabel>Sala</FieldLabel>
              <select
                value={room}
                onChange={(e) => setRoom(e.target.value as Room)}
                className="h-11 w-full border border-brand-champagne/70 px-3 text-sm outline-none bg-brand-surface"
              >
                <option value="A">Sala A</option>
                <option value="B">Sala B</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <FieldLabel>Procedimento</FieldLabel>
              <select
                value={procedureName}
                onChange={(e) => setProcedureName(e.target.value)}
                className="h-11 w-full border border-brand-champagne/70 px-3 text-sm outline-none bg-brand-surface"
                required
              >
                <option value="">Selecione...</option>
                {PROCEDURES.map((proc) => (
                  <option key={proc} value={proc}>{proc}</option>
                ))}
              </select>
            </div>

            <div>
              <FieldLabel>Situação inicial</FieldLabel>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as AppointmentStatus)}
                className="h-11 w-full border border-brand-champagne/70 px-3 text-sm outline-none bg-brand-surface"
              >
                <option value="SCHEDULED">Agendada</option>
                <option value="CONFIRMED">Confirmada</option>
                <option value="COMPLETED">Compareceu / Concluída</option>
                <option value="NO_SHOW">Faltou</option>
                <option value="RESCHEDULED">Remarcou</option>
                <option value="RETURN">Retorno</option>
                <option value="FIT_IN">Encaixe</option>
                <option value="CANCELED">Cancelada</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <FieldLabel>Duração</FieldLabel>
              <select
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                className="h-11 w-full border border-brand-champagne/70 px-3 text-sm outline-none bg-brand-surface"
              >
                <option value="30">30 min</option>
                <option value="60">1 Hora</option>
                <option value="90">1h 30min</option>
                <option value="120">2 Horas</option>
              </select>
            </div>

            <div>
              <FieldLabel>Valor (Opcional)</FieldLabel>
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder="R$ 0,00"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="h-11 w-full border border-brand-champagne/70 px-3 text-sm outline-none"
              />
            </div>
            
            <div>
              <FieldLabel>Pagamento</FieldLabel>
              <select
                value={paymentStatus}
                onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
                className="h-11 w-full border border-brand-champagne/70 px-3 text-sm outline-none bg-brand-surface"
              >
                <option value="PENDING">Pendente</option>
                <option value="PAID">Pago</option>
                <option value="CANCELED">Cancelado</option>
              </select>
            </div>
          </div>

          <div>
            <FieldLabel>Agendado por</FieldLabel>
            <ScheduledBySelect
              value={scheduledBy}
              onChange={setScheduledBy}
              currentName={appointment?.createdByName}
              className="h-11 w-full border border-brand-champagne/70 px-3 text-sm outline-none bg-brand-surface"
            />
          </div>

          <div>
            <FieldLabel>Observações</FieldLabel>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="min-h-17.5 w-full border border-brand-champagne/70 p-3 text-sm outline-none resize-none"
            />
          </div>

          <div className="flex flex-wrap justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={handleDelete}
              disabled={deleting || saving}
              className="h-11 border border-brand-ruby/20 px-5 text-[12px] font-semibold text-brand-ruby disabled:opacity-60 hover:bg-brand-ruby/5 transition-colors"
            >
              {deleting ? "Excluindo..." : "Excluir Agendamento"}
            </button>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={onClose}
                className="btn-secondary h-11"
              >
                Cancelar
              </button>

              <button
                type="submit"
                disabled={saving}
                className="btn-primary h-11 disabled:opacity-60"
              >
                {saving ? "Salvando..." : "Salvar alterações"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
