"use client";

import { useEffect, useMemo, useState, Suspense } from "react";
import Link from "next/link";
import { Plus, Search } from "lucide-react";
import PatientCard from "@/components/patients/PatientCard";
import CreateSaleModal from "@/components/finance/CreateSaleModal";
import NotificationBell from "@/components/notifications/NotificationBell";
import PageHeader from "@/components/layout/PageHeader";

type Filter = "ativas" | "inativas" | "todas";

function PatientsContent() {
  const [patients, setPatients] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("ativas");
  const [selectedPatient, setSelectedPatient] = useState<any>(null);

  async function loadPatients() {
    try {
      setLoading(true);
      const res = await fetch("/api/patients?includeInactive=true");
      if (res.ok) {
        const data = await res.json();
        setPatients(Array.isArray(data) ? data : []);
      }
    } catch (error) {
      console.error("Erro ao carregar pacientes:", error);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPatients();
  }, []);

  const counts = useMemo(() => {
    const inactive = patients.filter((p) => p.isActive === false).length;
    return { ativas: patients.length - inactive, inativas: inactive, todas: patients.length };
  }, [patients]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    const digits = term.replace(/\D/g, "");
    return patients
      .filter((p) => (filter === "todas" ? true : filter === "ativas" ? p.isActive !== false : p.isActive === false))
      .filter((p) => {
        if (!term) return true;
        const text = [p.name, p.email, p.crmSource, p.crmStatus].filter(Boolean).join(" ").toLowerCase();
        const numbers = [p.phone, p.cpf].filter(Boolean).join(" ").replace(/\D/g, "");
        return text.includes(term) || (digits.length >= 3 && numbers.includes(digits));
      })
      .sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""), "pt-BR"));
  }, [patients, search, filter]);

  return (
    <div className="text-brand-text">
      <PageHeader
        title="Pacientes"
        description="Fichas, contatos e histórico de cada paciente. Clique em uma ficha para abrir evolução, contratos e vendas."
        actions={
          <>
            <NotificationBell />
            <Link href="/patients/new" className="btn-primary h-11">
              <Plus size={15} /> Cadastrar paciente
            </Link>
          </>
        }
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="search-shell flex h-11 w-full items-center gap-3 rounded border border-brand-champagne bg-brand-surface px-3 sm:max-w-sm">
            <Search size={16} className="shrink-0 text-brand-taupe" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Nome, telefone ou CPF"
              aria-label="Buscar paciente"
              className="h-full min-w-0 flex-1 border-0 bg-transparent px-0 text-[14px] focus:shadow-none"
            />
          </div>
          <div className="flex gap-1 text-[13px]" role="group" aria-label="Filtrar pacientes">
            {(["ativas", "inativas", "todas"] as Filter[]).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                aria-pressed={filter === f}
                className={`rounded px-3 py-1.5 transition-colors ${filter === f ? "bg-brand-primary text-brand-background" : "text-brand-text hover:bg-brand-primary/5"}`}
              >
                {f === "ativas" ? "Ativas" : f === "inativas" ? "Inativas" : "Todas"} <span className="opacity-70">{counts[f]}</span>
              </button>
            ))}
          </div>
        </div>
      </PageHeader>

      {loading ? (
        <p className="py-20 text-center text-[13px] text-brand-taupe">Carregando pacientes…</p>
      ) : filtered.length === 0 ? (
        <div className="py-20 text-center">
          <p className="font-serif text-[24px] text-brand-strong">{search ? "Nenhuma paciente encontrada" : "Nenhuma paciente aqui"}</p>
          <p className="mt-2 text-[13px] text-brand-taupe">{search ? "Confira a grafia ou busque pelo telefone." : "Cadastre a primeira paciente para começar."}</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((p) => (
            <PatientCard key={p.id} p={p} onOpenSale={(patient) => setSelectedPatient(patient)} />
          ))}
        </div>
      )}

      {selectedPatient && <CreateSaleModal open={!!selectedPatient} onClose={() => setSelectedPatient(null)} patient={selectedPatient} />}
    </div>
  );
}

export default function PatientsPage() {
  return (
    <Suspense fallback={<p className="py-20 text-center text-[13px] text-brand-taupe">Carregando pacientes…</p>}>
      <PatientsContent />
    </Suspense>
  );
}
