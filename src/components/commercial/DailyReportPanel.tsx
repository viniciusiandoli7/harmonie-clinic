"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Check, ChevronLeft, ChevronRight, ClipboardCopy, Loader2, Minus, Plus, Send, X } from "lucide-react";
import { InlinePanelContext, brl, fmtTime } from "./shared";
import FeedbacksPanel from "./FeedbacksPanel";

type Pending = { text: string; done: boolean; carried?: boolean };

type Summary = {
  appointments: { id: string; date: string; procedureName?: string | null; patientId: string | null; patientName: string }[];
  salesToday: { id: string; patientId: string | null; patientName: string; description: string; value: number }[];
  salesTodayTotal: number;
  answeredCallsToday: number;
  cycle: { start: string; end: string; goal: number; sold: number; salesCount: number; received: number; rate: number; commission: number; clinicSold: number; missing: number };
};

type Report = {
  id: string | null;
  sellerName: string;
  date: string;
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
  };
}

/* ------------------------------------------------------------------ */
/* Peças                                                                */
/* ------------------------------------------------------------------ */

function DayNav({ day, onChange }: { day: string; onChange: (d: string) => void }) {
  const isToday = day === todayISO();
  return (
    <div className="flex items-center gap-1">
      <button type="button" onClick={() => onChange(shiftDay(day, -1))} className="grid h-10 w-10 place-items-center rounded-full text-brand-taupe transition-colors hover:bg-brand-primary/5 hover:text-brand-primary" aria-label="Dia anterior">
        <ChevronLeft size={18} strokeWidth={1.6} />
      </button>
      <div className="min-w-[132px] text-center">
        <p className="font-serif text-[26px] leading-none text-brand-strong">{dayTitle(day)}</p>
        <p className="mt-1 text-[12px] text-brand-taupe">{new Date(`${day}T12:00:00-03:00`).toLocaleDateString("pt-BR")}</p>
      </div>
      <button type="button" disabled={isToday} onClick={() => onChange(shiftDay(day, 1))} className="grid h-10 w-10 place-items-center rounded-full text-brand-taupe transition-colors hover:bg-brand-primary/5 hover:text-brand-primary disabled:opacity-30" aria-label="Próximo dia">
        <ChevronRight size={18} strokeWidth={1.6} />
      </button>
      {!isToday && (
        <button type="button" onClick={() => onChange(todayISO())} className="ml-1 rounded-full border border-brand-champagne px-3 py-1 text-[12px] text-brand-primary hover:bg-brand-primary/5">
          Voltar para hoje
        </button>
      )}
    </div>
  );
}

