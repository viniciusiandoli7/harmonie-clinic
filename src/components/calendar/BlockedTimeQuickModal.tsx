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
    <label className="mb-2">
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
    <div className="modal-overlay">
      <div className="modal-panel max-w-xl">
        <div className="modal-head">
          <div>
            <p className="micro-label text-brand-taupe">
              Agenda
            </p>
            <h2
              className="mt-2 text-[28px] text-brand-strong"
              style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
            >
              Novo Bloqueio
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 w-10 items-center justify-center border border-brand-champagne/70 text-brand-taupe transition hover:text-brand-strong"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-6">
          {error && (
            <div className="border border-brand-ruby/20 bg-brand-ruby/5 px-4 py-3 text-sm text-brand-ruby">
              {error}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border border-brand-background bg-brand-surface px-4 py-3">
            <div>
              <p className="micro-label text-brand-primary">Bloqueio geral</p>
              <p className="mt-1 text-[11px] text-brand-taupe">O período fica indisponível para novas consultas nas duas salas.</p>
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
              className="h-9 border border-brand-ruby/20 bg-brand-surface px-3 text-[11px] font-semibold text-brand-primary transition hover:bg-brand-ruby/5"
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
                className="h-11 w-full border border-brand-champagne/70 px-3 text-sm outline-none"
                required
              />
            </div>

            <div>
              <FieldLabel>Fim</FieldLabel>
              <input
                type="datetime-local"
                value={end}
                onChange={(e) => setEnd(e.target.value)}
                className="h-11 w-full border border-brand-champagne/70 px-3 text-sm outline-none"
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
              className="h-11 w-full border border-brand-champagne/70 px-3 text-sm outline-none"
            />
          </div>

          <div className="flex justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="h-11 border border-brand-champagne/70 px-5 text-[12px] font-semibold text-brand-strong"
            >
              Cancelar
            </button>

            <button
              type="submit"
              disabled={saving}
              className="h-11 bg-brand-strong px-5 text-[12px] font-semibold text-white disabled:opacity-60"
            >
              {saving ? "Salvando..." : "Salvar bloqueio"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}