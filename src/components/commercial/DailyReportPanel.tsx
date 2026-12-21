"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Check, ChevronLeft, ChevronRight, ClipboardCopy, Loader2, Minus, Plus, Send, X } from "lucide-react";
import { brl, fmtTime } from "./shared";

type Pending = { text: string; done: boolean; carried?: boolean };

type Summary = {
  appointments: { id: string; date: string; procedureName?: string | null; patientId: string | null; patientName: string }[];
  salesToday: { id: string; patientId: string | null; patientName: string; description: string; value: number }[];
  salesTodayTotal: number;
  answeredCallsToday: number;
  cycle: { start: string; end: string; goal: number; sold: number; salesCount: number; received: number; rate: number; commission: number; missing: number };
};

type Report = {
  id: string | null;
  sellerName: string;
  date: string;
  cycleStart: string;
  cycleEnd: string;
  cycleGoal: number | null;
  videoPosted: boolean;
  newContacts: number;
  answeredCalls?: number | null;
  recoveryCalls: string | null;
  broadcastDone: boolean;
  broadcastNotes: string | null;
  pendingJson: Pending[] | null;
  notes: string | null;
  submittedAt: string | null;
  updatedAt: string | null;
};

type Form = {
  videoPosted: boolean;
  newContacts: number;
  answeredCalls: number;
  recoveryCalls: string;
  broadcastDone: boolean;
  broadcastNotes: string;
  pending: Pending[];
  notes: string;
  cycleStart: string;
  cycleEnd: string;
  cycleGoal: number;
};

