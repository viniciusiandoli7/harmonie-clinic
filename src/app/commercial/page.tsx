"use client";

import { Suspense, useMemo } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import PageHeader, { Tabs } from "@/components/layout/PageHeader";
import DailyReportPanel from "@/components/commercial/DailyReportPanel";
import CommissionPanel from "@/components/commercial/CommissionPanel";
import RemindersPanel from "@/components/commercial/RemindersPanel";
import IdleBalancesPanel from "@/components/commercial/IdleBalancesPanel";
import CallsPanel from "@/components/commercial/CallsPanel";
import OpportunitiesPanel from "@/components/commercial/OpportunitiesPanel";
import FeedbacksPanel from "@/components/commercial/FeedbacksPanel";

const TABS = [
  { id: "dia", label: "Fechamento do dia" },
  { id: "metas", label: "Metas e comissão" },
  { id: "lembretes", label: "Lembretes" },
  { id: "saldo", label: "Saldo parado" },
  { id: "ligacoes", label: "Ligações" },
  { id: "oportunidades", label: "Oportunidades" },
  { id: "feedbacks", label: "Feedbacks" },
] as const;
type TabId = (typeof TABS)[number]["id"];

function currentMonth() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit" }).format(new Date()).slice(0, 7);
}

function CommercialContent() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const user = useCurrentUser();

  const tab: TabId = TABS.some((t) => t.id === params.get("tab")) ? (params.get("tab") as TabId) : "dia";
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
    <div className="text-brand-text">
      <PageHeader
        title="Comercial"
        description={user.isAdmin ? "Fechamentos do dia, metas, comissões e acompanhamento da equipe comercial." : "Seu fechamento do dia, metas, lembretes e oportunidades."}
        actions={
          usesMonth ? (
            <label className="mb-0 flex items-center gap-3 text-[13px] font-normal normal-case tracking-normal text-brand-text">
              <span className="hidden sm:inline">{monthLabel}</span>
              <input type="month" value={month} onChange={(e) => e.target.value && go({ mes: e.target.value })} className="h-10 border px-3 text-[13px]" aria-label="Mês" />
            </label>
          ) : null
        }
      >
        <Tabs tabs={TABS} active={tab} onChange={(id) => go({ tab: id })} />
      </PageHeader>

      {user.loading ? null : tab === "dia" ? (
        <DailyReportPanel isAdmin={user.isAdmin} />
      ) : tab === "metas" ? (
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
  );
}

export default function CommercialPage() {
  return (
    <Suspense fallback={null}>
      <CommercialContent />
    </Suspense>
  );
}
