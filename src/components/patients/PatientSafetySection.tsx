"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Info, ShieldAlert } from "lucide-react";

type Props = { patientId: string };

export default function PatientSafetySection({ patientId }: Props) {
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    if (!patientId) return;
    fetch(`/api/patients/${patientId}/safety-alerts`).then(res => res.ok ? res.json() : null).then(setData);
  }, [patientId]);

  const alerts = data?.alerts || [];

  return (
    <section className="bg-brand-surface border border-brand-champagne/70 p-5 sm:p-8 lg:p-10 rounded-sm shadow-sm animate-in fade-in duration-500">
      <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
        <div>
          <p className="micro-label text-brand-primary/70">Segurança clínica</p>
          <h3 className="font-serif text-2xl mt-2">Alertas da anamnese</h3>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-brand-text/64">Alertas gerados automaticamente a partir da ficha da paciente para reduzir risco de esquecer alguma informação importante.</p>
        </div>
        <div className="grid grid-cols-3 gap-3 text-center">
          <Counter label="Crítico" value={data?.counts?.critical || 0} />
          <Counter label="Atenção" value={data?.counts?.warning || 0} />
          <Counter label="Info" value={data?.counts?.info || 0} />
        </div>
      </div>

      <div className="mt-8 space-y-4">
        {alerts.length === 0 ? (
          <div className="rounded-[10px] border border-dashed border-brand-primary/20 bg-brand-background/60 p-5 sm:p-8 lg:p-10 text-center text-sm text-brand-text/60">Nenhum alerta clínico gerado pela anamnese atual.</div>
        ) : alerts.map((alert: any, index: number) => (
          <article key={`${alert.title}-${index}`} className={`rounded-[10px] border p-5 ${alert.level ==="CRITICAL"?"border-brand-ruby/25 bg-brand-ruby/8": alert.level ==="WARNING"?"border-brand-champagne/25 bg-brand-champagne/10":"border-brand-primary/12 bg-brand-background/60"}`}>
            <div className="flex gap-4">
              <div className="mt-1 text-brand-primary">{alert.level === "CRITICAL" ? <ShieldAlert size={20}/> : alert.level === "WARNING" ? <AlertTriangle size={20}/> : <Info size={20}/>}</div>
              <div>
                <p className="text-sm font-semibold text-brand-strong">{alert.title}</p>
                <p className="mt-1 text-[13px] leading-6 text-brand-text/72">{alert.message}</p>
                {alert.recommendation && <p className="mt-3 rounded-md bg-white/60 px-4 py-3 text-[12px] leading-6 text-brand-primary">{alert.recommendation}</p>}
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function Counter({ label, value }: any) {
  return <div className="rounded-md bg-brand-primary/8 px-4 py-3"><p className="micro-label text-brand-primary">{label}</p><p className="font-semibold tabular-nums text-[20px] text-brand-strong">{value}</p></div>;
}
