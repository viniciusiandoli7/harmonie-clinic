"use client";
import { ChevronLeft } from "lucide-react";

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
      // Volta para a lista, onde a ficha aparece no filtro certo (ativas/inativas).
      router.push("/patients");
      router.refresh();
    } catch (err) {
      // alert em vez de setError: setError troca o formulário inteiro pela mensagem.
      alert(err instanceof Error ? err.message : "Erro inesperado");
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
    <div className="mx-auto max-w-5xl text-brand-text">
      <header className="mb-6 border-b border-brand-champagne/70 pb-6">
        <button onClick={() => router.push(patientId ? `/patients/${patientId}` : "/patients")} className="mb-4 inline-flex items-center gap-1 text-[13px] text-brand-taupe transition-colors hover:text-brand-primary">
          <ChevronLeft size={16} /> Voltar para a ficha
        </button>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <h1 className="page-title">Editar paciente</h1>
            {patient?.name && <p className="mt-2 truncate text-[14px] text-brand-text/85">{patient.name}</p>}
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            {whatsappLink && (
              <a href={whatsappLink} target="_blank" rel="noreferrer" className="btn-secondary h-11">
                WhatsApp
              </a>
            )}
            {patient && (
              <button onClick={handleToggleActive} disabled={changingStatus} className="btn-secondary h-11 disabled:opacity-60">
                {changingStatus ? "Salvando…" : patient.isActive === false ? "Reativar paciente" : "Inativar paciente"}
              </button>
            )}
          </div>
        </div>
      </header>

      {loading ? (
        <div className="py-10 text-center text-[14px] text-brand-taupe">Carregando…</div>
      ) : error ? (
        <div className="rounded-md border border-brand-ruby/30 px-4 py-3 text-[13px] text-brand-ruby">{error}</div>
      ) : patient && (
        <div>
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