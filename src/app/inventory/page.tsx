"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CalendarClock, PackagePlus, Search, Trash2 } from "lucide-react";
import { CLINIC_PROCEDURES } from "@/constants/procedures";

const CATEGORIES = ["Injetável", "Peeling", "Anestésico", "Descartável", "Bioestimulador", "Equipamento", "Outros"];

const PROCEDURE_OPTIONS = CLINIC_PROCEDURES;
const STATUSES = [
  { value: "DISPONIVEL", label: "Disponível" },
  { value: "RESERVADO", label: "Reservado" },
  { value: "UTILIZADO", label: "Utilizado" },
  { value: "VENCIDO", label: "Vencido" },
  { value: "DESCARTADO", label: "Descartado" },
];

type InventoryItem = {
  id: string;
  product: string;
  category?: string | null;
  linkedProcedure?: string | null;
  entryQuantity: number;
  quantity: number;
  entryDate?: string | null;
  batch?: string | null;
  expiresAt?: string | null;
  minimumQuantity: number;
  unitValue: number;
  applicationMaterials?: string | null;
  applicationMaterialsValue?: number | null;
  status?: string | null;
  patientName?: string | null;
  exitDate?: string | null;
  notes?: string | null;
};

type InventoryForm = {
  product: string;
  category: string;
  linkedProcedure: string;
  entryQuantity: string;
  entryDate: string;
  batch: string;
  expiresAt: string;
  minimumQuantity: string;
  unitValue: string;
  applicationMaterialsValue: string;
  status: string;
  notes: string;
};

const emptyForm: InventoryForm = {
  product: "",
  category: "",
  linkedProcedure: "",
  entryQuantity: "1",
  entryDate: new Date().toISOString().slice(0, 10),
  batch: "",
  expiresAt: "",
  minimumQuantity: "1",
  unitValue: "0",
  applicationMaterialsValue: "0",
  status: "DISPONIVEL",
  notes: "",
};

function daysUntil(date: string) {
  return Math.ceil((new Date(date).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24));
}

function formatDate(value?: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("pt-BR");
}

