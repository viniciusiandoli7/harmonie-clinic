"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Empty, Panel, PatientSelect, brl, buttonPrimary, fmtDate, inputClass } from "./shared";

type Opportunity = {
  id: string;
  evaluationDate: string;
  proposedPlan?: string | null;
  proposedValue: number;
  closedValue: number;
  status: string;
  notes?: string | null;
  sellerName?: string | null;
  patient: { id: string; name: string };
};

const STATUS_LABEL: Record<string, string> = {
  FOLLOW_UP: "Em negociação",
  CLOSED_SAME_DAY: "Fechou no dia",
  CLOSED_LATER: "Fechou depois",
  LOST_EXPENSIVE: "Perdida: preço",
  LOST_NO_INDICATION: "Perdida: sem indicação",
  LOST_OTHER: "Perdida: outro motivo",
};

const isClosed = (s: string) => s === "CLOSED_SAME_DAY" || s === "CLOSED_LATER";

export default function OpportunitiesPanel({ month, isAdmin }: { month: string; isAdmin: boolean }) {
  const [rows, setRows] = useState<Opportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ patientId: "", proposedPlan: "", proposedValue: "", status: "FOLLOW_UP", notes: "" });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/evaluation-conversions?month=${month}`, { cache: "no-store" });
      setRows(res.ok ? await res.json() : []);
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    load();
  }, [load]);

  async function save() {
    if (!form.patientId) return alert("Selecione a paciente.");
    setSaving(true);
    try {
      const res = await fetch("/api/evaluation-conversions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, proposedValue: Number(form.proposedValue) || 0 }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || "Não foi possível registrar.");
      setForm({ patientId: "", proposedPlan: "", proposedValue: "", status: "FOLLOW_UP", notes: "" });
      await load();
    } catch (error) {
      alert(error instanceof Error ? error.message : "Não foi possível registrar.");
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(row: Opportunity, status: string) {
    const closedValue = isClosed(status) && !row.closedValue ? Number(window.prompt("Valor fechado (R$):", String(row.proposedValue || "")) || 0) : row.closedValue;
    const res = await fetch(`/api/evaluation-conversions/${row.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, closedValue }),
    });
    if (res.ok) {
      const json = await res.json();
      setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, ...json } : r)));
    }
  }

  async function remove(row: Opportunity) {
    if (!window.confirm(`Excluir a oportunidade de ${row.patient.name}?`)) return;
    const res = await fetch(`/api/evaluation-conversions/${row.id}`, { method: "DELETE" });
    if (res.ok) setRows((prev) => prev.filter((r) => r.id !== row.id));
  }

  const closed = rows.filter((r) => isClosed(r.status)).length;
  const rate = rows.length ? Math.round((closed / rows.length) * 100) : 0;

  return (
    <div className="space-y-6">
      <Panel title="Nova oportunidade" subtitle="Contato com interesse real (E.3). Cada paciente conta uma vez no mês; o bônus exige 15+ oportunidades.">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <div>
            <label>Paciente</label>
            <PatientSelect value={form.patientId} onChange={(id) => setForm((f) => ({ ...f, patientId: id }))} />
          </div>
          <div>
            <label>Plano proposto</label>
            <input value={form.proposedPlan} onChange={(e) => setForm((f) => ({ ...f, proposedPlan: e.target.value }))} className={inputClass} placeholder="Ex.: Botox 50 UI + CO2" />
          </div>
          <div>
            <label>Valor proposto (R$)</label>
            <input type="number" value={form.proposedValue} onChange={(e) => setForm((f) => ({ ...f, proposedValue: e.target.value }))} className={inputClass} />
          </div>
          <div>
            <label>Situação</label>
            <select value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))} className={inputClass}>
              {Object.entries(STATUS_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
        </div>
        <div className="mt-3 flex flex-col gap-3 md:flex-row md:items-end">
          <div className="flex-1">
            <label>Observação</label>
            <input value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} className={inputClass} />
          </div>
          <button type="button" disabled={saving} onClick={save} className={buttonPrimary}>
            <Plus size={14} /> Registrar
          </button>
        </div>
      </Panel>

      <Panel title="Oportunidades do mês" subtitle={`${rows.length} oportunidades • ${closed} fechadas • conversão ${rate}%`}>
        {loading ? (
          <Empty>Carregando...</Empty>
        ) : rows.length === 0 ? (
          <Empty>Nenhuma oportunidade registrada neste mês.</Empty>
        ) : (
          <ul className="divide-y divide-brand-champagne/60">
            {rows.map((row) => (
              <li key={row.id} className="flex flex-col gap-3 py-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0">
                  <a href={`/patients/${row.patient.id}`} className="text-[13px] font-semibold text-brand-strong hover:underline">{row.patient.name}</a>
                  <p className="truncate text-[11px] text-brand-text/60">
                    {fmtDate(row.evaluationDate)} • {row.proposedPlan || "Plano não informado"} • proposto {brl(row.proposedValue)}
                    {row.closedValue ? ` • fechado ${brl(row.closedValue)}` : ""} {isAdmin && row.sellerName ? `• ${row.sellerName}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <select value={row.status} onChange={(e) => updateStatus(row, e.target.value)} className={`h-9 w-52 rounded-sm border border-[rgba(100,28,44,.16)] bg-brand-surface px-2 text-[12px] ${isClosed(row.status) ?"text-brand-success":"text-brand-strong"}`}>
                    {Object.entries(STATUS_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                  <button type="button" onClick={() => remove(row)} className="text-brand-ruby/60 hover:text-brand-ruby" aria-label="Excluir">
                    <Trash2 size={16} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
