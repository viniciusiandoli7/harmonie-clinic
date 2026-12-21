"use client";

import { useEffect, useMemo, useState } from "react";
import { Archive, BookOpen, Clock, Copy, Pencil, Plus, Save, Search, Send, X } from "lucide-react";
import PageHeader from "@/components/layout/PageHeader";
import { PatientSelect } from "@/components/commercial/shared";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { PLAYBOOK_RULES } from "@/lib/whatsappPlaybook";

type WhatsAppTemplate = {
  id: string;
  category: string;
  title: string;
  content: string;
  defaultTime?: string | null;
};

type TemplateForm = { category: string; title: string; defaultTime: string; content: string };

const emptyForm: TemplateForm = { category: "Geral", title: "", defaultTime: "", content: "" };

const VARIABLES = ["[nome]", "[primeiroNome]", "[queixa]", "[procedimento]", "[data]", "[horario]", "[horario1]", "[horario2]", "[valor]", "[consultor]"];

function sortTemplates(list: WhatsAppTemplate[]) {
  return [...list].sort((a, b) => `${a.category}${a.title}`.localeCompare(`${b.category}${b.title}`, "pt-BR"));
}

function variablesIn(text: string) {
  return Array.from(new Set(text.match(/\[[a-zA-Z0-9]+\]/g) || []));
}

function insertAtCursor(text: string, value: string) {
  const active = document.activeElement;
  if (!(active instanceof HTMLTextAreaElement)) return `${text}${value}`;
  const start = active.selectionStart ?? text.length;
  const end = active.selectionEnd ?? text.length;
  window.requestAnimationFrame(() => {
    active.focus();
    active.selectionStart = active.selectionEnd = start + value.length;
  });
  return `${text.slice(0, start)}${value}${text.slice(end)}`;
}

/* ------------------------------------------------------------------ */
/* Usar mensagem: preenche as variáveis e abre o WhatsApp               */
/* ------------------------------------------------------------------ */

function UseTemplateModal({ template, consultant, onClose }: { template: WhatsAppTemplate; consultant: string; onClose: () => void }) {
  const [patientId, setPatientId] = useState("");
  const [phone, setPhone] = useState("");
  const [values, setValues] = useState<Record<string, string>>({ "[consultor]": consultant, "[horario]": template.defaultTime || "" });
  const [copied, setCopied] = useState(false);
  const vars = variablesIn(template.content);

  const text = useMemo(
    () => vars.reduce((acc, v) => (values[v] ? acc.split(v).join(values[v]) : acc), template.content),
    [template.content, values, vars],
  );
  const pending = vars.filter((v) => !values[v]);
  const digits = phone.replace(/\D/g, "");

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-panel max-w-2xl" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={`Usar ${template.title}`}>
        <div className="modal-head">
          <div>
            <p className="micro-label">{template.category}</p>
            <h2 className="text-[24px] leading-tight">{template.title}</h2>
          </div>
          <button type="button" onClick={onClose} className="rounded p-1.5 text-brand-taupe hover:text-brand-primary" aria-label="Fechar">
            <X size={20} />
          </button>
        </div>

        <div className="space-y-5 p-5 sm:p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label>Paciente (opcional)</label>
              <PatientSelect
                value={patientId}
                onChange={(id, p) => {
                  setPatientId(id);
                  if (p) {
                    setPhone(p.phone || "");
                    setValues((v) => ({ ...v, "[nome]": p.name, "[primeiroNome]": p.name.split(" ")[0] }));
                  }
                }}
              />
            </div>
            <div>
              <label htmlFor="wa-phone">Telefone</label>
              <input id="wa-phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="(11) 99999-9999" className="h-11 w-full border px-3" inputMode="tel" />
            </div>
            {vars
              .filter((v) => v !== "[consultor]" || !consultant)
              .map((v) => (
                <div key={v}>
                  <label htmlFor={`var-${v}`}>{v.slice(1, -1)}</label>
                  <input
                    id={`var-${v}`}
                    value={values[v] || ""}
                    onChange={(e) => setValues((cur) => ({ ...cur, [v]: e.target.value }))}
                    className="h-11 w-full border px-3"
                  />
                </div>
              ))}
          </div>

          <div>
            <p className="micro-label">Prévia</p>
            <p className="mt-2 whitespace-pre-wrap rounded-md border border-brand-champagne/70 bg-brand-background/60 p-4 text-[14px] leading-6 text-brand-strong">{text}</p>
            {pending.length > 0 && <p className="mt-2 text-[12px] text-brand-warning">Falta preencher: {pending.join(", ")}</p>}
          </div>
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-brand-champagne/70 p-4 sm:flex-row sm:justify-end sm:px-6">
          <button
            type="button"
            className="btn-secondary h-11"
            onClick={async () => {
              await navigator.clipboard?.writeText(text).catch(() => null);
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1800);
            }}
          >
            <Copy size={15} /> {copied ? "Copiado" : "Copiar texto"}
          </button>
          <a
            href={digits.length >= 10 ? `https://wa.me/55${digits.replace(/^55/, "")}?text=${encodeURIComponent(text)}` : undefined}
            target="_blank"
            rel="noreferrer"
            aria-disabled={digits.length < 10}
            className={`btn-primary h-11 ${digits.length < 10 ? "pointer-events-none opacity-50" : ""}`}
          >
            <Send size={15} /> Abrir no WhatsApp
          </a>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Página                                                               */
