"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";

export const brl = (value: number) =>
  (value || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export const fmtDate = (value: string | Date) =>
  new Date(value).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });

export const fmtTime = (value: string | Date) =>
  new Date(value).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });

export function Panel({ title, subtitle, action, children }: { title: string; subtitle?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-md border border-[rgba(90,31,43,.10)] bg-white/80 p-5 shadow-sm sm:p-6">
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-serif text-xl text-brand-strong">{title}</h2>
          {subtitle && <p className="mt-1 text-[13px] text-brand-text/60">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="py-10 text-center text-[13px] italic text-brand-text/50">{children}</p>;
}

export const inputClass =
  "h-11 w-full rounded-sm border border-[rgba(90,31,43,.16)] bg-white px-3 text-[13px] text-brand-strong outline-none focus:border-brand-primary";

export const buttonPrimary =
  "flex h-11 items-center justify-center gap-2 rounded-sm bg-brand-primary px-5 text-[10px] font-bold uppercase tracking-[0.16em] text-white transition-opacity hover:opacity-90 disabled:opacity-50";

export const buttonGhost =
  "flex h-9 items-center justify-center gap-1.5 rounded-sm border border-[rgba(90,31,43,.16)] px-3 text-[10px] font-bold uppercase tracking-[0.12em] text-brand-primary transition-colors hover:bg-[#F7F2EA] disabled:opacity-50";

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
