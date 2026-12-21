"use client";

import { Suspense, useState } from "react";
import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import PageHeader from "@/components/layout/PageHeader";
import DailyReportPanel from "@/components/commercial/DailyReportPanel";
import RankingBoard from "@/components/commercial/RankingBoard";
import CommissionPanel from "@/components/commercial/CommissionPanel";
import RemindersPanel from "@/components/commercial/RemindersPanel";
import IdleBalancesPanel from "@/components/commercial/IdleBalancesPanel";
import OpportunitiesPanel from "@/components/commercial/OpportunitiesPanel";
import FeedbacksPanel from "@/components/commercial/FeedbacksPanel";
import { InlinePanelContext } from "@/components/commercial/shared";

function currentMonth() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit" }).format(new Date()).slice(0, 7);
}

/** Seção que abre e fecha na mesma página; o conteúdo só carrega quando aberto. */
function Fold({ id, title, hint, open, onToggle, children }: { id: string; title: string; hint: string; open: boolean; onToggle: (id: string) => void; children: ReactNode }) {
  return (
    <section className="border-b border-brand-champagne/70 last:border-b-0">
      <button type="button" onClick={() => onToggle(id)} aria-expanded={open} aria-controls={`fold-${id}`} className="flex w-full items-center justify-between gap-4 py-4 text-left">
        <span className="min-w-0">
          <span className="block text-[14px] font-semibold text-brand-strong">{title}</span>
          <span className="block text-[13px] text-brand-taupe">{hint}</span>
        </span>
        <ChevronDown size={18} className={`shrink-0 text-brand-taupe transition-transform ${open ?"rotate-180 text-brand-primary":""}`} />
      </button>
      {open && (
        <div id={`fold-${id}`} className="pb-6">
          <InlinePanelContext.Provider value>{children}</InlinePanelContext.Provider>
        </div>
      )}
    </section>
  );
}

function CommercialContent() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const user = useCurrentUser();
  const month = /^\d{4}-\d{2}$/.test(params.get("mes") || "") ? (params.get("mes") as string) : currentMonth();
  const [open, setOpen] = useState<string | null>(params.get("abrir"));

  function setMonth(value: string) {
    const q = new URLSearchParams(params.toString());
    q.set("mes", value);
    router.replace(`${pathname}?${q.toString()}`, { scroll: false });
  }
  const toggle = (id: string) => setOpen((cur) => (cur === id ? null : id));

  if (user.loading) return null;

  return (
    <div className="text-brand-text">
      <PageHeader
        title="Comercial"
        actions={<input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} className="h-11 border px-3 text-[14px]" aria-label="Mês do ranking" />}
      />

      <div className="space-y-10">
        <RankingBoard month={month} currentUserId={user.id} currentUserName={user.name} />

        <section aria-labelledby="day-title">
          <h2 id="day-title" className="mb-3 text-[24px]">{user.isAdmin ? "Fechamentos do dia" : "Meu fechamento do dia"}</h2>
          <DailyReportPanel isAdmin={user.isAdmin} />
        </section>

        <div className="rounded-[10px] border border-brand-champagne/80 bg-brand-surface px-5">
          <Fold id="lembretes" title="Lembretes de consulta" hint="Confirmações para enviar pelo WhatsApp" open={open === "lembretes"} onToggle={toggle}>
            <RemindersPanel />
          </Fold>
          <Fold id="saldo" title="Saldo parado" hint="Pacientes com tratamento pago e sem voltar" open={open === "saldo"} onToggle={toggle}>
            <IdleBalancesPanel />
          </Fold>
          <Fold id="oportunidades" title="Oportunidades" hint="Registrar contatos com interesse real" open={open === "oportunidades"} onToggle={toggle}>
            <OpportunitiesPanel month={month} isAdmin={user.isAdmin} />
          </Fold>
          <Fold id="feedbacks" title="Feedbacks" hint="Registrar feedbacks de pacientes" open={open === "feedbacks"} onToggle={toggle}>
            <FeedbacksPanel month={month} isAdmin={user.isAdmin} />
          </Fold>
          <Fold id="metas" title="Metas e comissão" hint={user.isAdmin ? "Comissão de cada comercial e fechamento do mês" : "Sua comissão e bônus do mês"} open={open === "metas"} onToggle={toggle}>
            <CommissionPanel month={month} />
          </Fold>
        </div>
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