/* ------------------------------------------------------------------ */

export default function WhatsAppPage() {
  const user = useCurrentUser();
  const [templates, setTemplates] = useState<WhatsAppTemplate[]>([]);
  const [form, setForm] = useState<TemplateForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [using, setUsing] = useState<WhatsAppTemplate | null>(null);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("Todas");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [importing, setImporting] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  async function load() {
    setIsLoading(true);
    try {
      const res = await fetch("/api/whatsapp-templates", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || "Não foi possível carregar as mensagens.");
      setTemplates(sortTemplates(Array.isArray(data) ? data : []));
    } catch (err) {
      setNotice({ kind: "error", text: err instanceof Error ? err.message : "Não foi possível carregar as mensagens." });
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const categories = useMemo(() => ["Todas", ...Array.from(new Set(templates.map((t) => t.category).filter(Boolean)))], [templates]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return templates.filter(
      (t) =>
        (category === "Todas" || t.category === category) &&
        (!term || `${t.title} ${t.content} ${t.category}`.toLowerCase().includes(term)),
    );
  }, [templates, search, category]);

  function startEdit(t: WhatsAppTemplate) {
    setEditingId(t.id);
    setForm({ category: t.category, title: t.title, defaultTime: t.defaultTime || "", content: t.content });
    setNotice(null);
    document.getElementById("template-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(emptyForm);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (isSaving) return;
    setIsSaving(true);
    setNotice(null);
    try {
      const payload = { category: form.category.trim() || "Geral", title: form.title.trim(), defaultTime: form.defaultTime || null, content: form.content.trim() };
      const url = editingId ? `/api/whatsapp-templates/${editingId}` : "/api/whatsapp-templates";
      const res = await fetch(url, { method: editingId ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || "Não foi possível salvar a mensagem.");
      setTemplates((cur) => sortTemplates(editingId ? cur.map((t) => (t.id === editingId ? data : t)) : [...cur, data]));
      setNotice({ kind: "ok", text: editingId ? "Mensagem atualizada." : "Mensagem salva." });
      cancelEdit();
    } catch (err) {
      setNotice({ kind: "error", text: err instanceof Error ? err.message : "Não foi possível salvar a mensagem." });
    } finally {
      setIsSaving(false);
    }
  }

  async function archive(t: WhatsAppTemplate) {
    if (!window.confirm(`Arquivar a mensagem "${t.title}"? Ela sai da lista, mas continua guardada no sistema.`)) return;
    const res = await fetch(`/api/whatsapp-templates/${t.id}`, { method: "DELETE" });
    if (res.ok) {
      setTemplates((cur) => cur.filter((x) => x.id !== t.id));
      if (editingId === t.id) cancelEdit();
      setNotice({ kind: "ok", text: "Mensagem arquivada." });
    } else {
      setNotice({ kind: "error", text: "Não foi possível arquivar a mensagem." });
    }
  }

  async function importPlaybook() {
    setImporting(true);
    setNotice(null);
    try {
      const res = await fetch("/api/whatsapp-templates/import", { method: "POST" });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || "Não foi possível adicionar os modelos.");
      await load();
      setNotice({
        kind: "ok",
        text: data.added ? `${data.added} modelos do playbook adicionados. As mensagens que já existiam não foram alteradas.` : "Todos os modelos do playbook já estavam na lista.",
      });
    } catch (err) {
      setNotice({ kind: "error", text: err instanceof Error ? err.message : "Não foi possível adicionar os modelos." });
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="text-brand-text">
      <PageHeader
        title="WhatsApp"
        description="Mensagens prontas do atendimento: da recepção à retomada. Preencha os dados da paciente e envie direto pelo WhatsApp."
        actions={
          <>
            <button type="button" onClick={() => setShowRules((v) => !v)} className="btn-secondary h-11" aria-expanded={showRules}>
              <BookOpen size={15} /> Regras do atendimento
            </button>
            <button type="button" onClick={importPlaybook} disabled={importing} className="btn-secondary h-11 disabled:opacity-60">
              <Plus size={15} /> {importing ? "Adicionando…" : "Modelos do playbook"}
            </button>
          </>
        }
      >
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="search-shell flex h-11 w-full items-center gap-3 rounded border border-brand-champagne bg-brand-surface px-3 md:max-w-xs">
            <Search size={16} className="shrink-0 text-brand-taupe" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar mensagem" aria-label="Buscar mensagem" className="h-full min-w-0 flex-1 border-0 bg-transparent px-0 text-[14px] focus:shadow-none" />
          </div>
          <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0" role="group" aria-label="Filtrar por categoria">
            {categories.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(c)}
                aria-pressed={category === c}
                className={`shrink-0 rounded px-3 py-1.5 text-[13px] transition-colors ${category === c ? "bg-brand-primary text-brand-background" : "border border-brand-champagne/70 text-brand-text hover:bg-brand-primary/5"}`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>
      </PageHeader>

      {showRules && (
        <section className="card mb-6 p-5 sm:p-6">
          <h2 className="text-[22px]">Regras do atendimento</h2>
          <ul className="mt-3 grid gap-2 text-[14px] leading-6 text-brand-strong md:grid-cols-2">
            {PLAYBOOK_RULES.map((rule) => (
              <li key={rule} className="flex gap-2">
                <span className="mt-2.5 h-1 w-1 shrink-0 rounded-full bg-brand-primary" />
                {rule}
              </li>
            ))}
          </ul>
        </section>
      )}

      {notice && (
        <p role="status" className={`mb-6 rounded-md border px-4 py-3 text-[13px] ${notice.kind === "error" ? "border-brand-ruby/30 text-brand-ruby" : "border-brand-success/30 text-brand-success"}`}>
          {notice.text}
        </p>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_400px]">
        <section>
          <p className="mb-3 text-[13px] text-brand-taupe">{isLoading ? "Carregando…" : `${filtered.length} de ${templates.length} mensagens`}</p>
          {!isLoading && filtered.length === 0 ? (
            <div className="card p-8 text-center">
              <p className="font-serif text-[22px] text-brand-strong">{templates.length ? "Nada encontrado" : "Nenhuma mensagem ainda"}</p>
              <p className="mt-2 text-[13px] text-brand-taupe">{templates.length ? "Tente outra palavra ou categoria." : "Crie uma mensagem ao lado ou adicione os modelos do playbook."}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              {filtered.map((t) => (
                <article key={t.id} className={`card flex flex-col p-5 ${editingId === t.id ? "border-brand-primary/50" : ""}`}>
                  <p className="micro-label">{t.category}</p>
                  <h2 className="mt-1 text-[22px] leading-tight">{t.title}</h2>
                  {t.defaultTime && (
                    <p className="mt-2 inline-flex items-center gap-1.5 text-[12px] text-brand-primary">
                      <Clock size={13} /> Horário sugerido {t.defaultTime}
                    </p>
                  )}
                  <p className="mt-3 line-clamp-5 flex-1 whitespace-pre-wrap text-[14px] leading-6 text-brand-text">{t.content}</p>
                  <div className="mt-4 flex flex-wrap gap-2 border-t border-brand-champagne/60 pt-4">
                    <button type="button" onClick={() => setUsing(t)} className="btn-primary h-9 px-3">
                      <Send size={14} /> Usar
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard?.writeText(t.content).catch(() => null);
                        setNotice({ kind: "ok", text: "Mensagem copiada." });
                      }}
                      className="btn-secondary h-9 px-3"
                    >
                      <Copy size={14} /> Copiar
                    </button>
                    <button type="button" onClick={() => startEdit(t)} className="btn-secondary h-9 px-3">
                      <Pencil size={14} /> Editar
                    </button>
                    <button type="button" onClick={() => archive(t)} className="ml-auto rounded p-2 text-brand-taupe transition-colors hover:text-brand-ruby" aria-label={`Arquivar ${t.title}`} title="Arquivar">
                      <Archive size={16} />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <form id="template-form" onSubmit={save} className="card h-fit scroll-mt-24 p-5 sm:p-6 lg:sticky lg:top-6">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-[24px] leading-tight">{editingId ? "Editar mensagem" : "Nova mensagem"}</h2>
            {editingId && (
              <button type="button" onClick={cancelEdit} className="text-[13px] text-brand-taupe hover:text-brand-primary">
                Cancelar
              </button>
            )}
          </div>
          <div className="mt-5 space-y-4">
            <div>
              <label htmlFor="tpl-category">Categoria</label>
              <input id="tpl-category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="h-11 w-full border px-3" list="tpl-categories" placeholder="Ex.: Confirmação, Retorno" />
              <datalist id="tpl-categories">
                {categories.filter((c) => c !== "Todas").map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
            <div>
              <label htmlFor="tpl-title">Título</label>
              <input id="tpl-title" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="h-11 w-full border px-3" placeholder="Ex.: Confirmação de avaliação" />
            </div>
            <div>
              <label htmlFor="tpl-time">Horário sugerido (opcional)</label>
              <input id="tpl-time" type="time" value={form.defaultTime} onChange={(e) => setForm({ ...form, defaultTime: e.target.value })} className="h-11 w-full border px-3" />
            </div>
            <div>
              <label htmlFor="tpl-content">Mensagem</label>
              <textarea id="tpl-content" required rows={7} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} className="w-full border px-3 py-2.5 text-[14px] leading-6" placeholder="Ex.: Oi, [primeiroNome]! Confirmando sua avaliação no dia [data], às [horario]." />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {VARIABLES.map((v) => (
                  <button key={v} type="button" onClick={() => setForm((f) => ({ ...f, content: insertAtCursor(f.content, v) }))} className="rounded border border-brand-champagne/70 px-2 py-1 text-[12px] text-brand-primary hover:bg-brand-primary/5">
                    {v}
                  </button>
                ))}
              </div>
            </div>
            <button type="submit" className="btn-primary h-11 w-full disabled:opacity-60" disabled={isSaving}>
              <Save size={15} /> {isSaving ? "Salvando…" : editingId ? "Salvar alterações" : "Salvar mensagem"}
            </button>
          </div>
        </form>
      </div>

      {using && <UseTemplateModal template={using} consultant={user.firstName} onClose={() => setUsing(null)} />}
    </div>
  );
}
