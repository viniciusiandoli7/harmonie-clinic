"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";

type Props = {
  open: boolean;
  initialDate: string | null;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
};

function toLocalInputValue(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  const yyyy = date.getFullYear();
  const mm = pad(date.getMonth() + 1);
  const dd = pad(date.getDate());
  const hh = pad(date.getHours());
  const mi = pad(date.getMinutes());
  return `${yyyy}-${mm}-${dd}T${hh}:${mi}`;
}

function addMinutes(date: Date, minutes: number) {
  return new Date(date.getTime() + minutes * 60 * 1000);
}

function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <label className="mb-2 block text-[10px] font-semibold uppercase tracking-[0.22em] text-[#A18C7C]">
      {children}
    </label>
  );
}

export default function BlockedTimeQuickModal({
  open,
  initialDate,
  onClose,
  onSaved,
}: Props) {
  const [start, setStart] = useState(toLocalInputValue(new Date()));
  const [end, setEnd] = useState(toLocalInputValue(addMinutes(new Date(), 30)));
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;

    const base = initialDate ? new Date(initialDate) : new Date();
    const endDate = addMinutes(base, 30);

    setStart(toLocalInputValue(base));
    setEnd(toLocalInputValue(endDate));
    setReason("");
    setError("");
  }, [open, initialDate]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");

    try {
      const res = await fetch("/api/blocked-times", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          start: new Date(start).toISOString(),
          end: new Date(end).toISOString(),
          reason: reason || null,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data?.error ?? "Erro ao criar bloqueio.");
        return;
      }

      await onSaved();
      onClose();
    } catch {
      setError("Erro ao criar bloqueio.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[95] flex items-center justify-center bg-black/45 p-4">
      <div className="w-full max-w-xl border border-[#F0ECE4] bg-brand-surface shadow-[0_20px_60px_rgba(17,17,17,0.18)]">
        <div className="flex items-center justify-between border-b border-[#F0ECE4] bg-[#F8F3EC] px-6 py-4">
          <div>
            <p className="text-[10px] uppercase tracking-[0.34em] text-[#C8A35F]">
              Agenda
            </p>
            <h2
              className="mt-2 text-[28px] text-[#111111]"
              style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
            >
              Novo Bloqueio
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 w-10 items-center justify-center border border-[#ECE7DD] text-[#64748B] transition hover:text-[#111111]"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-6">
          {error && (
            <div className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border border-[#F0ECE4] bg-[#F8F3EC] px-4 py-3">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#641C2C]">Bloqueio geral</p>
              <p className="mt-1 text-[11px] text-[#64748B]">O período fica indisponível para novas consultas nas duas salas.</p>
            </div>
            <button
              type="button"
              onClick={() => {
                const base = start ? new Date(start) : (initialDate ? new Date(initialDate) : new Date());
                base.setHours(8, 0, 0, 0);
                const finish = new Date(base);
                finish.setHours(20, 30, 0, 0);
                setStart(toLocalInputValue(base));
                setEnd(toLocalInputValue(finish));
              }}
              className="h-9 border border-[#DCC2C7] bg-brand-surface px-3 text-[10px] font-bold uppercase tracking-[0.12em] text-[#641C2C] transition hover:bg-[#F4E8E8]"
            >
              Usar diária 08:00–20:30
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <FieldLabel>Início</FieldLabel>
              <input
                type="datetime-local"
                value={start}
                onChange={(e) => setStart(e.target.value)}
                className="h-11 w-full border border-[#ECE7DD] px-3 text-sm outline-none"
                required
              />
            </div>

            <div>
              <FieldLabel>Fim</FieldLabel>
              <input
                type="datetime-local"
                value={end}
                onChange={(e) => setEnd(e.target.value)}
                className="h-11 w-full border border-[#ECE7DD] px-3 text-sm outline-none"
                required
              />
            </div>
          </div>

          <div>
            <FieldLabel>Motivo</FieldLabel>
            <input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Ex.: Frei Caneca, Mooca, Perdizes, compromisso"
              className="h-11 w-full border border-[#ECE7DD] px-3 text-sm outline-none"
            />
          </div>

          <div className="flex justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="h-11 border border-[#ECE7DD] px-5 text-[12px] font-semibold uppercase tracking-[0.14em] text-[#111827]"
            >
              Cancelar
            </button>

            <button
              type="submit"
              disabled={saving}
              className="h-11 bg-[#111111] px-5 text-[12px] font-semibold uppercase tracking-[0.14em] text-white disabled:opacity-60"
            >
              {saving ? "Salvando..." : "Salvar bloqueio"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}