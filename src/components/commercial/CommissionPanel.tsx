"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Lock, RotateCcw, Trophy } from "lucide-react";
import { Empty, Panel, brl, buttonGhost, buttonPrimary, inputClass } from "./shared";

type Bonus = { key: string; label: string; value: number; note?: string };
type Seller = {
  sellerName: string;
  sellerId?: string | null;
  eligible: number;
  rate: number;
  commission: number;
  answeredCalls: number;
  attendances: number;
  opportunities: number;
  conversions: number;
  conversionRate: number | null;
  paidConsultations: number;
  feedbacks: number;
  bonuses: Bonus[];
  bonusTotal: number;
  total: number;
  nextTier: { min: number; rate: number; missing: number } | null;
};
type Goal = { key: string; label: string; value: number; reached?: boolean };
type Closing = { id: string; sellerName: string; total: number; notes?: string | null; approvedBy?: string | null; approvedAt: string; detailsJson?: { adjustment?: number } | null };
type Data = {
  month: string;
  isAdmin: boolean;
  collective?: number;
  collectivePct?: number;
  goals: { individual: Goal[]; collective: Goal[] };
  sellers: Seller[];
  closings: Closing[];
};

const pct = (value: number) => `${Math.round(value * 100)}%`;

function GoalBar({ value, goals }: { value: number; goals: Goal[] }) {
  const max = goals[goals.length - 1]?.value || 1;
  return (
    <div>
      <div className="relative h-2.5 overflow-hidden rounded-full bg-[#F1EBE2]">
        <div className="h-full rounded-full bg-brand-primary transition-all" style={{ width: `${Math.min(100, (value / max) * 100)}%` }} />
      </div>
      <div className="mt-2 flex flex-wrap justify-between gap-2 text-[10px] font-semibold text-brand-text/80">
        {goals.map((g) => (
          <span key={g.key} className={value >= g.value ? "text-emerald-700" : ""}>
            {value >= g.value ? "✓ " : ""}
            {g.label}: {brl(g.value)}
          </span>
        ))}
      </div>
    </div>
  );
}

function SellerCard({ seller, goals, adjustment, onAdjust, isAdmin }: { seller: Seller; goals: Goal[]; adjustment?: { amount: string; notes: string }; onAdjust?: (v: { amount: string; notes: string }) => void; isAdmin: boolean }) {
  return (
    <div className="rounded-md border border-brand-champagne/70 bg-[#FDFBF8] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-brand-primary/70">Vendedora</p>
          <h3 className="font-serif text-2xl text-brand-strong">{seller.sellerName}</h3>
        </div>
        <div className="text-right">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-brand-text/80">Total estimado</p>
          <p className="font-serif text-3xl text-brand-primary">{brl(seller.total)}</p>
        </div>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-brand-text/80">Faturamento elegível</p>
          <p className="mt-1 text-lg font-semibold tabular-nums">{brl(seller.eligible)}</p>
        </div>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-brand-text/80">Comissão ({pct(seller.rate)})</p>
          <p className="mt-1 text-lg font-semibold tabular-nums">{brl(seller.commission)}</p>
        </div>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-brand-text/80">Bônus</p>
          <p className="mt-1 text-lg font-semibold tabular-nums">{brl(seller.bonusTotal)}</p>
        </div>
      </div>

      <div className="mt-5">
        <GoalBar value={seller.eligible} goals={goals} />
        {seller.nextTier && (
          <p className="mt-2 text-[12px] text-brand-text/65">
            Faltam <strong>{brl(seller.nextTier.missing)}</strong> para a faixa de {pct(seller.nextTier.rate)} (aplicada sobre o total do mês).
          </p>
        )}
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 text-[12px] sm:grid-cols-5">
        {[
          ["Ligações atendidas", seller.answeredCalls],
          ["Comparecimentos", seller.attendances],
          ["Oportunidades", `${seller.conversions}/${seller.opportunities}${seller.conversionRate !== null ? ` (${pct(seller.conversionRate)})` : ""}`],
          ["Consultas pagantes", seller.paidConsultations],
          ["Feedbacks válidos", seller.feedbacks],
        ].map(([label, value]) => (
          <div key={String(label)} className="rounded-sm bg-brand-surface p-3">
            <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-brand-taupe">{label}</p>
            <p className="mt-1 text-base font-semibold tabular-nums">{value}</p>
          </div>
        ))}
      </div>

      {seller.bonuses.length > 0 && (
        <ul className="mt-4 space-y-1.5">
          {seller.bonuses.map((b, i) => (
            <li key={`${b.key}-${i}`} className="flex items-center justify-between gap-3 rounded-sm bg-emerald-50/70 px-3 py-2 text-[12px] text-emerald-800">
              <span className="flex items-center gap-2">
                <Trophy size={13} /> {b.label}
                {b.note ? <em className="text-emerald-700/70">({b.note})</em> : null}
              </span>
              <strong className="tabular-nums">{brl(b.value)}</strong>
            </li>
          ))}
        </ul>
      )}

      {isAdmin && onAdjust && (
        <div className="mt-4 grid gap-3 border-t border-brand-champagne/70 pt-4 sm:grid-cols-[160px_1fr]">
          <div>
            <label>Ajuste (R$)</label>
            <input type="number" step="0.01" value={adjustment?.amount ?? ""} onChange={(e) => onAdjust({ amount: e.target.value, notes: adjustment?.notes ?? "" })} className={inputClass} placeholder="-150,00" />
          </div>
          <div>
            <label>Motivo do ajuste</label>
            <input value={adjustment?.notes ?? ""} onChange={(e) => onAdjust({ amount: adjustment?.amount ?? "", notes: e.target.value })} className={inputClass} placeholder="Ex.: estorno da venda de fulana (mês anterior)" />
          </div>
        </div>
      )}
    </div>
  );
}

