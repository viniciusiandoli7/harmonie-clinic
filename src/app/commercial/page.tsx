"use client";

import { Suspense, useMemo } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import CommissionPanel from "@/components/commercial/CommissionPanel";
import RemindersPanel from "@/components/commercial/RemindersPanel";
import IdleBalancesPanel from "@/components/commercial/IdleBalancesPanel";
import CallsPanel from "@/components/commercial/CallsPanel";
import OpportunitiesPanel from "@/components/commercial/OpportunitiesPanel";
import FeedbacksPanel from "@/components/commercial/FeedbacksPanel";

const TABS = [
  { id: "metas", label: "Metas e comissão" },
  { id: "lembretes", label: "Lembretes" },
  { id: "saldo", label: "Saldo parado" },
  { id: "ligacoes", label: "Ligações" },
  { id: "oportunidades", label: "Oportunidades" },
  { id: "feedbacks", label: "Feedbacks" },
] as const;

function currentMonth() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit" }).format(new Date()).slice(0, 7);
}

function CommercialContent() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const user = useCurrentUser();

  const tab = TABS.some((t) => t.id === params.get("tab")) ? (params.get("tab") as string) : "metas";
  const month = /^\d{4}-\d{2}$/.test(params.get("mes") || "") ? (params.get("mes") as string) : currentMonth();
  const usesMonth = ["metas", "ligacoes", "oportunidades", "feedbacks"].includes(tab);

  const monthLabel = useMemo(() => {
    const [y, m] = month.split("-").map(Number);
    const label = new Date(y, m - 1, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
    return label.charAt(0).toUpperCase() + label.slice(1);
  }, [month]);

  function go(next: { tab?: string; mes?: string }) {
    const q = new URLSearchParams(params.toString());
    if (next.tab) q.set("tab", next.tab);
    if (next.mes) q.set("mes", next.mes);
    router.replace(`${pathname}?${q.toString()}`, { scroll: false });
  }

  return (
    <div className="min-h-screen px-2 py-3 font-sans text-brand-text sm:px-4 lg:px-6">
      <header className="flex flex-col gap-4 border-b border-[rgba(90,31,43,.12)] pb-8 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-3">
            <span className="h-px w-8 bg-brand-primary" />
            <span className="micro-label mb-0 text-brand-primary/70">{user.isAdmin ? "Time comercial" : user.name || "Minha área"}</span>
          </div>
          <h1 className="page-title">Comercial</h1>
          <p className="mt-3 max-w-2xl text-[14px] leading-6 text-brand-text/64">
            Metas, comissão, lembretes de consulta, saldo parado, ligações, oportunidades e feedbacks.
          </p>
        </div>
        {usesMonth && (
          <div className="flex items-center gap-3">
            <span className="text-[12px] font-semibold text-brand-text/60">{monthLabel}</span>
            <input type="month" value={month} onChange={(e) => e.target.value && go({ mes: e.target.value })} className="h-11 rounded-full border px-4 text-[12px] font-semibold" />
          </div>
        )}
      </header>

      <nav className="mt-6 flex gap-6 overflow-x-auto border-b border-[rgba(90,31,43,.08)]">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => go({ tab: t.id })}
            className={`relative whitespace-nowrap pb-3 text-[10px] font-bold uppercase tracking-[0.18em] transition-colors ${tab === t.id ? "text-brand-primary" : "text-brand-text/50 hover:text-brand-strong"}`}
          >
            {t.label}
            {tab === t.id && <span className="absolute bottom-0 left-0 h-0.5 w-full bg-brand-primary" />}
          </button>
        ))}
      </nav>

      <div className="mt-8">
        {user.loading ? null : tab === "metas" ? (
          <CommissionPanel month={month} />
        ) : tab === "lembretes" ? (
          <RemindersPanel />
        ) : tab === "saldo" ? (
          <IdleBalancesPanel />
        ) : tab === "ligacoes" ? (
          <CallsPanel month={month} isAdmin={user.isAdmin} />
        ) : tab === "oportunidades" ? (
          <OpportunitiesPanel month={month} isAdmin={user.isAdmin} />
        ) : (
          <FeedbacksPanel month={month} isAdmin={user.isAdmin} />
        )}
      </div>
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
