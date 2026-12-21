"use client";

import { createContext, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";

export const brl = (value: number) =>
  (value || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export const fmtDate = (value: string | Date) =>
  new Date(value).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });

export const fmtTime = (value: string | Date) =>
  new Date(value).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });

/** Dentro de uma seção recolhível do Comercial, o painel perde a moldura e o título vira subtítulo. */
export const InlinePanelContext = createContext(false);

export function Panel({ title, subtitle, action, children }: { title: string; subtitle?: string; action?: ReactNode; children: ReactNode }) {
  const inline = useContext(InlinePanelContext);
  if (inline) {
    return (
      <section className="py-2">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h3 className="font-sans text-[14px] font-semibold text-brand-strong">{title}</h3>
            {subtitle && <p className="mt-1 max-w-2xl text-[13px] leading-6 text-brand-taupe">{subtitle}</p>}
          </div>
          {action}
        </div>
        {children}
      </section>
    );
  }
  return (
    <section className="card p-5 sm:p-6">
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-[24px] leading-tight">{title}</h2>
          {subtitle && <p className="mt-1 max-w-2xl text-[13px] leading-6 text-brand-text/80">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="py-10 text-center text-[13px] text-brand-taupe">{children}</p>;
}

export const inputClass =
  "h-11 w-full border px-3 text-[14px]";

export const buttonPrimary = "btn-primary h-11 disabled:opacity-60";

export const buttonGhost =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded border border-brand-champagne px-3 text-[12px] text-brand-primary transition-colors hover:border-brand-primary/40 hover:bg-brand-primary/[0.04] disabled:opacity-50";

type PatientOption = { id: string; name: string; phone?: string | null };

let patientsCache: Promise<PatientOption[]> | null = null;

/** Lista leve de pacientes (id, nome, telefone), carregada uma vez por página. */
export function usePatientOptions() {
  const [patients, setPatients] = useState<PatientOption[]>([]);
  useEffect(() => {
    if (!patientsCache) {
      patientsCache = fetch("/api/patients?compact=true")
        .then((res) => (res.ok ? res.json() : []))
        .catch(() => {
          patientsCache = null;
          return [];
        });
    }
    let alive = true;
    patientsCache.then((list) => alive && setPatients(Array.isArray(list) ? list : []));
    return () => {
      alive = false;
    };
  }, []);
  return patients;
}

export function PatientSelect({ value, onChange, placeholder = "Selecione a paciente..." }: { value: string; onChange: (id: string, patient?: PatientOption) => void; placeholder?: string }) {
  const patients = usePatientOptions();
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value, patients.find((p) => p.id === e.target.value))}
      className={inputClass}
    >
      <option value="">{placeholder}</option>
      {patients.map((p) => (
        <option key={p.id} value={p.id}>
          {p.name}
        </option>
      ))}
    </select>
  );
}