export default function CommissionPanel({ month }: { month: string }) {
  const [data, setData] = useState<Data | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [adjustments, setAdjustments] = useState<Record<string, { amount: string; notes: string }>>({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/commercial/commissions?month=${month}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error);
      setData(json);
      const initial: Record<string, { amount: string; notes: string }> = {};
      for (const c of json.closings || []) {
        const adj = c.detailsJson?.adjustment;
        if (adj || c.notes) initial[c.sellerName] = { amount: adj ? String(adj) : "", notes: c.notes || "" };
      }
      setAdjustments(initial);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    load();
  }, [load]);

  async function closeMonth() {
    if (!data) return;
    if (!window.confirm(`Validar as comissões de ${month}? O valor fica registrado como aprovado (pode ser refeito depois).`)) return;
    setSaving(true);
    try {
      const payload: Record<string, { amount: number; notes: string }> = {};
      for (const [name, adj] of Object.entries(adjustments)) payload[name] = { amount: Number(adj.amount) || 0, notes: adj.notes };
      const res = await fetch("/api/commercial/commissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ month, adjustments: payload }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || "Não foi possível validar.");
      await load();
    } catch (error) {
      alert(error instanceof Error ? error.message : "Não foi possível validar.");
    } finally {
      setSaving(false);
    }
  }

  async function reopen() {
    if (!window.confirm(`Reabrir o fechamento de ${month}? O registro aprovado será removido.`)) return;
    await fetch(`/api/commercial/commissions?month=${month}`, { method: "DELETE" });
    await load();
  }

  if (loading) return <Empty>Calculando...</Empty>;
  if (!data) return <Empty>Não foi possível carregar as metas.</Empty>;

  const closed = data.closings.length > 0;

  return (
    <div className="space-y-6">
      <Panel
        title="Meta coletiva"
        subtitle="Soma do faturamento elegível de todas as vendedoras (sem duplicidade)."
      >
        {data.isAdmin ? (
          <GoalBar value={data.collective || 0} goals={data.goals.collective} />
        ) : (
          <div>
            <div className="relative h-2.5 overflow-hidden rounded-full bg-[#F1EBE2]">
              <div className="h-full rounded-full bg-brand-primary" style={{ width: `${data.collectivePct || 0}%` }} />
            </div>
            <div className="mt-2 flex flex-wrap justify-between gap-2 text-[10px] font-semibold text-brand-text/80">
              {data.goals.collective.map((g) => (
                <span key={g.key} className={g.reached ? "text-emerald-700" : ""}>
                  {g.reached ? "✓ " : ""}
                  {g.label}
                </span>
              ))}
            </div>
          </div>
        )}
        {data.isAdmin && <p className="mt-3 text-[13px] text-brand-text/70">Total do time: <strong>{brl(data.collective || 0)}</strong></p>}
      </Panel>

      {closed && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-emerald-200 bg-emerald-50 px-5 py-4 text-[13px] text-emerald-800">
          <span className="flex items-center gap-2">
            <Lock size={15} /> Mês validado por {data.closings[0].approvedBy || "administração"} em {new Date(data.closings[0].approvedAt).toLocaleDateString("pt-BR")}:{" "}
            {data.closings.map((c) => `${c.sellerName} ${brl(c.total)}`).join(" • ")}
          </span>
          {data.isAdmin && (
            <button type="button" onClick={reopen} className={buttonGhost}>
              <RotateCcw size={13} /> Reabrir
            </button>
          )}
        </div>
      )}

      {data.sellers.length === 0 ? (
        <Empty>Nenhuma conta COMERCIAL ativa com movimento neste mês. Crie as contas em Equipe.</Empty>
      ) : (
        <div className="grid gap-5 xl:grid-cols-2">
          {data.sellers.map((seller) => (
            <SellerCard
              key={seller.sellerName}
              seller={seller}
              goals={data.goals.individual}
              isAdmin={data.isAdmin}
              adjustment={adjustments[seller.sellerName]}
              onAdjust={(v) => setAdjustments((prev) => ({ ...prev, [seller.sellerName]: v }))}
            />
          ))}
        </div>
      )}

      {data.isAdmin && data.sellers.length > 0 && (
        <div className="flex flex-col items-end gap-2">
          <button type="button" disabled={saving} onClick={closeMonth} className={buttonPrimary}>
            <CheckCircle2 size={14} /> {closed ? "Validar novamente" : "Validar comissões do mês"}
          </button>
          <p className="max-w-xl text-right text-[11px] text-brand-text/80">
            Base: parcelas pagas no mês das vendas de cada vendedora (valor após desconto, antes de taxas). Estornos de meses anteriores entram como ajuste.
          </p>
        </div>
      )}
    </div>
  );
}
