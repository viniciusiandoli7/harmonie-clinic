"use client";

import { useEffect, useState } from "react";
import { KeyRound, Plus, ShieldCheck, UserCog, UserRoundCheck, UserRoundX } from "lucide-react";

type TeamUser = {
  id: string;
  name: string;
  username: string;
  role: "ADMIN" | "COMERCIAL";
  jobTitle?: string | null;
  isActive: boolean;
  lastLoginAt?: string | null;
  createdAt: string;
};

const emptyForm = { name: "", username: "", password: "", role: "COMERCIAL" as "ADMIN" | "COMERCIAL", jobTitle: "Comercial de Vendas" };

function formatDateTime(value?: string | null) {
  if (!value) return "Nunca entrou";
  return new Date(value).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export default function TeamUsersPage() {
  const [users, setUsers] = useState<TeamUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "ok" | "error"; text: string } | null>(null);

  async function load() {
    setLoading(true);
    const res = await fetch("/api/users", { cache: "no-store" });
    setUsers(res.ok ? await res.json() : []);
    setLoading(false);
  }

  useEffect(() => {
    void load();
  }, []);

  async function createUser(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Não foi possível criar o usuário.");
      setMessage({ type: "ok", text: `Conta de ${data.name} criada. Usuário: ${data.username}` });
      setForm(emptyForm);
      await load();
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : "Erro ao criar usuário." });
    } finally {
      setSaving(false);
    }
  }

  async function updateUser(user: TeamUser, data: Partial<TeamUser> & { password?: string }) {
    const res = await fetch(`/api/users/${user.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      alert(body?.error || "Não foi possível atualizar.");
      return;
    }
    await load();
  }

  function resetPassword(user: TeamUser) {
    const password = window.prompt(`Nova senha para ${user.name} (mínimo 8 caracteres, letras e números):`);
    if (!password) return;
    void updateUser(user, { password }).then(() => alert("Senha alterada. Informe a nova senha para a pessoa."));
  }

  return (
    <div className="min-h-screen px-2 py-3 font-sans text-brand-text sm:px-4 lg:px-6">
      <header className="border-b border-[rgba(90,31,43,.12)] pb-8">
        <div className="mb-2 flex items-center gap-3">
          <span className="h-px w-8 bg-brand-primary" />
          <span className="micro-label mb-0 text-brand-primary/70">Administração</span>
        </div>
        <h1 className="page-title">Equipe e acessos</h1>
        <p className="mt-3 max-w-2xl text-[14px] leading-6 text-brand-text/64">
          Cada pessoa entra com a própria conta. Tudo o que for criado no sistema fica registrado com o nome de quem fez.
          O <strong>Financeiro, Relatórios e Executivo</strong> ficam visíveis somente para contas <strong>Admin</strong>.
        </p>
      </header>

      <div className="mt-8 grid gap-6 xl:grid-cols-[380px_minmax(0,1fr)]">
        <form onSubmit={createUser} className="premium-card h-fit space-y-4 p-6">
          <div className="flex items-center gap-3">
            <div className="rounded-2xl bg-brand-primary/10 p-3 text-brand-primary"><Plus size={17} /></div>
            <h3 className="text-2xl">Nova conta</h3>
          </div>

          <label className="block">
            <span className="micro-label">Nome completo</span>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1 h-11 w-full rounded-2xl border border-[rgba(90,31,43,.14)] bg-white px-4 text-[13px] outline-none focus:border-brand-primary" placeholder="Ex.: Vanessa Souza" />
          </label>
          <label className="block">
            <span className="micro-label">Usuário de login</span>
            <input required value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value.toLowerCase().replace(/\s+/g, ".") })} className="mt-1 h-11 w-full rounded-2xl border border-[rgba(90,31,43,.14)] bg-white px-4 text-[13px] outline-none focus:border-brand-primary" placeholder="ex.: vanessa" />
          </label>
          <label className="block">
            <span className="micro-label">Senha inicial</span>
            <input required type="text" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="mt-1 h-11 w-full rounded-2xl border border-[rgba(90,31,43,.14)] bg-white px-4 text-[13px] outline-none focus:border-brand-primary" placeholder="mín. 8 caracteres, letras e números" />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="micro-label">Perfil</span>
              <select value={form.role} onChange={(e) => {
                const role = e.target.value as "ADMIN" | "COMERCIAL";
                setForm({ ...form, role, jobTitle: role === "ADMIN" ? "Administração" : "Comercial de Vendas" });
              }} className="mt-1 h-11 w-full rounded-2xl border border-[rgba(90,31,43,.14)] bg-white px-3 text-[13px]">
                <option value="COMERCIAL">Comercial</option>
                <option value="ADMIN">Admin (financeiro)</option>
              </select>
            </label>
            <label className="block">
              <span className="micro-label">Cargo</span>
              <input value={form.jobTitle} onChange={(e) => setForm({ ...form, jobTitle: e.target.value })} className="mt-1 h-11 w-full rounded-2xl border border-[rgba(90,31,43,.14)] bg-white px-4 text-[13px] outline-none focus:border-brand-primary" />
            </label>
          </div>

          {message && (
            <p className={`rounded-2xl px-4 py-3 text-[12px] font-semibold ${message.type === "ok" ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>{message.text}</p>
          )}

          <button disabled={saving} className="h-12 w-full rounded-full bg-brand-primary text-[11px] font-bold uppercase tracking-[0.18em] text-white transition hover:opacity-90 disabled:opacity-50">
            {saving ? "Criando…" : "Criar conta"}
          </button>
        </form>

        <section className="premium-card overflow-hidden">
          <div className="flex items-center gap-3 border-b border-[rgba(90,31,43,.08)] px-6 py-5">
            <div className="rounded-2xl bg-brand-primary/10 p-3 text-brand-primary"><UserCog size={17} /></div>
            <h3 className="text-2xl">Contas da clínica</h3>
          </div>
          {loading ? (
            <p className="p-8 text-center text-sm text-brand-text/55">Carregando…</p>
          ) : users.length === 0 ? (
            <p className="p-8 text-center text-sm text-brand-text/55">Nenhuma conta ainda.</p>
          ) : (
            <ul className="divide-y divide-[rgba(90,31,43,.08)]">
              {users.map((user) => (
                <li key={user.id} className={`flex flex-col gap-4 px-6 py-5 md:flex-row md:items-center md:justify-between ${user.isActive ? "" : "opacity-55"}`}>
                  <div className="flex min-w-0 items-center gap-4">
                    <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-primary/10 font-serif text-xl text-brand-primary">
                      {user.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 truncate text-[14px] font-bold text-brand-strong">
                        {user.name}
                        <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.12em] ${user.role === "ADMIN" ? "bg-brand-primary text-white" : "bg-brand-background-secondary/50 text-brand-primary"}`}>
                          {user.role === "ADMIN" ? "Admin" : "Comercial"}
                        </span>
                        {!user.isActive && <span className="text-[9px] font-bold uppercase text-red-600">Desativada</span>}
                      </p>
                      <p className="truncate text-[11px] text-brand-text/55">
                        @{user.username} • {user.jobTitle || "—"} • Último acesso: {formatDateTime(user.lastLoginAt)}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <a href={`/activity?user=${encodeURIComponent(user.name)}`} className="rounded-full border border-[rgba(90,31,43,.14)] px-3 py-2 text-[10px] font-bold uppercase tracking-[0.12em] text-brand-primary hover:bg-[rgba(90,31,43,.06)]">
                      Atividades
                    </a>
                    <button type="button" onClick={() => resetPassword(user)} className="flex items-center gap-1 rounded-full border border-[rgba(90,31,43,.14)] px-3 py-2 text-[10px] font-bold uppercase tracking-[0.12em] text-brand-primary hover:bg-[rgba(90,31,43,.06)]">
                      <KeyRound size={12} /> Senha
                    </button>
                    <button type="button" onClick={() => updateUser(user, { role: user.role === "ADMIN" ? "COMERCIAL" : "ADMIN" })} className="flex items-center gap-1 rounded-full border border-[rgba(90,31,43,.14)] px-3 py-2 text-[10px] font-bold uppercase tracking-[0.12em] text-brand-primary hover:bg-[rgba(90,31,43,.06)]">
                      <ShieldCheck size={12} /> {user.role === "ADMIN" ? "Tornar comercial" : "Tornar admin"}
                    </button>
                    <button type="button" onClick={() => updateUser(user, { isActive: !user.isActive })} className="flex items-center gap-1 rounded-full border border-[rgba(90,31,43,.14)] px-3 py-2 text-[10px] font-bold uppercase tracking-[0.12em] text-brand-primary hover:bg-[rgba(90,31,43,.06)]">
                      {user.isActive ? <><UserRoundX size={12} /> Desativar</> : <><UserRoundCheck size={12} /> Reativar</>}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