const todayISO = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
const toDayInput = (value: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(value));
const shiftDay = (day: string, delta: number) => {
  const d = new Date(`${day}T12:00:00-03:00`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
};
const dayTitle = (day: string) => {
  if (day === todayISO()) return "Hoje";
  if (day === shiftDay(todayISO(), -1)) return "Ontem";
  const label = new Date(`${day}T12:00:00-03:00`).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
  return label.charAt(0).toUpperCase() + label.slice(1);
};
const shortDate = (value: string) => new Date(value).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" });
const weekdayDate = (value: string) => {
  const label = new Date(value).toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" });
  return label.charAt(0).toUpperCase() + label.slice(1);
};

function toForm(report: Report): Form {
  return {
    videoPosted: !!report.videoPosted,
    newContacts: report.newContacts || 0,
    answeredCalls: report.answeredCalls || 0,
    recoveryCalls: report.recoveryCalls || "",
    broadcastDone: !!report.broadcastDone,
    broadcastNotes: report.broadcastNotes || "",
    pending: (report.pendingJson || []).map((p) => ({ text: p.text, done: !!p.done, carried: !report.id })),
    notes: report.notes || "",
    cycleStart: toDayInput(report.cycleStart),
    cycleEnd: toDayInput(report.cycleEnd),
    cycleGoal: report.cycleGoal || 50000,
  };
}

/* ------------------------------------------------------------------ */
/* Peças                                                                */
/* ------------------------------------------------------------------ */

function DayNav({ day, onChange }: { day: string; onChange: (d: string) => void }) {
  const isToday = day === todayISO();
  return (
    <div className="flex items-center gap-1">
      <button type="button" onClick={() => onChange(shiftDay(day, -1))} className="rounded p-2 text-brand-taupe hover:bg-brand-primary/5 hover:text-brand-primary" aria-label="Dia anterior">
        <ChevronLeft size={18} strokeWidth={1.6} />
      </button>
      <div className="min-w-[150px] text-center">
        <p className="text-[16px] font-semibold leading-none text-brand-strong">{dayTitle(day)}</p>
        <p className="mt-1 text-[11px] text-brand-taupe">{new Date(`${day}T12:00:00-03:00`).toLocaleDateString("pt-BR")}</p>
      </div>
      <button type="button" disabled={isToday} onClick={() => onChange(shiftDay(day, 1))} className="rounded p-2 text-brand-taupe hover:bg-brand-primary/5 hover:text-brand-primary disabled:opacity-30" aria-label="Próximo dia">
        <ChevronRight size={18} strokeWidth={1.6} />
      </button>
      {!isToday && (
        <button type="button" onClick={() => onChange(todayISO())} className="ml-1 rounded border border-brand-champagne px-2.5 py-1 text-[12px] text-brand-primary hover:bg-brand-primary/5">
          Hoje
        </button>
      )}
    </div>
  );
}

function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`flex w-full items-center justify-between gap-4 rounded border px-4 py-3.5 text-left transition-colors ${
 checked ?"border-brand-primary/40 bg-brand-primary/[0.05]":"border-brand-champagne bg-brand-surface hover:border-brand-primary/30"
 }`}
    >
      <span>
        <span className="block text-[14px] font-medium text-brand-strong">{label}</span>
        {hint && <span className="mt-0.5 block text-[12px] text-brand-taupe">{hint}</span>}
      </span>
      <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border transition-colors ${checked ?"border-brand-primary bg-brand-primary text-brand-background":"border-brand-champagne text-transparent"}`}>
        <Check size={14} strokeWidth={2.2} />
      </span>
    </button>
  );
}

function Stepper({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  return (
    <div className="flex items-center rounded border border-brand-champagne bg-brand-surface">
      <button type="button" onClick={() => onChange(Math.max(0, value - 1))} className="grid h-12 w-12 place-items-center text-brand-taupe hover:text-brand-primary" aria-label="Diminuir">
        <Minus size={16} />
      </button>
      <input
        type="number"
        min={0}
        value={value}
        onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))}
        className="h-12 w-full min-w-0 border-0 bg-transparent text-center text-[20px] font-semibold tabular-nums text-brand-strong focus:shadow-none"
        aria-label={label}
      />
      <button type="button" onClick={() => onChange(value + 1)} className="grid h-12 w-12 place-items-center text-brand-taupe hover:text-brand-primary" aria-label="Aumentar">
        <Plus size={16} />
      </button>
    </div>
  );
}

function PendingList({ items, onChange, readOnly }: { items: Pending[]; onChange?: (items: Pending[]) => void; readOnly?: boolean }) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const text = draft.trim();
    if (!text || !onChange) return;
    onChange([...items, { text, done: false }]);
    setDraft("");
  };
  const open = items.filter((i) => !i.done).length;

  return (
    <div>
      {items.length === 0 && readOnly && <p className="text-[13px] text-brand-taupe">Sem pendências.</p>}
      <ul className="space-y-1">
        {items.map((item, index) => (
          <li key={`${item.text}-${index}`} className="group flex items-start gap-3 rounded px-1 py-1.5">
            <button
              type="button"
              disabled={readOnly}
              onClick={() => onChange?.(items.map((it, i) => (i === index ? { ...it, done: !it.done } : it)))}
              className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-sm border transition-colors ${item.done ?"border-brand-primary bg-brand-primary text-brand-background":"border-brand-taupe/60 text-transparent hover:border-brand-primary"}`}
              aria-label={item.done ? "Marcar como pendente" : "Marcar como feito"}
            >
              <Check size={13} strokeWidth={2.4} />
            </button>
            <span className={`flex-1 text-[14px] leading-6 ${item.done ?"text-brand-taupe line-through":"text-brand-strong"}`}>
              {item.text}
              {item.carried && !item.done && <span className="ml-2 text-[11px] text-brand-taupe">veio do último fechamento</span>}
            </span>
            {!readOnly && (
              <button type="button" onClick={() => onChange?.(items.filter((_, i) => i !== index))} className="rounded p-1 text-brand-taupe opacity-60 hover:text-brand-ruby group-hover:opacity-100" aria-label="Remover pendência">
                <X size={14} />
              </button>
            )}
          </li>
        ))}
      </ul>
      {!readOnly && (
        <div className="mt-2 flex gap-2">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                add();
              }
            }}
            placeholder="Ex.: remarcar Michel em janeiro"
            className="h-11 min-w-0 flex-1 border px-3 text-[14px]"
          />
          <button type="button" onClick={add} className="btn-secondary h-11 px-4">
            <Plus size={15} /> Adicionar
          </button>
        </div>
      )}
      {items.length > 0 && <p className="mt-2 text-[12px] text-brand-taupe">{open} em aberto · as não concluídas passam para o próximo fechamento</p>}
    </div>
  );
}

