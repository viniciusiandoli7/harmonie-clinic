"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";

type BlockedTime = {
  id: string;
  start: string;
  end: string;
  reason?: string | null;
};

type Props = {
  open: boolean;
  blockedTime: BlockedTime | null;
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

function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <label className="mb-2">
      {children}
    </label>
  );
}

export default function BlockedTimeEditModal({
  open,
  blockedTime,
  onClose,
  onSaved,
}: Props) {
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open || !blockedTime) return;

    setStart(toLocalInputValue(new Date(blockedTime.start)));
    setEnd(toLocalInputValue(new Date(blockedTime.end)));
    setReason(blockedTime.reason ?? "");
    setError("");
  }, [open, blockedTime]);

  if (!open || !blockedTime) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");

    try {
      const res = await fetch(`/api/blocked-times/${blockedTime.id}`, {
        method: "PATCH",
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
        setError(data?.error ?? "Erro ao atualizar bloqueio.");
        return;
      }

      await onSaved();
      onClose();
    } catch {
      setError("Erro ao atualizar bloqueio.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    const confirmed = window.confirm("Tem certeza que deseja excluir este bloqueio?");
    if (!confirmed) return;

    setDeleting(true);
    setError("");

    try {
      const res = await fetch(`/api/blocked-times/${blockedTime.id}`, {
        method: "DELETE",
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data?.error ?? "Erro ao excluir bloqueio.");
        return;
      }

      await onSaved();
      onClose();
    } catch {
      setError("Erro ao excluir bloqueio.");
    } finally {
      setDeleting(false);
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
              Editar Bloqueio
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

          <div className="flex flex-wrap justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={handleDelete}
              disabled={deleting || saving}
              className="h-11 border border-brand-ruby/20 px-5 text-[12px] font-semibold text-brand-ruby disabled:opacity-60"
            >
              {deleting ? "Excluindo..." : "Excluir"}
            </button>

            <div className="flex gap-3">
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
                {saving ? "Salvando..." : "Salvar alterações"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}