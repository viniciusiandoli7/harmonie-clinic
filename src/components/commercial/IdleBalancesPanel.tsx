"use client";

import { useEffect, useState } from "react";
import { MessageCircle } from "lucide-react";
import { getWhatsappLink } from "@/lib/whatsapp";
import { amountWithUnit, formatAmount } from "@/lib/treatmentUnits";
import { Empty, Panel, buttonGhost, fmtDate, inputClass } from "./shared";

type Idle = {
  planId: string;
  treatmentName: string;
  unit: string;
  total: number;
  used: number;
  remaining: number;
  lastUse: string;
  idleDays: number;
  patient: { id: string; name: string; phone?: string | null };
};

export default function IdleBalancesPanel() {
  const [days, setDays] = useState(60);
  const [items, setItems] = useState<Idle[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    fetch(`/api/commercial/idle-balances?days=${days}`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : []))
      .then((list) => alive && setItems(Array.isArray(list) ? list : []))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [days]);

  function invite(item: Idle) {
    const first = item.patient.name.trim().split(/\s+/)[0];
    const message = `Olá ${first}, tudo bem? 😊 Aqui é da clínica Dra. Mariana Thomaz Carmona. Vi que você ainda tem ${amountWithUnit(item.remaining, item.unit)} de ${item.treatmentName} para utilizar. Vamos agendar o seu próximo horário?`;
    const link = getWhatsappLink(item.patient.phone, message);
    if (!link) return alert("Paciente sem telefone cadastrado.");
    window.open(link, "_blank", "noopener,noreferrer");
  }

  return (
    <Panel
      title="Saldo parado"
      subtitle="Pacientes com tratamento pago e saldo sobrando, sem uso há um tempo. Ótimo para reagendar."
      action={
        <div className="w-56 shrink-0"><select value={days} onChange={(e) => setDays(Number(e.target.value))} className={inputClass}>
          <option value={30}>Parado há 30+ dias</option>
          <option value={60}>Parado há 60+ dias</option>
          <option value={90}>Parado há 90+ dias</option>
          <option value={180}>Parado há 180+ dias</option>
        </select></div>
      }
    >
      {loading ? (
        <Empty>Carregando...</Empty>
      ) : items.length === 0 ? (
        <Empty>Nenhum saldo parado nesse período. 🎉</Empty>
      ) : (
        <ul className="divide-y divide-brand-champagne/60">
          {items.map((item) => (
            <li key={item.planId} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <a href={`/patients/${item.patient.id}`} className="text-[13px] font-semibold text-brand-strong hover:underline">{item.patient.name}</a>
                <p className="text-[11px] text-brand-text/60">
                  {item.treatmentName}: restam <strong>{amountWithUnit(item.remaining, item.unit)}</strong> de {formatAmount(item.total)} • último uso {fmtDate(item.lastUse)} ({item.idleDays} dias)
                </p>
              </div>
              <button type="button" onClick={() => invite(item)} className={buttonGhost}>
                <MessageCircle size={13} /> Convidar para agendar
              </button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