function StatusPill({ tone, children }: { tone: "ok" | "draft" | "idle"; children: React.ReactNode }) {
  const cls = tone === "ok" ? "bg-brand-success/10 text-brand-success" : tone === "draft" ? "bg-brand-warning/10 text-brand-warning" : "bg-brand-surface-muted text-brand-taupe";
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-medium ${cls}`}>{children}</span>;
}

/** Bloco de número: o sistema preenche ou a comercial ajusta com − e +. */
function StatTile({ label, value, hint, onChange }: { label: string; value: number | string; hint?: string; onChange?: (v: number) => void }) {
  return (
    <div className="flex flex-col rounded-[10px] border border-brand-champagne/80 bg-brand-surface p-4 sm:p-5">
      <p className="text-[12px] font-medium text-brand-taupe">{label}</p>
      {onChange ? (
        <div className="mt-2 flex items-center justify-between gap-2">
          <button type="button" onClick={() => onChange(Math.max(0, Number(value) - 1))} className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-brand-champagne text-brand-taupe transition-colors hover:border-brand-primary/40 hover:text-brand-primary" aria-label={`Diminuir ${label}`}>
            <Minus size={15} />
          </button>
          <input
            type="number"
            min={0}
            inputMode="numeric"
            value={value}
            onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))}
            className="h-10 w-full min-w-0 border-0 bg-transparent p-0 text-center text-[28px] font-semibold tabular-nums text-brand-strong focus:shadow-none"
            aria-label={label}
          />
          <button type="button" onClick={() => onChange(Number(value) + 1)} className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-brand-champagne text-brand-taupe transition-colors hover:border-brand-primary/40 hover:text-brand-primary" aria-label={`Aumentar ${label}`}>
            <Plus size={15} />
          </button>
        </div>
      ) : (
        <p className="mt-2 truncate text-[28px] font-semibold leading-10 tabular-nums text-brand-strong">{value}</p>
      )}
      {hint && <p className="mt-1 text-[12px] text-brand-taupe">{hint}</p>}
    </div>
  );
}

function CheckRow({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`flex w-full items-center gap-4 rounded-[10px] border px-4 py-3.5 text-left transition-colors ${
        checked ? "border-brand-primary/40 bg-brand-primary/[0.04]" : "border-brand-champagne/80 bg-brand-surface hover:border-brand-primary/30"
      }`}
    >
      <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border transition-colors ${checked ? "border-brand-primary bg-brand-primary text-brand-background" : "border-brand-champagne text-transparent"}`}>
        <Check size={14} strokeWidth={2.4} />
      </span>
      <span className="min-w-0">
        <span className="block text-[14px] font-medium text-brand-strong">{label}</span>
        {hint && <span className="block text-[12px] text-brand-taupe">{hint}</span>}
      </span>
    </button>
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

  return (
    <div>
      {items.length === 0 && <p className="text-[13px] text-brand-taupe">{readOnly ? "Sem pendências." : "Nada pendente por enquanto."}</p>}
      <ul className="space-y-1">
        {items.map((item, index) => (
          <li key={`${item.text}-${index}`} className="group flex items-start gap-3 rounded-md px-1 py-1.5">
            <button
              type="button"
              disabled={readOnly}
              onClick={() => onChange?.(items.map((it, i) => (i === index ? { ...it, done: !it.done } : it)))}
              className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border transition-colors ${item.done ? "border-brand-primary bg-brand-primary text-brand-background" : "border-brand-taupe/60 text-transparent hover:border-brand-primary"}`}
              aria-label={item.done ? "Marcar como pendente" : "Marcar como feito"}
            >
              <Check size={12} strokeWidth={2.6} />
            </button>
            <span className={`flex-1 text-[14px] leading-6 ${item.done ? "text-brand-taupe line-through" : "text-brand-strong"}`}>
              {item.text}
              {item.carried && !item.done && <span className="ml-2 text-[12px] text-brand-taupe">do dia anterior</span>}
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
        <div className="mt-3 flex gap-2">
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
            aria-label="Nova pendência"
            className="h-11 min-w-0 flex-1 border px-3 text-[14px]"
          />
          <button type="button" onClick={add} className="btn-secondary h-11 px-4" aria-label="Adicionar pendência">
            <Plus size={15} />
          </button>
        </div>
      )}
    </div>
  );
}

/** Cartão vinho com a meta da clínica definida pela Dra. */
function CycleCard({ cycle, sellerName }: { cycle: Summary["cycle"]; sellerName?: string }) {
  const pct = cycle.goal > 0 ? Math.min(100, (cycle.clinicSold / cycle.goal) * 100) : 0;
  return (
    <section className="rounded-[10px] bg-brand-primary-dark p-5 text-brand-background sm:p-6" aria-label="Meta da clínica">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-serif text-[24px] text-brand-background">Meta da clínica</h3>
        <p className="text-[12px] text-brand-champagne">
          {shortDate(cycle.start)} a {shortDate(cycle.end)}, definida pela Dra.
        </p>
      </div>
      <p className="mt-4 text-[14px] text-brand-champagne">
        <span className="text-[30px] font-semibold tabular-nums text-brand-background">{brl(cycle.clinicSold)}</span> de {brl(cycle.goal)}
      </p>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-brand-background/15">
        <div className="h-full rounded-full bg-brand-champagne transition-[width] duration-700" style={{ width: `${pct}%` }} />
      </div>
      <dl className="mt-5 grid grid-cols-3 gap-4 text-[12px] text-brand-champagne">
        <div>
          <dt>Faltam</dt>
          <dd className="mt-1 text-[16px] font-semibold tabular-nums text-brand-background">{brl(cycle.missing)}</dd>
        </div>
        <div>
          <dt>{sellerName ? `Vendas de ${sellerName.split(" ")[0]}` : "Suas vendas"}</dt>
          <dd className="mt-1 text-[16px] font-semibold tabular-nums text-brand-background">{brl(cycle.sold)}</dd>
        </div>
        <div>
          <dt>Comissão estimada</dt>
          <dd className="mt-1 text-[16px] font-semibold tabular-nums text-brand-background">{brl(cycle.commission)}</dd>
        </div>
      </dl>
    </section>
  );
}

/** Lista do que o sistema registrou no dia (agendamentos e vendas). */
function DayRecords({ summary }: { summary: Summary }) {
  if (!summary.appointments.length && !summary.salesToday.length) return null;
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {summary.appointments.length > 0 && (
        <div className="rounded-[10px] border border-brand-champagne/80 bg-brand-surface p-4">
          <p className="text-[13px] font-semibold text-brand-strong">Agendamentos marcados</p>
          <ul className="mt-2 divide-y divide-brand-champagne/50">
            {summary.appointments.map((a) => (
              <li key={a.id} className="flex justify-between gap-3 py-2 text-[13px]">
                {a.patientId ? (
                  <Link href={`/patients/${a.patientId}`} className="truncate text-brand-strong hover:text-brand-primary">
                    {a.patientName}
                  </Link>
                ) : (
                  <span className="truncate">{a.patientName}</span>
                )}
                <span className="shrink-0 text-brand-taupe">{toDayInput(a.date) === todayISO() ? fmtTime(a.date) : `${shortDate(a.date)} ${fmtTime(a.date)}`}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {summary.salesToday.length > 0 && (
        <div className="rounded-[10px] border border-brand-champagne/80 bg-brand-surface p-4">
          <p className="text-[13px] font-semibold text-brand-strong">Vendas fechadas</p>
          <ul className="mt-2 divide-y divide-brand-champagne/50">
            {summary.salesToday.map((s) => (
              <li key={s.id} className="flex justify-between gap-3 py-2 text-[13px]">
                <span className="min-w-0 truncate text-brand-strong">
                  {s.patientName} <span className="text-brand-taupe">{s.description}</span>
                </span>
                <span className="shrink-0 font-semibold tabular-nums">{brl(s.value)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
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

  const status =
    saving === "saving"
      ? { tone: "draft" as const, label: "Salvando…" }
      : submittedAt
        ? { tone: "ok" as const, label: `Enviado às ${fmtTime(submittedAt)}${savedAt && new Date(savedAt).getTime() - new Date(submittedAt).getTime() > 5000 ? ", alterado depois" : ""}` }
        : savedAt
          ? { tone: "draft" as const, label: `Rascunho salvo às ${fmtTime(savedAt)}` }
          : { tone: "idle" as const, label: "Ainda não começou" };

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <DayNav day={day} onChange={setDay} />
        <div aria-live="polite">
          <StatusPill tone={status.tone}>{status.label}</StatusPill>
        </div>
      </div>

      {!form || !summary ? (
        <p className="py-16 text-center text-[14px] text-brand-taupe">{error || "Carregando…"}</p>
      ) : (
        <div className="mt-6 space-y-6">
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <StatTile label="Novos contatos" value={form.newContacts} onChange={(v) => update({ newContacts: v })} />
            <StatTile label="Ligações atendidas" value={form.answeredCalls} onChange={(v) => update({ answeredCalls: v })} />
            <StatTile label="Agendamentos" value={summary.appointments.length} hint="Marcados por você na Agenda" />
            <StatTile label="Vendido no dia" value={brl(summary.salesTodayTotal)} hint={`${summary.salesToday.length} ${summary.salesToday.length === 1 ? "venda" : "vendas"}`} />
          </div>

          <DayRecords summary={summary} />

          <CycleCard cycle={summary.cycle} />

          <div className="grid gap-6 xl:grid-cols-2">
            <section className="card space-y-4 p-5 sm:p-6">
              <h3 className="text-[24px]">Rotina do dia</h3>
              <CheckRow checked={form.videoPosted} onChange={(v) => update({ videoPosted: v })} label="Vídeo no status" hint="Postado hoje" />
              <CheckRow checked={form.broadcastDone} onChange={(v) => update({ broadcastDone: v })} label="Disparo do plano anual" hint="50 mensagens enviadas" />
              {form.broadcastDone && (
                <div>
                  <label htmlFor="broadcast">Quem respondeu ao disparo</label>
                  <textarea id="broadcast" rows={3} value={form.broadcastNotes} onChange={(e) => update({ broadcastNotes: e.target.value })} placeholder={"Michel, consulta\nRodolfo, consulta"} className="w-full border px-3 py-2.5 text-[14px] leading-6" />
                </div>
              )}
              <div>
                <label htmlFor="recovery">Repescagem</label>
                <textarea id="recovery" rows={3} value={form.recoveryCalls} onChange={(e) => update({ recoveryCalls: e.target.value })} placeholder="Com quem você falou e o que ficou combinado" className="w-full border px-3 py-2.5 text-[14px] leading-6" />
              </div>
            </section>

            <section className="card space-y-5 p-5 sm:p-6">
              <div>
                <h3 className="text-[24px]">Pendências e retornos</h3>
                <p className="mb-3 text-[12px] text-brand-taupe">As que ficarem abertas passam para o próximo dia.</p>
                <PendingList items={form.pending} onChange={(pending) => update({ pending })} />
              </div>
              <div>
                <label htmlFor="notes">Recados para a equipe</label>
                <textarea id="notes" rows={3} value={form.notes} onChange={(e) => update({ notes: e.target.value })} placeholder={"Fernanda falta R$ 1.000 para dia 10/01\nTentar fechar o botox do Felipe"} className="w-full border px-3 py-2.5 text-[14px] leading-6" />
              </div>
            </section>
          </div>

          <section className="card p-5 sm:p-6">
            <h3 className="text-[24px]">Feedbacks de pacientes</h3>
            <InlinePanelContext.Provider value>
              <FeedbacksPanel month={day.slice(0, 7)} isAdmin={false} />
            </InlinePanelContext.Provider>
          </section>
        </div>
      )}

      {form && (
        <div className="sticky bottom-16 z-20 mt-8 flex flex-col gap-3 border-t border-brand-champagne/70 bg-brand-background py-4 shadow-[0_-8px_16px_-12px_rgba(57,21,29,0.25)] sm:flex-row sm:items-center sm:justify-between lg:bottom-0">
          {error ? <p role="alert" className="text-[13px] text-brand-ruby">{error}</p> : <p className="hidden text-[12px] text-brand-taupe sm:block">O rascunho salva sozinho. Envie quando terminar o dia.</p>}
          <div className="flex gap-2">
            <button type="button" onClick={copyText} className="btn-secondary h-11 flex-1 sm:flex-none" title="Copiar no formato da mensagem antiga">
              <ClipboardCopy size={15} /> {copied ? "Copiado" : "Copiar texto"}
            </button>
            <button type="button" disabled={saving !== "idle"} onClick={() => save(true)} className="btn-primary h-11 flex-1 sm:flex-none disabled:opacity-70">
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
      .then((json) => alive && setTeam(json.team || []))
      .catch(() => alive && setTeam([]));
    return () => {
      alive = false;
    };
  }, [day]);

  const sent = team?.filter((t) => t.submittedAt).length ?? 0;
  const month = useMemo(() => day.slice(0, 7), [day]);

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <DayNav day={day} onChange={setDay} />
        {team && (
          <StatusPill tone={team.length && sent === team.length ? "ok" : "draft"}>
            {sent} de {team.length} fechamentos enviados
          </StatusPill>
        )}
      </div>

      {!team ? (
        <p className="py-16 text-center text-[14px] text-brand-taupe">Carregando…</p>
      ) : team.length === 0 ? (
        <p className="py-16 text-center text-[14px] text-brand-taupe">Nenhuma conta comercial ativa. Crie as contas em Equipe.</p>
      ) : (
        <ul className="mt-6 space-y-3">
          {team.map((entry) => {
            const isOpen = open === entry.seller.id;
            const pending = (entry.report.pendingJson || []).filter((p) => !p.done).length;
            const status = entry.submittedAt
              ? { label: `Enviado às ${fmtTime(entry.submittedAt)}`, tone: "ok" as const }
              : entry.report.id
                ? { label: "Rascunho", tone: "draft" as const }
                : { label: "Não começou", tone: "idle" as const };
            return (
              <li key={entry.seller.id} className="card overflow-hidden">
                <button type="button" onClick={() => setOpen(isOpen ? null : entry.seller.id)} className="flex w-full flex-col gap-4 p-5 text-left md:flex-row md:items-center md:justify-between" aria-expanded={isOpen}>
                  <div className="flex items-center gap-3">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-primary text-[15px] font-semibold text-brand-background">{entry.seller.name.charAt(0)}</span>
                    <div className="space-y-1">
                      <p className="text-[16px] font-semibold text-brand-strong">{entry.seller.name}</p>
                      <StatusPill tone={status.tone}>{status.label}</StatusPill>
                    </div>
                  </div>
                  <dl className="grid grid-cols-5 gap-3 text-center sm:gap-6">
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
                  <div className="space-y-5 border-t border-brand-champagne/70 p-5">
                    <div className="flex flex-wrap gap-2">
                      <StatusPill tone={entry.report.videoPosted ? "ok" : "idle"}>Vídeo no status {entry.report.videoPosted ? "feito" : "não feito"}</StatusPill>
                      <StatusPill tone={entry.report.broadcastDone ? "ok" : "idle"}>Disparo do plano anual {entry.report.broadcastDone ? "feito" : "não feito"}</StatusPill>
                    </div>
                    <div className="grid gap-5 text-[14px] md:grid-cols-2">
                      {entry.report.recoveryCalls && (
                        <div>
                          <p className="text-[12px] text-brand-taupe">Repescagem</p>
                          <p className="whitespace-pre-line text-brand-strong">{entry.report.recoveryCalls}</p>
                        </div>
                      )}
                      {entry.report.broadcastNotes && (
                        <div>
                          <p className="text-[12px] text-brand-taupe">Responderam ao disparo</p>
                          <p className="whitespace-pre-line text-brand-strong">{entry.report.broadcastNotes}</p>
                        </div>
                      )}
                      <div>
                        <p className="mb-1 text-[12px] text-brand-taupe">Pendências e retornos</p>
                        <PendingList items={entry.report.pendingJson || []} readOnly />
                      </div>
                      {entry.report.notes && (
                        <div>
                          <p className="text-[12px] text-brand-taupe">Recados</p>
                          <p className="whitespace-pre-line text-brand-strong">{entry.report.notes}</p>
                        </div>
                      )}
                    </div>
                    <DayRecords summary={entry.summary} />
                    <CycleCard cycle={entry.summary.cycle} sellerName={entry.seller.name} />
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard?.writeText(entry.text).catch(() => null);
                        setCopied(entry.seller.id);
                        window.setTimeout(() => setCopied(null), 1800);
                      }}
                      className="btn-secondary h-11"
                    >
                      <ClipboardCopy size={15} /> {copied === entry.seller.id ? "Copiado" : "Copiar texto"}
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <section className="card mt-8 p-5 sm:p-6">
        <h3 className="text-[24px]">Feedbacks de pacientes</h3>
        <InlinePanelContext.Provider value>
          <FeedbacksPanel month={month} isAdmin />
        </InlinePanelContext.Provider>
      </section>
    </div>
  );
}

export default function DailyReportPanel({ isAdmin }: { isAdmin: boolean }) {
  return isAdmin ? <TeamDailyReports /> : <MyDailyReport />;
}
