"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { History, KeyRound } from "lucide-react";
import { useCurrentUser } from "@/hooks/useCurrentUser";

type Log = {
  id: string;
  action: string;
  entity: string;
  entityId?: string | null;
  description?: string | null;
  userName?: string | null;
  createdAt: string;
};

const ENTITY_LABEL: Record<string, string> = {
  Appointment: "Agenda",
  BlockedTime: "Bloqueio de agenda",
  Patient: "Paciente",
  PatientAnamnesis: "Anamnese",
  PatientContract: "Contrato",
  PatientConsentDocument: "Termo",
  PatientImageAuthorization: "Autorização de imagem",
  PatientPhoto: "Foto clínica",
  ClinicalEvolutionPlan: "Tratamento",
  ClinicalEvolutionSession: "Evolução",
  StructuredClinicalEvolution: "Evolução",
  Sale: "Venda",
  FinancialTransaction: "Financeiro",
  FinancialInstallment: "Parcela",
  InventoryItem: "Estoque",
  InventoryMovement: "Estoque",
  PostProcedureTask: "Pós-procedimento",
  EvaluationConversion: "Avaliação",
  TreatmentPlan: "Plano de tratamento",
  TreatmentPlanStep: "Plano de tratamento",
  Treatment: "Catálogo",
  WhatsAppTemplate: "WhatsApp",
  BusinessGoal: "Metas",
  MonthlyClosing: "Fechamento",
  User: "Equipe",
};

const ACTION_LABEL: Record<string, { label: string; className: string }> = {
  CREATE: { label: "Criou", className: "bg-emerald-50 text-emerald-700" },
  UPDATE: { label: "Alterou", className: "bg-amber-50 text-amber-700" },
  DELETE: { label: "Excluiu", className: "bg-red-50 text-red-700" },
};

function dayKey(value: string) {
  return new Date(value).toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" });
}