function formatCurrency(value: number) {
  return Number(value || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function statusLabel(value?: string | null) {
  return STATUSES.find((status) => status.value === value)?.label || value || "Disponível";
}

export default function InventoryPage() {
  const [formOpen, setFormOpen] = useState(false);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<InventoryForm>(emptyForm);

  async function loadItems() {
    const res = await fetch("/api/inventory-items");
    if (res.ok) setItems(await res.json());
  }

  useEffect(() => {
    loadItems();
  }, []);

  const filtered = useMemo(() => {
    const term = search.toLowerCase();
    return items.filter((item) =>
      [
        item.product,
        item.category,
        item.linkedProcedure,
        item.batch,
        item.status ? statusLabel(item.status) : "",
        item.patientName,
        item.notes,
      ]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(term))
    );
  }, [items, search]);

  const lowStock = items.filter((item) => item.quantity <= item.minimumQuantity && item.status !== "UTILIZADO" && item.status !== "DESCARTADO").length;
  const expiring = items.filter((item) => item.expiresAt && daysUntil(item.expiresAt) <= 60 && item.status !== "UTILIZADO" && item.status !== "DESCARTADO").length;
  const totalValue = items.reduce((acc, item) => acc + (item.quantity * item.unitValue) + Number(item.applicationMaterialsValue || 0), 0);
  const entryQuantity = Math.max(0, Number(form.entryQuantity) || 0);
  const unitValue = Math.max(0, Number(form.unitValue) || 0);
  const applicationMaterialsValue = Math.max(0, Number(form.applicationMaterialsValue) || 0);
  const totalCost = (entryQuantity * unitValue) + applicationMaterialsValue;

  async function createItem(e: React.FormEvent) {
    e.preventDefault();

    const payload = {
      product: form.product,
      category: form.category || null,
      linkedProcedure: form.linkedProcedure || null,
      entryQuantity,
      quantity: entryQuantity,
      entryDate: form.entryDate || null,
      batch: form.batch || null,
      expiresAt: form.expiresAt || null,
      minimumQuantity: Math.max(0, Number(form.minimumQuantity) || 0),
      unitValue,
      applicationMaterials: null,
      applicationMaterialsValue,
      status: form.status || "DISPONIVEL",
      notes: form.notes || null,
    };

    setSaving(true);
    const res = await fetch("/api/inventory-items", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => null);
      const message = typeof data?.error === "string"
        ? data.error
        : data?.error?.formErrors?.join?.(", ") || "Erro ao salvar item no estoque.";
      alert(message);
    } else {
      setForm(emptyForm);
      setFormOpen(false);
      await loadItems();
    }

    setSaving(false);
  }

  async function deleteItem(id: string) {
    if (!window.confirm("Excluir item do estoque?")) return;
    await fetch(`/api/inventory-items/${id}`, { method: "DELETE" });
    loadItems();
  }

  return (
    <div className="text-brand-text">
      <header className="mb-8 border-b border-brand-champagne/70 pb-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <h1 className="page-title">Estoque</h1>
          <button type="button" onClick={() => setFormOpen((v) => !v)} className={formOpen ? "btn-secondary h-11" : "btn-primary h-11"} aria-expanded={formOpen}>
            {formOpen ? "Fechar cadastro" : <><PackagePlus size={15} /> Cadastrar produto</>}
          </button>
        </div>
        <div className="search-shell mt-5 flex h-11 w-full items-center gap-3 rounded border border-brand-champagne bg-brand-surface px-3 sm:max-w-md">
          <Search size={16} className="shrink-0 text-brand-taupe" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar produto, categoria, lote ou paciente"
            aria-label="Buscar no estoque"
            className="h-full min-w-0 flex-1 text-[14px]"
          />
        </div>
      </header>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Metric label="Itens em alerta de reposição" value={lowStock} icon={<AlertTriangle size={18} />} />
        <Metric label="Validades nos próximos 60 dias" value={expiring} icon={<CalendarClock size={18} />} />
        <Metric label="Valor disponível em estoque" value={formatCurrency(totalValue)} icon={<PackagePlus size={18} />} />
      </div>

      <div className="mt-8 space-y-6">
        {formOpen && (
        <form onSubmit={createItem} className="premium-card p-5 sm:p-6">
          <h2 className="text-[24px]">Cadastrar produto</h2>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <Field label="Produto" value={form.product} onChange={(v: string) => setForm({ ...form, product: v })} required placeholder="Nome do produto/material" />

            <label className="block">
              <span>Categoria</span>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="h-12 w-full border px-4 text-sm">
                <option value="">Selecione...</option>
                {CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}
              </select>
            </label>

            <label className="block sm:col-span-2">
              <span>Procedimento vinculado</span>
              <select value={form.linkedProcedure} onChange={(e) => setForm({ ...form, linkedProcedure: e.target.value })} className="h-12 w-full border px-4 text-sm">
                <option value="">Selecione o procedimento específico...</option>
                {PROCEDURE_OPTIONS.map((procedure) => <option key={procedure} value={procedure}>{procedure}</option>)}
              </select>
              <p className="mt-1 text-[11px] text-brand-taupe">Escolha o procedimento específico para evitar baixar o item errado no financeiro/agenda.</p>
            </label>
            <Field label="Quantidade de entrada" type="number" value={form.entryQuantity} onChange={(v: string) => setForm({ ...form, entryQuantity: v })} required />
            <ReadOnlyField label="Quantidade disponível" value={`${entryQuantity}`} hint="Automático no cadastro" />
            <Field label="Data de entrada" type="date" value={form.entryDate} onChange={(v: string) => setForm({ ...form, entryDate: v })} />
            <Field label="Lote" value={form.batch} onChange={(v: string) => setForm({ ...form, batch: v })} />
            <Field label="Validade" type="date" value={form.expiresAt} onChange={(v: string) => setForm({ ...form, expiresAt: v })} />
            <Field label="Custo unitário" type="number" value={form.unitValue} onChange={(v: string) => setForm({ ...form, unitValue: v })} />
            <ReadOnlyField label="Custo total" value={formatCurrency(totalCost)} hint="Entrada × custo unitário" />

            <Field
              label="Valor dos materiais de aplicação"
              type="number"
              value={form.applicationMaterialsValue}
              onChange={(v: string) => setForm({ ...form, applicationMaterialsValue: v })}
              placeholder="Ex: custo de agulha, cânula, seringa, descartáveis..."
            />

            <label className="block">
              <span>Situação</span>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="h-12 w-full border px-4 text-sm">
                {STATUSES.map((status) => <option key={status.value} value={status.value}>{status.label}</option>)}
              </select>
            </label>

            <Field label="Qtd. mínima para alerta" type="number" value={form.minimumQuantity} onChange={(v: string) => setForm({ ...form, minimumQuantity: v })} required />

            <div className="sm:col-span-2 rounded-[10px] border border-dashed border-[rgba(100,28,44,.16)] bg-brand-surface-muted/35 p-4">
              <p className="text-[13px] font-medium text-brand-primary">Preenchidos pela agenda</p>
              <p className="mt-2 text-[12px] leading-6 text-brand-text/80">
                Paciente vinculado e data de saída serão preenchidos automaticamente quando esse procedimento for selecionado em um agendamento na agenda.
              </p>
            </div>

            <label className="block sm:col-span-2">
              <span>Observação</span>
              <textarea
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Produto aberto, perda, descarte, ajuste, observações clínicas..."
                className="min-h-24 w-full border px-4 py-3 text-sm outline-none"
              />
            </label>
          </div>

          <button disabled={saving} className="btn-primary mt-6 w-full">
            <PackagePlus size={15} /> {saving ? "Salvando…" : "Salvar produto"}
          </button>
        </form>
        )}

        <section className="premium-card overflow-hidden">
          <div className="border-b border-brand-champagne/70 px-6 py-5">
            <h2 className="text-[24px]">Produtos <span className="font-sans text-[14px] font-normal text-brand-taupe">{filtered.length} {filtered.length === 1 ? "item" : "itens"}</span></h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[1720px] text-left">
              <thead className="bg-brand-surface-muted/45">
                <tr>
                  {[
                    "Produto",
                    "Categoria",
                    "Procedimento",
                    "Qtd. entrada",
                    "Qtd. disponível",
                    "Data entrada",
                    "Lote",
                    "Validade",
                    "Custo unit.",
                    "Custo total",
                    "Materiais de aplicação",
                    "Status",
                    "Paciente",
                    "Data saída",
                    "Observação",
                    "",
                  ].map((h) => (
                    <th key={h} className="px-4 py-4 text-[11px] font-semibold text-brand-text/80">{h}</th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y divide-brand-champagne/60">
                {filtered.map((item) => {
                  const expiryDays = item.expiresAt ? daysUntil(item.expiresAt) : null;
                  const hasLowStock = item.quantity <= item.minimumQuantity && item.status !== "UTILIZADO" && item.status !== "DESCARTADO";
                  const hasExpiryAlert = expiryDays !== null && expiryDays <= 60 && item.status !== "UTILIZADO" && item.status !== "DESCARTADO";
                  const itemMaterialsValue = Number(item.applicationMaterialsValue || 0);
                  const itemTotal = (item.quantity * item.unitValue) + itemMaterialsValue;

                  return (
                    <tr key={item.id} className="hover:bg-[rgba(100,28,44,.04)]">
                      <td className="px-4 py-4 font-semibold text-brand-strong">{item.product}</td>
                      <td className="px-4 py-4 text-sm text-brand-text/65">{item.category || "—"}</td>
                      <td className="px-4 py-4 text-sm text-brand-text/65">{item.linkedProcedure || "—"}</td>
                      <td className="px-4 py-4 text-sm font-semibold text-brand-strong">{item.entryQuantity ?? item.quantity}</td>
                      <td className="px-4 py-4 text-sm font-semibold text-brand-strong">
                        {item.quantity}
                        {hasLowStock && <span className="ml-2 rounded-full bg-brand-danger/12 px-2 py-1 text-[11px] font-semibold text-brand-danger">Reposição</span>}
                      </td>
                      <td className="px-4 py-4 text-sm text-brand-text/65">{formatDate(item.entryDate)}</td>
                      <td className="px-4 py-4 text-sm text-brand-text/65">{item.batch || "—"}</td>
                      <td className="px-4 py-4 text-sm">
                        {formatDate(item.expiresAt)}
                        {hasExpiryAlert && <span className="ml-2 rounded-full bg-brand-warning/12 px-2 py-1 text-[11px] font-semibold text-brand-warning">Validade</span>}
                      </td>
                      <td className="px-4 py-4 font-semibold tabular-nums text-[15px] text-brand-primary">{formatCurrency(item.unitValue)}</td>
                      <td className="px-4 py-4 font-semibold tabular-nums text-[15px] text-brand-primary">{formatCurrency(itemTotal)}</td>
                      <td className="px-4 py-4 font-semibold tabular-nums text-[15px] text-brand-primary">{formatCurrency(Number(item.applicationMaterialsValue || 0))}</td>
                      <td className="px-4 py-4">
                        <span className="rounded-full bg-brand-primary/10 px-3 py-1 text-[11px] font-semibold text-brand-primary">
                          {statusLabel(item.status)}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-sm text-brand-text/65">{item.patientName || "—"}</td>
                      <td className="px-4 py-4 text-sm text-brand-text/65">{formatDate(item.exitDate)}</td>
                      <td className="max-w-[220px] px-4 py-4 text-xs leading-5 text-brand-text/65">{item.notes || "—"}</td>
                      <td className="px-4 py-4 text-right">
                        <button onClick={() => deleteItem(item.id)} className="rounded-full p-2 text-brand-danger hover:bg-brand-danger/10">
                          <Trash2 size={15} />
                        </button>
                      </td>
                    </tr>
                  );
                })}

                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={16} className="px-6 py-12 text-center text-sm text-brand-text/80">Nenhum item encontrado.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}

function Metric({ label, value, icon }: any) {
  return (
    <div className="premium-card flex items-start justify-between gap-3 p-5">
      <div className="min-w-0">
        <p className="micro-label">{label}</p>
        <p className="mt-2 whitespace-nowrap text-[22px] font-semibold tabular-nums text-brand-strong">{value}</p>
      </div>
      <div className="hidden shrink-0 rounded-full bg-brand-primary/8 p-2.5 text-brand-primary lg:block">{icon}</div>
    </div>
  );
}

function Field({ label, value, onChange, type = "text", required = false, placeholder = "" }: any) {
  return (
    <label className="block">
      <span>{label}</span>
      <input
        type={type}
        value={value}
        required={required}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="h-12 w-full border px-4 text-sm"
      />
    </label>
  );
}

function ReadOnlyField({ label, value, hint }: any) {
  return (
    <label className="block">
      <span>{label}</span>
      <input value={value} readOnly className="h-12 w-full border bg-brand-surface-muted/35 px-4 text-sm font-semibold text-brand-primary" />
      {hint && <p className="mt-1 text-[11px] text-brand-taupe">{hint}</p>}
    </label>
  );
}
