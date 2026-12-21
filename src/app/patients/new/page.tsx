import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import PatientForm from "@/components/patients/PatientForm";

export default function NewPatientPage() {
  return (
    <div className="mx-auto max-w-5xl text-brand-text">
      <header className="mb-6 border-b border-brand-champagne/70 pb-6">
        <Link href="/patients" className="mb-4 inline-flex items-center gap-1 text-[13px] text-brand-taupe transition-colors hover:text-brand-primary">
          <ChevronLeft size={16} /> Pacientes
        </Link>
        <h1 className="page-title">Nova paciente</h1>
        <p className="mt-3 text-[14px] text-brand-text/85">Dados pessoais, endereço, origem e anamnese.</p>
      </header>
      <PatientForm mode="create" />
    </div>
  );
}