function SystemColumn({ summary }: { summary: Summary }) {
  const byDay = useMemo(() => {
    const groups = new Map<string, Summary["appointments"]>();
    for (const a of summary.appointments) {
      const key = toDayInput(a.date);
      groups.set(key, [...(groups.get(key) || []), a]);
    }
    return [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [summary.appointments]);
  const pct = summary.cycle.goal > 0 ? Math.min(100, (summary.cycle.sold / summary.cycle.goal) * 100) : 0;

  return (
    <div className="space-y-8">
      <section>
        <div className="flex items-baseline justify-between">
          <h3 className="font-sans text-[14px] font-semibold">Agendamentos feitos</h3>
          <span className="text-[20px] font-semibold tabular-nums text-brand-primary">{summary.appointments.length}</span>
        </div>
        {byDay.length === 0 ? (
          <p className="mt-2 text-[13px] text-brand-taupe">Nenhum agendamento criado por você neste dia. Os que você marcar na Agenda aparecem aqui sozinhos.</p>
        ) : (
          <div className="mt-3 space-y-3">
            {byDay.map(([day, list]) => (
              <div key={day}>
                <p className="text-[12px] font-medium text-brand-text">{weekdayDate(list[0].date)}</p>
                <ul className="mt-1 border-l border-brand-champagne pl-3">
                  {list.map((a) => (
                    <li key={a.id} className="py-0.5 text-[13px] text-brand-strong">
                      {a.patientId ? <Link href={`/patients/${a.patientId}`} className="hover:text-brand-primary hover:underline">{a.patientName}</Link> : a.patientName}
                      <span className="text-brand-taupe"> · {fmtTime(a.date)}{a.procedureName ? ` · ${a.procedureName}` : ""}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <div className="flex items-baseline justify-between">
          <h3 className="font-sans text-[14px] font-semibold">Vendas fechadas</h3>
          <span className="text-[20px] font-semibold tabular-nums text-brand-primary">{brl(summary.salesTodayTotal)}</span>
        </div>
        {summary.salesToday.length === 0 ? (
          <p className="mt-2 text-[13px] text-brand-taupe">Nenhuma venda sua neste dia.</p>
        ) : (
          <ul className="mt-2 divide-y divide-brand-champagne/60">
            {summary.salesToday.map((s) => (
              <li key={s.id} className="flex justify-between gap-3 py-2 text-[13px]">
                <span className="min-w-0 truncate text-brand-strong">{s.patientName} <span className="text-brand-taupe">· {s.description}</span></span>
                <span className="shrink-0 tabular-nums">{brl(s.value)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h3 className="font-sans text-[14px] font-semibold">Meta do ciclo</h3>
        <p className="text-[12px] text-brand-taupe">{shortDate(summary.cycle.start)} a {shortDate(summary.cycle.end)}</p>
        <div className="mt-4 h-[3px] bg-brand-champagne/70">
          <div className="h-full bg-brand-primary transition-[width] duration-700" style={{ width: `${pct}%` }} />
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-[13px]">
          <div><dt className="text-brand-taupe">Meta</dt><dd className="text-[16px] font-semibold tabular-nums text-brand-strong">{brl(summary.cycle.goal)}</dd></div>
          <div><dt className="text-brand-taupe">Vendido ({summary.cycle.salesCount})</dt><dd className="text-[16px] font-semibold tabular-nums text-brand-strong">{brl(summary.cycle.sold)}</dd></div>
          <div><dt className="text-brand-taupe">Faltam</dt><dd className="text-[16px] font-semibold tabular-nums text-brand-primary">{brl(summary.cycle.missing)}</dd></div>
          <div><dt className="text-brand-taupe">Comissão até agora</dt><dd className="text-[16px] font-semibold tabular-nums text-brand-strong">{brl(summary.cycle.commission)}</dd></div>
        </dl>
        <p className="mt-2 text-[11px] leading-5 text-brand-taupe">
          Comissão estimada sobre o recebido no ciclo ({brl(summary.cycle.received)}, faixa de {Math.round(summary.cycle.rate * 100)}%). O valor final é validado pela Dra. Mariana.
        </p>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Visão da comercial                                                   */
/* ------------------------------------------------------------------ */

function MyDailyReport() {
  const [day, setDay] = useState(todayISO());
  const [form, setForm] = useState<Form | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [text, setText] = useState("");
  const [submittedAt, setSubmittedAt] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [saving, setSaving] = useState<"idle" | "saving" | "submitting">("idle");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [showCycle, setShowCycle] = useState(false);
  const dirty = useRef(false);
  const timer = useRef<number | null>(null);

  const load = useCallback(async (target: string) => {
    setForm(null);
    setError("");
    const res = await fetch(`/api/commercial/daily?date=${target}`, { cache: "no-store" });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.report || !json?.summary) {
      setError(json?.error || "Não foi possível carregar o fechamento. Atualize a página.");
      return;
    }
    dirty.current = false;
    setForm(toForm(json.report));
    setSummary(json.summary);
    setText(json.text);
    setSubmittedAt(json.report.submittedAt);
    setSavedAt(json.report.id ? json.report.updatedAt : null);
  }, []);

  useEffect(() => {
    load(day);
  }, [day, load]);

  const save = useCallback(
    async (submit: boolean) => {
      if (!form) return;
      setSaving(submit ? "submitting" : "saving");
      setError("");
      try {
        const res = await fetch("/api/commercial/daily", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ date: day, submit, ...form, pending: form.pending.map(({ text, done }) => ({ text, done })) }),
        });
        const json = await res.json().catch(() => null);
        if (!res.ok) throw new Error(json?.error || "Não foi possível salvar.");
        dirty.current = false;
        setSavedAt(json.updatedAt);
        if (submit) {
          setSubmittedAt(json.submittedAt);
          await load(day);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Não foi possível salvar.");
      } finally {
        setSaving("idle");
      }
    },
    [day, form, load],
  );

  // Salvamento automático do rascunho 1,5 s depois da última alteração.
  useEffect(() => {
    if (!form || !dirty.current) return;
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => save(false), 1500);
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [form, save]);

  const update = (patch: Partial<Form>) => {
    dirty.current = true;
    setForm((prev) => (prev ? { ...prev, ...patch } : prev));
  };

  async function copyText() {
    await navigator.clipboard?.writeText(text).catch(() => null);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div>
      <div className="flex flex-col gap-3 border-b border-brand-champagne/70 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <DayNav day={day} onChange={setDay} />
        <p className="text-[12px] text-brand-taupe" aria-live="polite">
          {saving === "saving" ? "Salvando…" : submittedAt ? `Enviado às ${fmtTime(submittedAt)}${savedAt && new Date(savedAt).getTime() - new Date(submittedAt).getTime() > 5000 ? " · alterado depois" : ""}` : savedAt ? `Rascunho salvo às ${fmtTime(savedAt)}` : "Ainda não salvo"}
        </p>
      </div>

      {!form || !summary ? (
        <p className="py-16 text-center text-[13px] text-brand-taupe">{error || "Carregando…"}</p>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
          <div className="space-y-8">
            <section>
              <h3 className="font-sans text-[14px] font-semibold">O que você fez</h3>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <Toggle checked={form.videoPosted} onChange={(v) => update({ videoPosted: v })} label="Vídeo no status" hint="Postado hoje" />
                <Toggle checked={form.broadcastDone} onChange={(v) => update({ broadcastDone: v })} label="Disparo do plano anual" hint="50 mensagens enviadas" />
              </div>
            </section>

            <section className="grid gap-6 sm:grid-cols-2">
              <div>
                <label>Novos contatos</label>
                <Stepper label="Novos contatos" value={form.newContacts} onChange={(v) => update({ newContacts: v })} />
              </div>
              <div>
                <label>Ligações atendidas</label>
                <Stepper label="Ligações atendidas" value={form.answeredCalls} onChange={(v) => update({ answeredCalls: v })} />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="recovery">Ligações de repescagem</label>
                <textarea id="recovery" rows={3} value={form.recoveryCalls} onChange={(e) => update({ recoveryCalls: e.target.value })} placeholder="Com quem você falou e o que ficou combinado" className="w-full border px-3 py-2.5 text-[14px] leading-6" />
              </div>
            </section>

            {form.broadcastDone && (
              <section>
                <label htmlFor="broadcast">Quem respondeu ao disparo</label>
                <textarea id="broadcast" rows={3} value={form.broadcastNotes} onChange={(e) => update({ broadcastNotes: e.target.value })} placeholder={"Michel - consulta\nRodolfo - consulta"} className="w-full border px-3 py-2.5 text-[14px] leading-6" />
              </section>
            )}

            <section>
              <h3 className="font-sans text-[14px] font-semibold">Pendências e retornos</h3>
              <div className="mt-3">
                <PendingList items={form.pending} onChange={(pending) => update({ pending })} />
              </div>
            </section>

            <section>
              <label htmlFor="notes">Observações e recados para a equipe</label>
              <textarea id="notes" rows={4} value={form.notes} onChange={(e) => update({ notes: e.target.value })} placeholder={"Fernanda falta R$ 1.000 para dia 10/01\nTentar fechar o botox do Felipe"} className="w-full border px-3 py-2.5 text-[14px] leading-6" />
            </section>

            <section className="rounded border border-brand-champagne/80 px-4 py-3">
              <button type="button" onClick={() => setShowCycle((v) => !v)} className="flex w-full items-center justify-between text-left text-[13px] text-brand-text">
                <span>Ciclo comercial e meta</span>
                <span className="text-brand-primary">{showCycle ? "Fechar" : "Ajustar"}</span>
              </button>
              {showCycle && (
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  <div>
                    <label htmlFor="cycle-start">Início</label>
                    <input id="cycle-start" type="date" value={form.cycleStart} onChange={(e) => update({ cycleStart: e.target.value })} className="h-11 w-full border px-3" />
                  </div>
                  <div>
                    <label htmlFor="cycle-end">Fim</label>
                    <input id="cycle-end" type="date" value={form.cycleEnd} onChange={(e) => update({ cycleEnd: e.target.value })} className="h-11 w-full border px-3" />
                  </div>
                  <div>
                    <label htmlFor="cycle-goal">Meta (R$)</label>
                    <input id="cycle-goal" type="number" min={0} step={1000} value={form.cycleGoal} onChange={(e) => update({ cycleGoal: Number(e.target.value) || 0 })} className="h-11 w-full border px-3" />
                  </div>
                  <p className="text-[12px] text-brand-taupe sm:col-span-3">O ciclo e a meta ficam salvos e são usados nos próximos dias. Os números ao lado atualizam quando o rascunho é salvo.</p>
                </div>
              )}
            </section>
          </div>

          <aside className="lg:border-l lg:border-brand-champagne/70 lg:pl-10">
            <p className="mb-5 text-[13px] text-brand-taupe">Registrado automaticamente pelo sistema</p>
            <SystemColumn summary={summary} />
          </aside>
        </div>
      )}

      {form && (
        <div className="sticky bottom-16 z-20 mt-10 flex flex-col gap-3 border-t border-brand-champagne/70 bg-brand-background/95 py-4 backdrop-blur sm:flex-row sm:items-center sm:justify-between lg:bottom-0">
          {error ? <p role="alert" className="text-[13px] text-brand-ruby">{error}</p> : <span className="hidden sm:block" />}
          <div className="flex gap-2">
            <button type="button" onClick={copyText} className="btn-secondary flex-1 sm:flex-none" title="Copiar no formato da mensagem antiga">
              <ClipboardCopy size={15} /> {copied ? "Copiado" : "Copiar texto"}
            </button>
            <button type="button" disabled={saving !== "idle"} onClick={() => save(true)} className="btn-primary flex-1 sm:flex-none disabled:opacity-70">
              {saving === "submitting" ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
              {submittedAt ? "Reenviar fechamento" : "Enviar fechamento"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Visão da Dra. Mariana                                                */
/* ------------------------------------------------------------------ */

type TeamEntry = { seller: { id: string; name: string }; submittedAt: string | null; updatedAt: string | null; report: Report; summary: Summary; text: string };

function TeamDailyReports() {
  const [day, setDay] = useState(todayISO());
  const [team, setTeam] = useState<TeamEntry[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setTeam(null);
    fetch(`/api/commercial/daily?date=${day}`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : { team: [] }))
      .then((json) => alive && setTeam(json.team || []));
    return () => {
      alive = false;
    };
  }, [day]);

  const sent = team?.filter((t) => t.submittedAt).length ?? 0;

  return (
    <div>
      <div className="flex flex-col gap-3 border-b border-brand-champagne/70 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <DayNav day={day} onChange={setDay} />
        {team && <p className="text-[13px] text-brand-text">{sent} de {team.length} fechamentos enviados</p>}
      </div>

      {!team ? (
        <p className="py-16 text-center text-[13px] text-brand-taupe">Carregando…</p>
      ) : team.length === 0 ? (
        <p className="py-16 text-center text-[13px] text-brand-taupe">Nenhuma conta comercial ativa. Crie as contas em Equipe.</p>
      ) : (
        <ul className="mt-6 space-y-4">
          {team.map((entry) => {
            const isOpen = open === entry.seller.id;
            const pending = (entry.report.pendingJson || []).filter((p) => !p.done).length;
            const status = entry.submittedAt
              ? { label: `Enviado às ${fmtTime(entry.submittedAt)}`, cls: "text-brand-success" }
              : entry.report.id
                ? { label: "Rascunho, ainda não enviado", cls: "text-brand-warning" }
                : { label: "Não começou", cls: "text-brand-taupe" };
            return (
              <li key={entry.seller.id} className="card overflow-hidden">
                <button type="button" onClick={() => setOpen(isOpen ? null : entry.seller.id)} className="flex w-full flex-col gap-4 p-5 text-left sm:flex-row sm:items-center sm:justify-between" aria-expanded={isOpen}>
                  <div>
                    <p className="text-[16px] font-semibold text-brand-strong">{entry.seller.name}</p>
                    <p className={`text-[12px] ${status.cls}`}>{status.label}</p>
                  </div>
                  <dl className="grid grid-cols-3 gap-4 text-center sm:grid-cols-5 sm:gap-6">
                    {[
                      ["Contatos", entry.report.newContacts || 0],
                      ["Ligações", (entry.report.answeredCalls || 0) + entry.summary.answeredCallsToday],
                      ["Agendou", entry.summary.appointments.length],
                      ["Vendeu", brl(entry.summary.salesTodayTotal)],
                      ["Pendências", pending],
                    ].map(([label, value]) => (
                      <div key={String(label)}>
                        <dt className="text-[11px] text-brand-taupe">{label}</dt>
                        <dd className="text-[16px] font-semibold tabular-nums text-brand-strong">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </button>

                {isOpen && (
                  <div className="grid gap-8 border-t border-brand-champagne/70 p-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
                    <div className="space-y-5 text-[14px]">
                      <div className="flex flex-wrap gap-2 text-[12px]">
                        <span className={`rounded-full border px-3 py-1 ${entry.report.videoPosted ?"border-brand-primary/40 text-brand-primary":"border-brand-champagne text-brand-taupe"}`}>Vídeo no status {entry.report.videoPosted ? "✓" : "—"}</span>
                        <span className={`rounded-full border px-3 py-1 ${entry.report.broadcastDone ?"border-brand-primary/40 text-brand-primary":"border-brand-champagne text-brand-taupe"}`}>Disparo do plano anual {entry.report.broadcastDone ? "✓" : "—"}</span>
                      </div>
                      {entry.report.recoveryCalls && <div><p className="text-[12px] text-brand-taupe">Repescagem</p><p className="whitespace-pre-line text-brand-strong">{entry.report.recoveryCalls}</p></div>}
                      {entry.report.broadcastNotes && <div><p className="text-[12px] text-brand-taupe">Responderam ao disparo</p><p className="whitespace-pre-line text-brand-strong">{entry.report.broadcastNotes}</p></div>}
                      <div><p className="mb-1 text-[12px] text-brand-taupe">Pendências e retornos</p><PendingList items={entry.report.pendingJson || []} readOnly /></div>
                      {entry.report.notes && <div><p className="text-[12px] text-brand-taupe">Observações</p><p className="whitespace-pre-line text-brand-strong">{entry.report.notes}</p></div>}
                      <button
                        type="button"
                        onClick={async () => {
                          await navigator.clipboard?.writeText(entry.text).catch(() => null);
                          setCopied(entry.seller.id);
                          window.setTimeout(() => setCopied(null), 1800);
                        }}
                        className="btn-secondary"
                      >
                        <ClipboardCopy size={15} /> {copied === entry.seller.id ? "Copiado" : "Copiar texto"}
                      </button>
                    </div>
                    <SystemColumn summary={entry.summary} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default function DailyReportPanel({ isAdmin }: { isAdmin: boolean }) {
  return isAdmin ? <TeamDailyReports /> : <MyDailyReport />;
}
