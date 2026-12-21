"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import PatientForm from "../../../../components/patients/PatientForm";
import { getWhatsappLink } from "@/lib/whatsapp";

type Patient = {
  id: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  birthDate?: string | null;
  notes?: string | null;
  isActive?: boolean;
};

type PageProps = {
  params: Promise<{ id: string }>;
};

export default function EditPatientPage({ params }: PageProps) {
  const router = useRouter();

  const [patientId, setPatientId] = useState("");
  const [patient, setPatient] = useState<Patient | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [changingStatus, setChangingStatus] = useState(false);

  useEffect(() => {
    async function resolveParams() {
      const p = await params;
      setPatientId(p.id);
    }
    resolveParams();
  }, [params]);

  useEffect(() => {
    async function loadPatient() {
      if (!patientId) return;
      setLoading(true);
      setError("");
      try {
        const response = await fetch(`/api/patients/${patientId}`, { cache: "no-store" });
        const data = await response.json();
        if (!response.ok) throw new Error(data?.error || "Erro ao carregar paciente");
        setPatient(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Erro inesperado");
      } finally {
        setLoading(false);
      }
    }
    loadPatient();
  }, [patientId]);

  async function handleToggleActive() {
    if (!patient) return;
    const isCurrentlyActive = patient.isActive !== false;
    const confirmed = window.confirm(
      isCurrentlyActive
        ? `Tem certeza que deseja inativar o paciente "${patient.name}"?`
        : `Tem certeza que deseja reativar o paciente "${patient.name}"?`
    );

    if (!confirmed) return;
    setChangingStatus(true);
    try {
      const response = await fetch(
        `/api/patients/${patient.id}/${isCurrentlyActive ? "deactivate" : "activate"}`,
        { method: "PATCH" }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data?.error || "Erro ao atualizar status");
      setPatient(data);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro inesperado");
    } finally {
      setChangingStatus(false);
    }
  }

  const whatsappLink = useMemo(() => {
    if (!patient?.phone) return null;
    const message = `Olá${patient.name ? `, ${patient.name}` : ""}! Tudo bem? 😊\n\nAqui é da clínica Dra. Mariana Thomaz Carmona.`;
    return getWhatsappLink(patient.phone, message);
  }, [patient]);

  return (
    <div className="min-h-screen bg-brand-surface px-4 py-4 md:px-8 xl:px-12 xl:py-8">
      <header className="flex flex-col gap-3 xl:flex-row xl:items-start xl:justify-between">
        <div>
          <p className="micro-label text-brand-primary mb-1">
            Mariana Thomaz Carmona
          </p>
          <h1 className="text-[32px] leading-none text-brand-strong xl:text-[38px] font-serif font-semibold">
            Editar paciente
          </h1>
        </div>
      </header>

      {/* BOTÃO VOLTAR CORRIGIDO PARA QUEBRAR O LOOP */}
      <div className="mt-6 flex items-center gap-3">
        <button
          onClick={() => router.push('/patients')}
          className="btn-primary h-9"
        >
          ← Voltar para a Base
        </button>
      </div>

      <div className="mt-6 flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
        <p className="text-[12px] text-brand-primary">Atualize os dados cadastrais e observações do paciente.</p>
        <div className="flex flex-wrap gap-2">
          {whatsappLink && (
            <a href={whatsappLink} target="_blank" rel="noreferrer" className="btn-primary h-9">
              WhatsApp
            </a>
          )}
          {patient && (
            <button onClick={handleToggleActive} disabled={changingStatus} className="btn-primary h-9 disabled:opacity-60">
              {changingStatus ? "Salvando..." : patient.isActive === false ? "Reativar paciente" : "Inativar paciente"}
            </button>
          )}
        </div>
      </div>

      {patient && (
        <div className="mt-6 border border-brand-primary bg-brand-surface p-5 rounded-xl shadow-md grid gap-3 text-[12px] md:grid-cols-3 font-sans">
          <div>
            <div className="micro-label text-brand-primary">Nome</div>
            <div className="mt-1 font-semibold text-brand-strong">{patient.name}</div>
          </div>
          <div>
            <div className="micro-label text-brand-primary">E-mail</div>
            <div className="mt-1 text-brand-strong">{patient.email || "—"}</div>
          </div>
          <div>
            <div className="micro-label text-brand-primary">Telefone</div>
            <div className="mt-1 text-brand-strong">{patient.phone || "—"}</div>
          </div>
        </div>
      )}

      {loading ? (
        <div className="mt-6 text-[12px] text-brand-primary">Carregando paciente...</div>
      ) : error ? (
        <div className="mt-6 border border-brand-ruby/60 bg-brand-ruby/5 px-4 py-3 text-[12px] text-brand-ruby rounded-xl">{error}</div>
      ) : patient && (
        <div className="mt-6">
          <PatientForm
            mode="edit"
            patient={{
              ...patient,
              email: patient.email ?? "",
              phone: patient.phone ?? "",
              birthDate: patient.birthDate ?? "",
              notes: patient.notes ?? "",
              isActive: patient.isActive ?? true,
            }}
          />
        </div>
      )}
    </div>
  );
}