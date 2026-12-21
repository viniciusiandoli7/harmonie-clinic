"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Gift, MessageCircle, Plus, Search } from "lucide-react";
import NotificationBell from "@/components/notifications/NotificationBell";
import { useCurrentUser } from "@/hooks/useCurrentUser";

const fmtCurrency = (v: number) => (v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const fmtWeekday = (d: string) => {
  const label = new Date(d).toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" });
  return label.charAt(0).toUpperCase() + label.slice(1);
};
const STATUS_LABEL: Record<string, string> = {
  SCHEDULED: "Agendada",
  CONFIRMED: "Confirmada",
  COMPLETED: "Atendida",
  NO_SHOW: "Faltou",
  RETURN: "Retorno",
  FIT_IN: "Encaixe",
  RESCHEDULED: "Remarcada",
};
const fmtTime = (d: string) => new Date(d).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

function daysBetween(date: Date, reference = new Date()) {
  const diff = reference.getTime() - date.getTime();
  return Math.floor(diff / (1000 * 60 * 60 * 24));
}

export default function DashboardPage() {
  const currentUser = useCurrentUser();
  const [appointments, setAppointments] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [financeStats, setFinanceStats] = useState<any>(null);
  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [inactivityDays, setInactivityDays] = useState(90);
  const [loading, setLoading] = useState(true);

  async function loadDashboard(withFinance: boolean) {
    setLoading(true);
    try {
      const now = new Date();
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      const [aRes, pRes, fRes] = await Promise.all([
        fetch(`/api/appointments?dateFrom=${encodeURIComponent(startOfMonth.toISOString())}&limit=500`),
        fetch("/api/patients?includeInactive=true&withLastAppointment=true"),
        // Financeiro só para ADMIN (evita uma chamada que daria 403 para o comercial).
        withFinance ? fetch("/api/finance/stats") : Promise.resolve(null),
      ]);
      setAppointments(aRes.ok ? await aRes.json() : []);
      setPatients(pRes.ok ? await pRes.json() : []);
      setFinanceStats(fRes && fRes.ok ? await fRes.json() : null);
    } catch (err) {
      console.error("Erro ao carregar dashboard", err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (currentUser.loading) return;
    loadDashboard(currentUser.isAdmin);
  }, [currentUser.loading, currentUser.isAdmin]);

  const summary = useMemo(() => {
    const now = new Date();
    const sameMonth = (date: string) => {
      const parsed = new Date(date);
      return parsed.getMonth() === now.getMonth() && parsed.getFullYear() === now.getFullYear();
    };
    const income = Number(financeStats?.income || 0);
    const expense = Number(financeStats?.expense || 0);
    const newPatients = patients.filter((p) => sameMonth(p.createdAt)).length;
    const returningPatientIds = new Set(appointments.filter((a) => a.status !== "CANCELED" && sameMonth(a.date)).map((a) => a.patientId));

    return {
      income,
      expense,
      balance: Number(financeStats?.netProfit ?? income - expense),
      averageTicket: financeStats?.averageTicket ?? 0,
      activePatients: patients.filter((p) => p.isActive !== false).length,
      todayCount: appointments.filter((a) => new Date(a.date).toDateString() === now.toDateString() && a.status !== "CANCELED").length,
      newPatients,
      returningPatients: returningPatientIds.size,
    };
  }, [appointments, patients, financeStats]);

  const patientOrigins = useMemo<Record<string, number>>(() => {
    if (financeStats?.patientOrigins) return financeStats.patientOrigins;
    const now = new Date();
    const origins: Record<string, number> = {};
    for (const p of patients) {
      const created = new Date(p.createdAt);
      if (created.getMonth() !== now.getMonth() || created.getFullYear() !== now.getFullYear()) continue;
      const source = p.crmSource || "Sem origem";
      origins[source] = (origins[source] || 0) + 1;
    }
    return origins;
  }, [financeStats, patients]);

  const upcoming = useMemo(() => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    return appointments
      .filter((a) => a.status !== "CANCELED" && new Date(a.date) >= startOfToday)
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
      .slice(0, 12);
  }, [appointments]);

  const birthdaysOfMonth = useMemo(() => {
    const currentMonth = new Date().getMonth();
    return patients
      .filter((p) => p.birthDate && new Date(p.birthDate).getMonth() === currentMonth)
      .sort((a, b) => new Date(a.birthDate).getDate() - new Date(b.birthDate).getDate());
  }, [patients]);

  const reactivationPatients = useMemo(() => {
    return patients
      .map((patient) => {
        const lastDate = new Date(patient.lastAppointmentAt || patient.createdAt);
        return { ...patient, lastInteractionAt: lastDate, inactiveDays: daysBetween(lastDate) };
      })
      .filter((patient) => patient.isActive !== false && patient.inactiveDays >= inactivityDays)
      .sort((a, b) => b.inactiveDays - a.inactiveDays)
      .slice(0, 8);
  }, [patients, inactivityDays]);

  const filteredPatients = useMemo(() => {
    const term = search.trim().toLowerCase();
    const normalize = (value?: string | null) => (value || "").toLowerCase();

    if (!term) return patients.slice(0, 5);

    return patients
      .filter((p) => {
        const searchable = [p.name, p.phone, p.cpf, p.email, p.crmSource, p.crmStatus, p.referralName]
          .map(normalize)
          .join(" ");
        return searchable.includes(term);
      })
      .slice(0, 8);
  }, [patients, search]);

  const openFirstSearchResult = () => {
    if (!search.trim() || filteredPatients.length === 0) return;
    window.location.href = `/patients/${filteredPatients[0].id}`;
  };

  const whatsappReactivation = (patient: any) => {
    const firstName = patient.name?.split(" ")[0] || "";
    const phone = patient.phone?.replace(/\D/g, "") || "";
    const message = `Olá, ${firstName}! Aqui é a Dra. Mariana. Estava revendo seu histórico e pensei em te chamar para uma reavaliação com calma, para acompanharmos sua pele e planejarmos os próximos cuidados de forma natural e segura.`;
    return `https://wa.me/55${phone}?text=${encodeURIComponent(message)}`;
  };

  const now = Date.now();
  const greeting = (() => {
    const h = new Date().getHours();
    return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
  })();
  const todayLabel = (() => {
    const label = new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    return label.charAt(0).toUpperCase() + label.slice(1);
  })();
  const todayAppointments = appointments
    .filter((a) => a.status !== "CANCELED" && new Date(a.date).toDateString() === new Date().toDateString())
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  const nextDays = upcoming.filter((a) => new Date(a.date).toDateString() !== new Date().toDateString()).slice(0, 5);
  const maxOrigin = Math.max(1, ...Object.values(patientOrigins).map(Number));
  const recentPatients = [...patients]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 5);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <p className="text-[14px] text-brand-taupe">Carregando…</p>
      </div>
    );
  }

  const ledger: { label: string; value: string; tone?: "success" | "danger" }[] = [
    ...(currentUser.isAdmin
      ? [
          { label: "Faturamento do mês", value: fmtCurrency(summary.income) },
          { label: "Lucro líquido", value: fmtCurrency(summary.balance), tone: summary.balance >= 0 ? ("success" as const) : ("danger" as const) },
          { label: "Gastos do mês", value: fmtCurrency(summary.expense) },
          { label: "Valor médio por venda", value: fmtCurrency(summary.averageTicket) },
        ]
      : []),
    { label: "Pacientes novas no mês", value: String(summary.newPatients) },
    { label: "Retornaram no mês", value: String(summary.returningPatients) },
    // Para a Dra. fica em 6 números (3x2); a agenda de hoje logo abaixo já mostra as consultas.
    ...(currentUser.isAdmin ? [] : [{ label: "Consultas hoje", value: String(summary.todayCount) }]),
  ];

  return (
    <div className="text-brand-text">
      <header className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="page-title">
            {greeting}
            {currentUser.isAdmin ? ", Dra. Mariana" : currentUser.firstName ? `, ${currentUser.firstName}` : ""}
          </h1>
          <p className="mt-3 text-[14px] text-brand-text/80">{todayLabel}</p>
        </div>

        <div className="flex w-full items-center gap-3 md:w-auto">
          <div className="search-shell relative w-full md:w-[340px]">
            <div className="flex h-11 items-center gap-3 rounded border border-brand-champagne bg-brand-surface px-3.5 transition-colors focus-within:border-brand-primary">
              <Search size={16} strokeWidth={1.6} className="shrink-0 text-brand-taupe" />
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setSearchOpen(true);
                }}
                onFocus={() => setSearchOpen(true)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") openFirstSearchResult();
                  if (e.key === "Escape") {
                    setSearch("");
                    setSearchOpen(false);
                  }
                }}
                placeholder="Buscar paciente por nome ou telefone"
                aria-label="Buscar paciente"
                className="patient-search-input h-full min-w-0 flex-1 text-[13px]"
              />
              {search && (
                <button type="button" onClick={() => setSearch("")} className="text-[12px] text-brand-taupe hover:text-brand-primary">
                  Limpar
                </button>
              )}
            </div>

            {searchOpen && search.trim() && (
              <div className="absolute left-0 right-0 top-12 z-40 overflow-hidden rounded border border-brand-champagne bg-brand-surface shadow-[0_12px_32px_rgba(57,21,29,.10)]">
                <p className="border-b border-brand-champagne/60 px-4 py-2.5 text-[12px] text-brand-taupe">
                  {filteredPatients.length ? `${filteredPatients.length} resultado${filteredPatients.length > 1 ? "s" : ""} — Enter abre o primeiro` : "Nenhuma paciente com esse nome ou telefone."}
                </p>
                <div className="max-h-72 overflow-y-auto py-1">
                  {filteredPatients.map((p) => (
                    <Link key={p.id} href={`/patients/${p.id}`} onClick={() => setSearchOpen(false)} className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-brand-primary/[0.04]">
                      <span className="truncate text-[13px] font-medium text-brand-strong">{p.name}</span>
                      <span className="shrink-0 text-[12px] text-brand-taupe">{p.phone || "sem telefone"}</span>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
          <NotificationBell inactiveDays={inactivityDays} />
        </div>
      </header>

      {/* Régua do mês: um só bloco com divisórias finas, em vez de vários cards iguais. */}
      <section aria-label="Resumo do mês" className="mt-10 grid grid-cols-2 border-y border-brand-champagne sm:grid-cols-3 xl:grid-flow-col xl:auto-cols-fr xl:grid-cols-none">
        {ledger.map((item) => (
          <div key={item.label} className="border-brand-champagne/70 px-1 py-5 sm:px-5 xl:border-l xl:first:border-l-0 xl:first:pl-0">
            <p className="text-[12px] text-brand-taupe">{item.label}</p>
            <p className={`mt-1 font-semibold tabular-nums text-[24px] leading-tight tabular-nums ${item.tone ==="danger"?"text-brand-ruby": item.tone ==="success"?"text-brand-success":"text-brand-strong"}`}>
              {item.value}
            </p>
          </div>
        ))}
      </section>

      <div className="mt-10 grid grid-cols-1 gap-10 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="space-y-10">
          <section aria-labelledby="hoje">
            <div className="flex items-baseline justify-between gap-4">
              <h2 id="hoje" className="text-[28px]">Agenda de hoje</h2>
              <Link href="/appointments" className="text-[13px] text-brand-primary hover:underline">Abrir agenda</Link>
            </div>
            {todayAppointments.length === 0 ? (
              <div className="mt-4 rounded border border-dashed border-brand-champagne px-6 py-10 text-center">
                <p className="font-serif text-xl italic text-brand-text">Nenhuma consulta marcada para hoje.</p>
                <Link href="/appointments" className="btn-secondary mt-5">Agendar consulta</Link>
              </div>
            ) : (
              <ol className="mt-5">
                {todayAppointments.map((app, index) => {
                  const past = new Date(app.date).getTime() + (app.durationMinutes || 30) * 60000 < now;
                  return (
                    <li key={app.id} className="grid grid-cols-[64px_20px_minmax(0,1fr)] gap-3">
                      <p className={`pt-0.5 text-right font-semibold tabular-nums text-[18px] leading-none tabular-nums ${past ?"text-brand-taupe":"text-brand-primary"}`}>{fmtTime(app.date)}</p>
                      <div className="flex flex-col items-center">
                        <span className={`mt-1.5 h-2.5 w-2.5 rounded-full border ${past ?"border-brand-taupe bg-transparent":"border-brand-primary bg-brand-primary"}`} />
                        {index < todayAppointments.length - 1 && <span className="w-px flex-1 bg-brand-champagne" />}
                      </div>
                      <Link href={app.patient?.id ? `/patients/${app.patient.id}` : "/appointments"} className="group mb-5 block min-w-0 rounded px-3 py-2 -mt-1.5 transition-colors hover:bg-brand-primary/[0.04]">
                        <p className={`truncate text-[14px] font-medium ${past ?"text-brand-text":"text-brand-strong"} group-hover:text-brand-primary`}>{app.patient?.name || "Paciente"}</p>
                        <p className="mt-0.5 truncate text-[12px] text-brand-taupe">
                          {app.procedureName || "Consulta"} · Sala {app.room || "A"} · {STATUS_LABEL[app.status] || "Agendada"}
                        </p>
                      </Link>
                    </li>
                  );
                })}
              </ol>
            )}

            {nextDays.length > 0 && (
              <div className="mt-6">
                <h3 className="text-[20px]">Próximos dias</h3>
                <ul className="mt-3 divide-y divide-brand-champagne/60 border-y border-brand-champagne/60">
                  {nextDays.map((app) => (
                    <li key={app.id} className="flex items-center justify-between gap-4 py-3 text-[13px]">
                      <span className="min-w-0 truncate text-brand-strong">{app.patient?.name || "Paciente"} <span className="text-brand-taupe">· {app.procedureName || "Consulta"}</span></span>
                      <span className="shrink-0 tabular-nums text-brand-text">{fmtWeekday(app.date)} · {fmtTime(app.date)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          <section aria-labelledby="reativacao">
            <div className="flex flex-wrap items-baseline justify-between gap-4">
              <h2 id="reativacao" className="text-[28px]">Pacientes para reativar</h2>
              <label className="mb-0 flex items-center gap-2 text-[12px] font-normal normal-case tracking-normal text-brand-text">
                Sem retorno há
                <select value={inactivityDays} onChange={(e) => setInactivityDays(Number(e.target.value))} className="h-9 border px-2 text-[13px]">
                  {[60, 90, 120].map((days) => <option key={days} value={days}>{days} dias</option>)}
                </select>
              </label>
            </div>
            {reactivationPatients.length === 0 ? (
              <p className="mt-4 text-[13px] text-brand-taupe">Todas as pacientes voltaram dentro desse período.</p>
            ) : (
              <ul className="mt-4 divide-y divide-brand-champagne/60 border-y border-brand-champagne/60">
                {reactivationPatients.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-4 py-3">
                    <Link href={`/patients/${p.id}`} className="min-w-0 hover:text-brand-primary">
                      <p className="truncate text-[14px] font-medium text-brand-strong">{p.name}</p>
                      <p className="text-[12px] text-brand-taupe">{p.inactiveDays} dias desde a última visita</p>
                    </Link>
                    {p.phone ? (
                      <a href={whatsappReactivation(p)} target="_blank" rel="noopener noreferrer" className="btn-secondary shrink-0 px-3 py-2">
                        <MessageCircle size={14} strokeWidth={1.6} /> Chamar
                      </a>
                    ) : (
                      <span className="shrink-0 text-[12px] text-brand-taupe">sem telefone</span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="space-y-10">
          <section aria-labelledby="aniversarios" className="card p-6">
            <h2 id="aniversarios" className="flex items-center gap-2.5 text-[24px]">
              <Gift size={18} strokeWidth={1.5} className="text-brand-primary" /> Aniversários do mês
            </h2>
            {birthdaysOfMonth.length === 0 ? (
              <p className="mt-3 text-[13px] text-brand-taupe">Nenhuma paciente faz aniversário este mês.</p>
            ) : (
              <ul className="mt-4 space-y-1">
                {birthdaysOfMonth.map((p) => {
                  const birth = new Date(p.birthDate);
                  const isToday = birth.getUTCDate() === new Date().getDate() && birth.getUTCMonth() === new Date().getMonth();
                  return (
                    <li key={p.id} className={`flex items-center justify-between gap-3 rounded px-2 py-2 ${isToday ?"bg-brand-primary/[0.06]":""}`}>
                      <span className="w-12 shrink-0 font-semibold tabular-nums text-[20px] leading-none text-brand-primary tabular-nums">
                        {String(birth.getUTCDate()).padStart(2, "0")}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-[13px] text-brand-strong">
                        {p.name}
                        {isToday && <span className="serif-accent ml-2 text-brand-primary">hoje</span>}
                      </span>
                      {p.phone && (
                        <a
                          href={`https://wa.me/55${p.phone.replace(/\D/g, "")}?text=${encodeURIComponent(`Olá, ${p.name.split(" ")[0]}! A Dra. Mariana deseja um feliz aniversário e um novo ciclo cheio de saúde e beleza natural.`)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="shrink-0 text-[12px] text-brand-primary hover:underline"
                        >
                          Parabenizar
                        </a>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section aria-labelledby="origem" className="card p-6">
            <h2 id="origem" className="text-[24px]">De onde vieram as pacientes novas</h2>
            {Object.entries(patientOrigins).length === 0 ? (
              <p className="mt-3 text-[13px] text-brand-taupe">Preencha a origem no cadastro da paciente para acompanhar os canais.</p>
            ) : (
              <ul className="mt-5 space-y-3.5">
                {Object.entries(patientOrigins)
                  .sort((a, b) => Number(b[1]) - Number(a[1]))
                  .map(([source, count]) => (
                    <li key={source}>
                      <div className="flex justify-between text-[13px]">
                        <span className="text-brand-text">{source}</span>
                        <span className="tabular-nums text-brand-strong">{count}</span>
                      </div>
                      <div className="mt-1.5 h-px bg-brand-champagne">
                        <div className="h-px bg-brand-primary" style={{ width: `${(Number(count) / maxOrigin) * 100}%`, height: 2, marginTop: -0.5 }} />
                      </div>
                    </li>
                  ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="recentes" className="card p-6">
            <h2 id="recentes" className="text-[24px]">Cadastros recentes</h2>
            <ul className="mt-4 space-y-0.5">
              {recentPatients.map((p) => (
                <li key={p.id}>
                  <Link href={`/patients/${p.id}`} className="flex items-center justify-between gap-3 rounded px-2 py-2 text-[13px] hover:bg-brand-primary/[0.04] hover:text-brand-primary">
                    <span className="truncate text-brand-strong">{p.name}</span>
                    <span className="shrink-0 text-[12px] text-brand-taupe">{p.crmSource || "sem origem"}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <Link href="/patients/new" className="btn-primary mt-6 w-full">
              <Plus size={15} strokeWidth={1.8} /> Cadastrar paciente
            </Link>
          </section>
        </aside>
      </div>
    </div>
  );
}
