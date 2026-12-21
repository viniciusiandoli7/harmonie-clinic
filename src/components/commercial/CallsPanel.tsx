"use client";

import { useCallback, useEffect, useState } from "react";
import { PhoneCall, Trash2 } from "lucide-react";
import { Empty, Panel, PatientSelect, buttonPrimary, fmtDate, fmtTime, inputClass } from "./shared";

type Call = {
  id: string;
  sellerName: string;
  contactName?: string | null;
  phone?: string | null;
  patientId?: string | null;
  answered: boolean;
  outcome?: string | null;
  notes?: string | null;
  calledAt: string;
};

export const OUTCOME_LABEL: Record<string, string> = {
  AGENDOU: "Agendou",
  INTERESSE: "Com interesse",
  RETORNAR: "Retornar depois",
  SEM_INTERESSE: "Sem interesse",
  NAO_ATENDEU: "Não atendeu",
};

export default function CallsPanel({ month, isAdmin }: { month: string; isAdmin: boolean }) {
  const [calls, setCalls] = useState<Call[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ patientId: "", contactName: "", phone: "", outcome: "INTERESSE", notes: "" });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/commercial/calls?month=${month}`, { cache: "no-store" });
      setCalls(res.ok ? await res.json() : []);
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    load();
  }, [load]);

  async function save() {
    setSaving(true);
    try {
      const res = await fetch("/api/commercial/calls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || "Não foi possível registrar.");
      setForm({ patientId: "", contactName: "", phone: "", outcome: "INTERESSE", notes: "" });
      await load();
    } catch (error) {
      alert(error instanceof Error ? error.message : "Não foi possível registrar.");
    } finally {
      setSaving(false);
    }
  }

  async function remove(call: Call) {
    if (!window.confirm("Excluir este registro de ligação?")) return;
    const res = await fetch(`/api/commercial/calls/${call.id}`, { method: "DELETE" });
    if (res.ok) setCalls((prev) => prev.filter((c) => c.id !== call.id));
  }

  const answered = calls.filter((c) => c.answered).length;

  return (
    <div className="space-y-6">
      <Panel title="Registrar ligação" subtitle="Só ligações atendidas contam para o bônus (E.1). Registre logo após a ligação.">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <div>
            <label>Paciente (se já cadastrada)</label>
            <PatientSelect value={form.patientId} onChange={(id, p) => setForm((f) => ({ ...f, patientId: id, contactName: p?.name || f.contactName, phone: p?.phone || f.phone }))} />
          </div>
          <div>
            <label>Nome do contato</label>
            <input value={form.contactName} onChange={(e) => setForm((f) => ({ ...f, contactName: e.target.value }))} className={inputClass} placeholder="Contato novo" />
          </div>
          <div>
            <label>Telefone</label>
            <input value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} className={inputClass} placeholder="(11) 9..." />
          </div>
          <div>
            <label>Resultado</label>
            <select value={form.outcome} onChange={(e) => setForm((f) => ({ ...f, outcome: e.target.value }))} className={inputClass}>
              {Object.entries(OUTCOME_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
        </div>
        <div className="mt-3 flex flex-col gap-3 md:flex-row md:items-end">
          <div className="flex-1">
            <label>Observação</label>
            <input value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} className={inputClass} placeholder="Ex.: quer saber valor de bioestimulador" />
          </div>
          <button type="button" disabled={saving} onClick={save} className={buttonPrimary}>
            <PhoneCall size={14} /> Registrar
          </button>
        </div>
      </Panel>

      <Panel title="Ligações do mês" subtitle={`${calls.length} registradas • ${answered} atendidas`}>
        {loading ? (
          <Empty>Carregando...</Empty>
        ) : calls.length === 0 ? (
          <Empty>Nenhuma ligação registrada neste mês.</Empty>
        ) : (
          <ul className="divide-y divide-brand-champagne/60">
            {calls.map((call) => (
              <li key={call.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-brand-strong">
                    {call.patientId ? <a href={`/patients/${call.patientId}`} className="hover:underline">{call.contactName || "Paciente"}</a> : call.contactName}
                    <span className={`ml-2 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.1em] ${call.answered ? "bg-emerald-50 text-emerald-700" : "bg-brand-surface-muted text-brand-text"}`}>
                      {OUTCOME_LABEL[call.outcome || ""] || call.outcome}
                    </span>
                  </p>
                  <p className="truncate text-[11px] text-brand-text/60">
                    {fmtDate(call.calledAt)} {fmtTime(call.calledAt)} {call.phone ? `• ${call.phone}` : ""} {isAdmin ? `• ${call.sellerName}` : ""} {call.notes ? `• ${call.notes}` : ""}
                  </p>
                </div>
                <button type="button" onClick={() => remove(call)} className="text-red-300 hover:text-red-500" aria-label="Excluir">
                  <Trash2 size={16} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
