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
  DailyReport: "Fechamento do dia",
  CommercialCycle: "Meta comercial",
  CommissionClosing: "Comissão",
  CommercialCall: "Ligação",
  CommercialReminder: "Lembrete",
  InternalFeedback: "Feedback",
  BackupHistory: "Backup",
};

const ACTION_LABEL: Record<string, { label: string; className: string }> = {
  CREATE: { label: "Criou", className: "bg-brand-success/10 text-brand-success" },
  UPDATE: { label: "Alterou", className: "bg-brand-warning/10 text-brand-warning" },
  DELETE: { label: "Excluiu", className: "bg-brand-ruby/5 text-brand-ruby" },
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
    <div className="text-brand-text">
      <header className="flex flex-col gap-4 mb-8 border-b border-brand-champagne/70 pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="page-title">Atividades</h1>
          <p className="mt-3 max-w-2xl text-[14px] leading-6 text-brand-text/80">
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
          <button type="button" onClick={() => setShowPassword((v) => !v)} className="flex h-11 items-center gap-2 rounded-full border border-brand-champagne/70 px-4 text-[11px] font-semibold text-brand-primary">
            <KeyRound size={14} /> Trocar minha senha
          </button>
        </div>
      </header>

      {showPassword && (
        <form onSubmit={changePassword} className="premium-card mt-6 grid gap-3 p-6 md:grid-cols-[1fr_1fr_auto] md:items-end">
          <label>
            <span className="micro-label">Senha atual</span>
            <input type="password" required value={passwords.currentPassword} onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })} className="mt-1 h-11 w-full rounded-md border border-brand-champagne/70 bg-brand-surface px-4" />
          </label>
          <label>
            <span className="micro-label">Nova senha</span>
            <input type="password" required value={passwords.newPassword} onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })} className="mt-1 h-11 w-full rounded-md border border-brand-champagne/70 bg-brand-surface px-4" placeholder="mín. 8, letras e números" />
          </label>
          <button className="btn-primary h-11">Salvar</button>
          {passwordMsg && <p className="text-[12px] font-semibold text-brand-primary md:col-span-3">{passwordMsg}</p>}
        </form>
      )}

      {currentUser.isAdmin && perUser.length > 0 && (
        <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
          {perUser.map(([name, count]) => (
            <button key={name} type="button" onClick={() => setUserFilter(userFilter === name ? "" : name)} className={`premium-card p-4 text-left transition ${userFilter === name ?"ring-2 ring-brand-primary":""}`}>
              <p className="micro-label mb-1">{name}</p>
              <p className="font-semibold tabular-nums text-[24px] text-brand-primary">{count}</p>
              <p className="micro-label text-brand-taupe">atividades</p>
            </button>
          ))}
        </div>
      )}

      <section className="premium-card mt-6 p-6">
        {loading ? (
          <p className="py-10 text-center text-sm text-brand-text/80">Carregando atividades…</p>
        ) : logs.length === 0 ? (
          <div className="py-10 text-center text-sm text-brand-text/80">
            <History className="mx-auto mb-3 text-brand-primary/40" />
            Nenhuma atividade no período.
          </div>
        ) : (
          <div className="space-y-8">
            {grouped.map(([day, items]) => (
              <div key={day}>
                <p className="micro-label mb-3 first-letter:uppercase">{day}</p>
                <ul className="divide-y divide-brand-champagne/60">
                  {items.map((log) => {
                    const action = ACTION_LABEL[log.action] || { label: log.action, className: "bg-brand-surface-muted text-brand-text" };
                    return (
                      <li key={log.id} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:gap-4">
                        <span className="w-14 shrink-0 text-[11px] font-semibold text-brand-taupe">
                          {new Date(log.createdAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                        </span>
                        <span className={`w-fit shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${action.className}`}>
                          {action.label}
                        </span>
                        <span className="micro-label w-fit shrink-0 text-brand-primary/70">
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
