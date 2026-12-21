"use client";

import { useEffect, useState } from "react";
import { Trophy } from "lucide-react";
import { brl } from "./shared";

type Row = { sellerName: string; sellerId: string | null; soldValue: number; salesCount: number; answeredCalls: number; attendances: number; conversions: number };

/** Ranking do mês entre as comerciais: quem vendeu mais aparece primeiro. */
export default function RankingBoard({ month, currentUserId, currentUserName }: { month: string; currentUserId: string | null; currentUserName: string }) {
  const [rows, setRows] = useState<Row[] | null>(null);

  useEffect(() => {
    let alive = true;
    setRows(null);
    fetch(`/api/commercial/ranking?month=${month}`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : { ranking: [] }))
      .then((json) => alive && setRows(json.ranking || []))
      .catch(() => alive && setRows([]));
    return () => {
      alive = false;
    };
  }, [month]);

  if (!rows) return <div className="h-[132px] animate-pulse rounded-[10px] bg-brand-surface-muted/60" aria-hidden />;
  if (rows.length === 0) return null;

  const top = Math.max(1, rows[0].soldValue);

  return (
    <section aria-labelledby="ranking-title">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 id="ranking-title" className="text-[24px]">Ranking do mês</h2>
        <p className="text-[12px] text-brand-taupe">Pelo valor vendido</p>
      </div>
      <ol className={`grid gap-3 ${rows.length > 1 ? "sm:grid-cols-2" : ""} ${rows.length > 2 ? "xl:grid-cols-3" : ""}`}>
        {rows.map((row, index) => {
          const leader = index === 0 && row.soldValue > 0;
          const isMe = (currentUserId && row.sellerId === currentUserId) || row.sellerName === currentUserName;
          return (
            <li
              key={row.sellerName}
              className={`relative overflow-hidden rounded-[10px] border p-5 ${leader ?"border-brand-primary bg-brand-primary text-brand-background":"border-brand-champagne/80 bg-brand-surface"}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-[14px] font-semibold ${leader ?"bg-brand-background/15 text-brand-background":"bg-brand-surface-muted text-brand-primary"}`}>
                    {leader ? <Trophy size={16} /> : `${index + 1}º`}
                  </span>
                  <div className="min-w-0">
                    <p className={`truncate text-[16px] font-semibold ${leader ?"text-brand-background":"text-brand-strong"}`}>
                      {row.sellerName}
                      {isMe && <span className={`ml-2 text-[12px] font-normal ${leader ?"text-brand-champagne":"text-brand-taupe"}`}>você</span>}
                    </p>
                    <p className={`text-[12px] ${leader ?"text-brand-champagne":"text-brand-taupe"}`}>{leader ? "Na frente" : `${index + 1}º lugar`}</p>
                  </div>
                </div>
                <p className={`shrink-0 text-[20px] font-semibold tabular-nums ${leader ?"text-brand-background":"text-brand-strong"}`}>{brl(row.soldValue)}</p>
              </div>

              <div className={`mt-4 h-1.5 overflow-hidden rounded-full ${leader ?"bg-brand-background/20":"bg-brand-surface-muted"}`}>
                <div className={`h-full rounded-full transition-[width] duration-700 ${leader ?"bg-brand-champagne":"bg-brand-primary"}`} style={{ width: `${Math.max(2, (row.soldValue / top) * 100)}%` }} />
              </div>

              <dl className={`mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[12px] ${leader ?"text-brand-champagne":"text-brand-taupe"}`}>
                <div className="flex gap-1"><dt>Vendas</dt><dd className={`font-semibold tabular-nums ${leader ?"text-brand-background":"text-brand-strong"}`}>{row.salesCount}</dd></div>
                <div className="flex gap-1"><dt>Ligações</dt><dd className={`font-semibold tabular-nums ${leader ?"text-brand-background":"text-brand-strong"}`}>{row.answeredCalls}</dd></div>
                <div className="flex gap-1"><dt>Compareceram</dt><dd className={`font-semibold tabular-nums ${leader ?"text-brand-background":"text-brand-strong"}`}>{row.attendances}</dd></div>
              </dl>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
