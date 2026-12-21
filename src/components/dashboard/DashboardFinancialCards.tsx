"use client";

import { useEffect, useState } from "react";

type DashboardSummaryResponse = {
  cards: {
    totalIncomeMonth: number;
    totalExpenseMonth: number;
    balanceMonth: number;
    totalPatients: number;
  };
};

function fmtCurrency(value: number) {
  return value.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

export default function DashboardFinancialCards() {
  const [data, setData] = useState<DashboardSummaryResponse | null>(null);

  useEffect(() => {
    async function load() {
      const res = await fetch("/api/dashboard/summary", { cache: "no-store" });
      const json = await res.json();
      if (res.ok) setData(json);
    }

    load();
  }, []);

  const cards = data?.cards ?? {
    totalIncomeMonth: 0,
    totalExpenseMonth: 0,
    balanceMonth: 0,
    totalPatients: 0,
  };

  return (
    <div className="mt-8 grid grid-cols-1 gap-6 xl:grid-cols-4">
      <div className="border border-brand-champagne/70 bg-brand-surface p-8 shadow-sm">
        <p className="text-[12px] font-semibold text-brand-taupe">
          Receitas do mês
        </p>
        <h2 className="mt-4 text-4xl font-normal text-brand-success">
          {fmtCurrency(cards.totalIncomeMonth)}
        </h2>
      </div>

      <div className="border border-brand-champagne/70 bg-brand-surface p-8 shadow-sm">
        <p className="text-[12px] font-semibold text-brand-taupe">
          Despesas do mês
        </p>
        <h2 className="mt-4 text-4xl font-normal text-brand-ruby">
          {fmtCurrency(cards.totalExpenseMonth)}
        </h2>
      </div>

      <div className="border border-brand-champagne/70 bg-brand-surface p-8 shadow-sm">
        <p className="text-[12px] font-semibold text-brand-taupe">
          Saldo do mês
        </p>
        <h2 className="mt-4 text-4xl font-normal text-brand-strong">
          {fmtCurrency(cards.balanceMonth)}
        </h2>
      </div>

      <div className="border border-brand-champagne/70 bg-brand-surface p-8 shadow-sm">
        <p className="text-[12px] font-semibold text-brand-taupe">
          Total de pacientes
        </p>
        <h2 className="mt-4 text-4xl font-normal text-brand-strong">
          {cards.totalPatients}
        </h2>
      </div>
    </div>
  );
}