function ActivityContent() {
  const params = useSearchParams();
  const currentUser = useCurrentUser();
  const [logs, setLogs] = useState<Log[]>([]);
  const [loading, setLoading] = useState(true);
  const [userFilter, setUserFilter] = useState(params.get("user") || "");
  const [team, setTeam] = useState<{ name: string }[]>([]);
  const [days, setDays] = useState(7);
  const [showPassword, setShowPassword] = useState(params.get("senha") === "1");
  const [passwords, setPasswords] = useState({ currentPassword: "", newPassword: "" });
  const [passwordMsg, setPasswordMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!currentUser.isAdmin) return;
    fetch("/api/users", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => setTeam(Array.isArray(data) ? data : []))
      .catch(() => setTeam([]));
  }, [currentUser.isAdmin]);

  useEffect(() => {
    const from = new Date();
    from.setDate(from.getDate() - days);
    const query = new URLSearchParams({ take: "500", from: from.toISOString() });
    if (userFilter) query.set("user", userFilter);
    setLoading(true);
    fetch(`/api/audit-logs?${query.toString()}`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => setLogs(Array.isArray(data) ? data : []))
      .finally(() => setLoading(false));
  }, [userFilter, days]);

  const grouped = useMemo(() => {
    const map = new Map<string, Log[]>();
    for (const log of logs) {
      const key = dayKey(log.createdAt);
      map.set(key, [...(map.get(key) || []), log]);
    }
    return Array.from(map.entries());
  }, [logs]);

  const perUser = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const log of logs) counts[log.userName || "Sistema"] = (counts[log.userName || "Sistema"] || 0) + 1;
    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }, [logs]);

  async function changePassword(event: React.FormEvent) {
    event.preventDefault();
    setPasswordMsg(null);
    const res = await fetch("/api/me/password", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(passwords),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setPasswordMsg(data?.error || "Não foi possível trocar a senha.");
      return;
    }
    setPasswords({ currentPassword: "", newPassword: "" });
    setPasswordMsg("Senha alterada com sucesso.");
  }

  return (
    <div className="min-h-screen px-2 py-3 font-sans text-brand-text sm:px-4 lg:px-6">
      <header className="flex flex-col gap-4 border-b border-[rgba(90,31,43,.12)] pb-8 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-3">
            <span className="h-px w-8 bg-brand-primary" />
            <span className="micro-label mb-0 text-brand-primary/70">{currentUser.isAdmin ? "Toda a equipe" : "Minha conta"}</span>
          </div>
          <h1 className="page-title">Atividades</h1>
          <p className="mt-3 max-w-2xl text-[14px] leading-6 text-brand-text/64">
            {currentUser.isAdmin
              ? "Tudo o que cada pessoa criou, alterou ou excluiu no sistema."
              : "Tudo o que você registrou no sistema com a sua conta."}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          {currentUser.isAdmin && (
            <select value={userFilter} onChange={(e) => setUserFilter(e.target.value)} className="h-11 rounded-full border px-4 text-[12px] font-semibold">
              <option value="">Todas as pessoas</option>
              {team.map((member) => <option key={member.name} value={member.name}>{member.name}</option>)}
            </select>
          )}
          <select value={days} onChange={(e) => setDays(Number(e.target.value))} className="h-11 rounded-full border px-4 text-[12px] font-semibold">
            <option value={1}>Hoje</option>
            <option value={7}>Últimos 7 dias</option>
            <option value={30}>Últimos 30 dias</option>
            <option value={90}>Últimos 90 dias</option>
          </select>
          <button type="button" onClick={() => setShowPassword((v) => !v)} className="flex h-11 items-center gap-2 rounded-full border border-[rgba(90,31,43,.14)] px-4 text-[11px] font-bold uppercase tracking-[0.12em] text-brand-primary">
            <KeyRound size={14} /> Trocar minha senha
          </button>
        </div>
      </header>

      {showPassword && (
        <form onSubmit={changePassword} className="premium-card mt-6 grid gap-3 p-6 md:grid-cols-[1fr_1fr_auto] md:items-end">
          <label>
            <span className="micro-label">Senha atual</span>
            <input type="password" required value={passwords.currentPassword} onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })} className="mt-1 h-11 w-full rounded-2xl border border-[rgba(90,31,43,.14)] bg-white px-4" />
          </label>
          <label>
            <span className="micro-label">Nova senha</span>
            <input type="password" required value={passwords.newPassword} onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })} className="mt-1 h-11 w-full rounded-2xl border border-[rgba(90,31,43,.14)] bg-white px-4" placeholder="mín. 8, letras e números" />
          </label>
          <button className="h-11 rounded-full bg-brand-primary px-6 text-[11px] font-bold uppercase tracking-[0.16em] text-white">Salvar</button>
          {passwordMsg && <p className="text-[12px] font-semibold text-brand-primary md:col-span-3">{passwordMsg}</p>}
        </form>
      )}

      {currentUser.isAdmin && perUser.length > 0 && (
        <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
          {perUser.map(([name, count]) => (
            <button key={name} type="button" onClick={() => setUserFilter(userFilter === name ? "" : name)} className={`premium-card p-4 text-left transition ${userFilter === name ? "ring-2 ring-brand-primary" : ""}`}>
              <p className="micro-label mb-1">{name}</p>
              <p className="font-serif text-3xl text-brand-primary">{count}</p>
              <p className="text-[10px] uppercase tracking-[0.12em] text-brand-text/50">atividades</p>
            </button>
          ))}
        </div>
      )}

      <section className="premium-card mt-6 p-6">
        {loading ? (
          <p className="py-10 text-center text-sm text-brand-text/55">Carregando atividades…</p>
        ) : logs.length === 0 ? (
          <div className="py-10 text-center text-sm text-brand-text/55">
            <History className="mx-auto mb-3 text-brand-primary/40" />
            Nenhuma atividade no período.
          </div>
        ) : (
          <div className="space-y-8">
            {grouped.map(([day, items]) => (
              <div key={day}>
                <p className="micro-label mb-3 capitalize">{day}</p>
                <ul className="divide-y divide-[rgba(90,31,43,.06)]">
                  {items.map((log) => {
                    const action = ACTION_LABEL[log.action] || { label: log.action, className: "bg-gray-50 text-gray-600" };
                    return (
                      <li key={log.id} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:gap-4">
                        <span className="w-14 shrink-0 text-[11px] font-semibold text-brand-text/50">
                          {new Date(log.createdAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                        </span>
                        <span className={`w-fit shrink-0 rounded-full px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.12em] ${action.className}`}>
                          {action.label}
                        </span>
                        <span className="w-fit shrink-0 text-[10px] font-bold uppercase tracking-[0.12em] text-brand-primary/70">
                          {ENTITY_LABEL[log.entity] || log.entity}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-[13px] text-brand-strong">{log.description || "—"}</span>
                        <span className="shrink-0 text-[11px] font-semibold text-brand-text/60">{log.userName || "Sistema"}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default function ActivityPage() {
  return (
    <Suspense fallback={null}>
      <ActivityContent />
    </Suspense>
  );
}
