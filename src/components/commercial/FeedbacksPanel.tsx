"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, MessageSquareHeart, Trash2 } from "lucide-react";
import { Empty, Panel, PatientSelect, buttonGhost, buttonPrimary, fmtDate, inputClass } from "./shared";

type Feedback = {
  id: string;
  sellerName: string;
  patientId: string;
  patientName: string;
  content: string;
  rating?: number | null;
  approved: boolean;
  createdAt: string;
};

const dayOf = (value: string | Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(value));

/**
 * Feedbacks de pacientes. Com `day`, vira a seção dentro do fechamento do dia: só os
 * feedbacks daquele dia (e da comercial em `sellerName`, na visão da Dra.), sem cartões em volta.
 */
export default function FeedbacksPanel({ month, isAdmin, day, sellerName }: { month: string; isAdmin: boolean; day?: string; sellerName?: string }) {
  const [rows, setRows] = useState<Feedback[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ patientId: "", content: "", rating: "5" });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/commercial/feedbacks?month=${month}`, { cache: "no-store" });
      setRows(res.ok ? await res.json() : []);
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
      const res = await fetch("/api/commercial/feedbacks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, rating: Number(form.rating) }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || "Não foi possível registrar.");
      setForm({ patientId: "", content: "", rating: "5" });
      await load();
    } catch (error) {
      alert(error instanceof Error ? error.message : "Não foi possível registrar.");
    } finally {
      setSaving(false);
    }
  }

  async function approve(row: Feedback, approved: boolean) {
    const res = await fetch(`/api/commercial/feedbacks/${row.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ approved }),
    });
    if (res.ok) setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, approved } : r)));
  }

  async function remove(row: Feedback) {
    if (!window.confirm("Excluir este feedback?")) return;
    const res = await fetch(`/api/commercial/feedbacks/${row.id}`, { method: "DELETE" });
    const json = await res.json().catch(() => null);
    if (!res.ok) return alert(json?.error || "Não foi possível excluir.");
    setRows((prev) => prev.filter((r) => r.id !== row.id));
  }

  const approvedCount = rows.filter((r) => r.approved).length;

  if (day) {
    const mine = sellerName ? rows.filter((r) => r.sellerName === sellerName) : rows;
    const ofDay = mine.filter((r) => dayOf(r.createdAt) === day);
    const approvedMonth = mine.filter((r) => r.approved).length;
    // O feedback é registrado com a data de agora: só dá para registrar no fechamento de hoje.
    const canRegister = !isAdmin && day === dayOf(new Date());
    return (
      <div className="space-y-4">
        {canRegister && (
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-[1fr_120px]">
              <div>
                <label>Paciente</label>
                <PatientSelect value={form.patientId} onChange={(id) => setForm((f) => ({ ...f, patientId: id }))} />
              </div>
              <div>
                <label>Nota</label>
                <select value={form.rating} onChange={(e) => setForm((f) => ({ ...f, rating: e.target.value }))} className={inputClass}>
                  {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{"★".repeat(n)}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="feedback-content">O que a paciente disse</label>
              <textarea id="feedback-content" rows={3} value={form.content} onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))} placeholder="Do jeito que ela falou, espontaneamente" className="w-full border px-3 py-2.5 text-[14px] leading-6" />
            </div>
            <button type="button" disabled={saving} onClick={save} className="btn-secondary h-11 disabled:opacity-60">
              <MessageSquareHeart size={15} /> {saving ? "Registrando…" : "Registrar feedback"}
            </button>
          </div>
        )}

        {loading ? (
          <p className="text-[13px] text-brand-taupe">Carregando…</p>
        ) : ofDay.length === 0 ? (
          <p className="text-[13px] text-brand-taupe">Nenhum feedback registrado neste dia.</p>
        ) : (
          <ul className="divide-y divide-brand-champagne/60">
            {ofDay.map((row) => (
              <li key={row.id} className="flex items-start justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-brand-strong">
                    <a href={`/patients/${row.patientId}`} className="hover:underline">{row.patientName}</a>
                    {row.rating ? <span className="ml-2 text-brand-warning">{"★".repeat(row.rating)}</span> : null}
                    <span className={`ml-2 rounded-full px-2 py-0.5 text-[11px] font-semibold ${row.approved ? "bg-brand-success/10 text-brand-success" : "bg-brand-warning/10 text-brand-warning"}`}>
                      {row.approved ? "Aprovado" : "Aguardando aprovação"}
                    </span>
                  </p>
                  <p className="mt-1 whitespace-pre-line text-[13px] text-brand-text">{row.content}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {isAdmin && (
                    <button type="button" onClick={() => approve(row, !row.approved)} className={buttonGhost}>
                      <CheckCircle2 size={13} /> {row.approved ? "Desaprovar" : "Aprovar"}
                    </button>
                  )}
                  <button type="button" onClick={() => remove(row)} className="text-brand-ruby/60 hover:text-brand-ruby" aria-label="Excluir feedback">
                    <Trash2 size={16} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="text-[12px] text-brand-taupe">
          {approvedMonth} {approvedMonth === 1 ? "aprovado" : "aprovados"} no mês. A cada 6 aprovados, R$ 50 de bônus.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Panel title="Registrar feedback" subtitle="O que a paciente falou espontaneamente. A cada 6 feedbacks aprovados no mês, R$ 50 de bônus.">
        <div className="grid gap-3 md:grid-cols-[1fr_140px]">
          <div>
            <label>Paciente</label>
            <PatientSelect value={form.patientId} onChange={(id) => setForm((f) => ({ ...f, patientId: id }))} />
          </div>
          <div>
            <label>Nota</label>
            <select value={form.rating} onChange={(e) => setForm((f) => ({ ...f, rating: e.target.value }))} className={inputClass}>
              {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{"★".repeat(n)}</option>)}
            </select>
          </div>
        </div>
        <div className="mt-3 flex flex-col gap-3 md:flex-row md:items-end">
          <div className="flex-1">
            <label>O que a paciente disse</label>
            <textarea value={form.content} onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))} className={`${inputClass} h-20 py-2`} />
          </div>
          <button type="button" disabled={saving} onClick={save} className={buttonPrimary}>
            <MessageSquareHeart size={14} /> Registrar
          </button>
        </div>
      </Panel>

      <Panel title="Feedbacks do mês" subtitle={`${rows.length} registrados, ${approvedCount} aprovados`}>
        {loading ? (
          <Empty>Carregando...</Empty>
        ) : rows.length === 0 ? (
          <Empty>Nenhum feedback neste mês.</Empty>
        ) : (
          <ul className="divide-y divide-brand-champagne/60">
            {rows.map((row) => (
              <li key={row.id} className="flex flex-col gap-3 py-3 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-brand-strong">
                    <a href={`/patients/${row.patientId}`} className="hover:underline">{row.patientName}</a>
                    {row.rating ? <span className="ml-2 text-brand-warning">{"★".repeat(row.rating)}</span> : null}
                    <span className={`ml-2 rounded-full px-2 py-0.5 text-[11px] font-semibold ${row.approved ?"bg-brand-success/10 text-brand-success":"bg-brand-warning/10 text-brand-warning"}`}>
                      {row.approved ? "Aprovado" : "Aguardando aprovação"}
                    </span>
                  </p>
                  <p className="mt-1 whitespace-pre-line text-[12px] text-brand-text/75">{row.content}</p>
                  <p className="mt-1 text-[11px] text-brand-taupe">{fmtDate(row.createdAt)}, por {row.sellerName}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {isAdmin && (
                    <button type="button" onClick={() => approve(row, !row.approved)} className={buttonGhost}>
                      <CheckCircle2 size={13} /> {row.approved ? "Desaprovar" : "Aprovar"}
                    </button>
                  )}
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
