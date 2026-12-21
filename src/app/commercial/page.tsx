"use client";

import { Suspense, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import PageHeader, { Tabs } from "@/components/layout/PageHeader";
import DailyReportPanel from "@/components/commercial/DailyReportPanel";
import RankingBoard from "@/components/commercial/RankingBoard";
import CommissionPanel from "@/components/commercial/CommissionPanel";
import RemindersPanel from "@/components/commercial/RemindersPanel";
import IdleBalancesPanel from "@/components/commercial/IdleBalancesPanel";
import OpportunitiesPanel from "@/components/commercial/OpportunitiesPanel";
import { brl } from "@/components/commercial/shared";

const TABS = [
  { id: "dia", label: "Fechamento do dia" },
  { id: "lembretes", label: "Lembretes de consulta" },
  { id: "saldo", label: "Saldo parado" },
  { id: "oportunidades", label: "Oportunidades" },
  { id: "metas", label: "Metas e comissão" },
] as const;
type TabId = (typeof TABS)[number]["id"];

function currentMonth() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit" }).format(new Date()).slice(0, 7);
}

type Cycle = { start: string; end: string; goal: number; defined: boolean };

/** Meta da clínica (a mesma do Executivo): a Dra. define, as comerciais só veem. */
function CycleSettings({ isAdmin }: { isAdmin: boolean }) {
  const [cycle, setCycle] = useState<Cycle | null>(null);
  const [form, setForm] = useState({ start: "", end: "", goal: "" });
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    fetch("/api/commercial/cycle", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: Cycle | null) => {
        if (!data) return;
        setCycle(data);
        setForm({ start: data.start, end: data.end, goal: String(data.goal) });
      })
      .catch(() => null);
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch("/api/commercial/cycle", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ start: form.start, end: form.end, goal: Number(form.goal) }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || "Não foi possível salvar.");
      setCycle(json);
      setNotice({ ok: true, text: "Meta salva. Já vale no Comercial, no Executivo e no Financeiro." });
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : "Não foi possível salvar." });
    } finally {
      setSaving(false);
    }
  }

  if (!cycle) return null;
  const fmt = (d: string) => new Date(`${d}T12:00:00-03:00`).toLocaleDateString("pt-BR");

  return (
    <section className="card mb-6 p-5 sm:p-6">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
        <h2 className="text-[24px]">Meta da clínica</h2>
        <p className="text-[13px] text-brand-taupe">
          {fmt(cycle.start)} a {fmt(cycle.end)}, {brl(cycle.goal)}
          {!cycle.defined && " (sugerida, confirme para valer)"}
        </p>
      </div>
      {isAdmin ? (
        <form onSubmit={save} className="mt-5 grid gap-4 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end">
          <div>
            <label htmlFor="cycle-start">Início</label>
            <input id="cycle-start" type="date" required value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} className="h-11 w-full border px-3" />
          </div>
          <div>
            <label htmlFor="cycle-end">Fim</label>
            <input id="cycle-end" type="date" required value={form.end} onChange={(e) => setForm({ ...form, end: e.target.value })} className="h-11 w-full border px-3" />
          </div>
          <div>
            <label htmlFor="cycle-goal">Meta (R$)</label>
            <input id="cycle-goal" type="number" required min={1} step="any" value={form.goal} onChange={(e) => setForm({ ...form, goal: e.target.value })} className="h-11 w-full border px-3" />
          </div>
          <button type="submit" disabled={saving} className="btn-primary h-11 disabled:opacity-60">
            {saving ? "Salvando…" : cycle.defined ? "Salvar meta" : "Confirmar meta"}
          </button>
          {notice && <p role="status" className={`text-[13px] sm:col-span-4 ${notice.ok ? "text-brand-success" : "text-brand-ruby"}`}>{notice.text}</p>}
        </form>
      ) : (
        <p className="mt-2 text-[13px] text-brand-taupe">Definida pela Dra. Mariana. É a mesma meta do fechamento do dia.</p>
      )}
    </section>
  );
}

function CommercialContent() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const user = useCurrentUser();

  const requested = params.get("tab") || params.get("abrir");
  const tab: TabId = TABS.some((t) => t.id === requested) ? (requested as TabId) : "dia";
  const month = /^\d{4}-\d{2}$/.test(params.get("mes") || "") ? (params.get("mes") as string) : currentMonth();
  const usesMonth = tab === "dia" || tab === "oportunidades" || tab === "metas";

  function go(next: { tab?: string; mes?: string }) {
    const q = new URLSearchParams(params.toString());
    q.delete("abrir");
    if (next.tab) q.set("tab", next.tab);
    if (next.mes) q.set("mes", next.mes);
    router.replace(`${pathname}?${q.toString()}`, { scroll: false });
  }

  if (user.loading) return null;

  return (
    <div className="text-brand-text">
      <PageHeader
        title="Comercial"
        actions={
          usesMonth ? (
            <input type="month" value={month} onChange={(e) => e.target.value && go({ mes: e.target.value })} className="h-11 border px-3 text-[14px]" aria-label="Mês" />
          ) : null
        }
      >
        <Tabs tabs={TABS} active={tab} onChange={(id) => go({ tab: id })} />
      </PageHeader>

      {tab === "dia" ? (
        <div className="space-y-10">
          <RankingBoard month={month} currentUserId={user.id} currentUserName={user.name} />
          <DailyReportPanel isAdmin={user.isAdmin} />
        </div>
      ) : tab === "lembretes" ? (
        <RemindersPanel />
      ) : tab === "saldo" ? (
        <IdleBalancesPanel />
      ) : tab === "oportunidades" ? (
        <OpportunitiesPanel month={month} isAdmin={user.isAdmin} />
      ) : (
        <>
          <CycleSettings isAdmin={user.isAdmin} />
          <CommissionPanel month={month} />
        </>
      )}
    </div>
  );
}

export default function CommercialPage() {
  return (
    <Suspense fallback={null}>
      <CommercialContent />
    </Suspense>
  );
}
