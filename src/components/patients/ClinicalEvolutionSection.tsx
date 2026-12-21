"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import SignatureCanvas from "react-signature-canvas";
import {
  Send,
  Activity,
  Pencil,
  Sparkles,
  CalendarDays,
  Camera,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  PenLine,
  Plus,
  RotateCcw,
  ShieldCheck,
  X,
} from "lucide-react";
import { downloadEvolutionPdf } from "@/lib/evolutionPdf";
import { getWhatsappLink } from "@/lib/whatsapp";
import { planBalance, sessionConsumption } from "@/lib/evolutionBalance";
import { TREATMENT_UNITS, formatAmount, unitShort } from "@/lib/treatmentUnits";

type Patient = { id: string; name: string; phone?: string | null };
type EntryType = "SESSION" | "FOLLOW_UP" | "RETURN";

type EvolutionSession = {
  id: string;
  sessionNumber: number;
  sessionDate: string;
  performedProcedure?: string | null;
  bodyMeasurements?: string | null;
  clinicalNotes?: string | null;
  imagesJson?: unknown;
  entryType?: EntryType | string | null;
  countsTowardSession?: boolean | null;
  patientSignatureName?: string | null;
  signedAt?: string | null;
  signatureImage?: string | null;
  amountUsed?: number | null;
  createdByName?: string | null;
  createdAt?: string;
};

type EvolutionPlan = {
  id: string;
  treatmentName: string;
  packageName?: string | null;
  totalSessions: number;
  completedSessions: number;
  status: "ACTIVE" | "FINISHED" | "CANCELED";
  unit?: string | null;
  totalAmount?: number | null;
  usedAmount?: number | null;
  createdAt?: string;
  createdByName?: string | null;
  sessions: EvolutionSession[];
};

type LegacyPhoto = {
  id: string;
  title?: string | null;
  procedureName?: string | null;
  imageUrl: string;
  takenAt: string;
  notes?: string | null;
};

type LegacyStructuredEvolution = {
  id: string;
  createdAt: string;
  procedurePerformed: string;
  productUsed?: string | null;
  batch?: string | null;
  bodyArea?: string | null;
  quantity?: string | null;
  complaint?: string | null;
  clinicalAssessment?: string | null;
  intercurrences?: string | null;
  guidance?: string | null;
};

type Props = { patient: Patient; contractSignature?: string | null };

type UploadConfig =
  | {
      mode: "signed";
      cloudName: string;
      apiKey: string;
      timestamp: number;
      folder: string;
      signature: string;
    }
  | {
      mode: "unsigned";
      cloudName: string;
      uploadPreset: string;
      folder?: string;
    };

function localDateInputValue() {
  const now = new Date();
  const offset = now.getTimezoneOffset();
  return new Date(now.getTime() - offset * 60_000).toISOString().slice(0, 10);
}

function formatDate(value?: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "America/Sao_Paulo",
  });
}

function formatDateTime(value?: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  });
}

function isReadableImageSource(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const source = value.trim();
  return /^https:\/\//i.test(source) || /^data:image\/(?:png|jpe?g|webp);base64,/i.test(source);
}

function isLegacyDataImage(value: string) {
  return /^data:image\/(?:png|jpe?g|webp);base64,/i.test(value);
}

function parseImages(value: unknown): string[] {
  if (Array.isArray(value)) return value.filter(isReadableImageSource);
  if (typeof value === "string") {
    if (isReadableImageSource(value)) return [value];
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed.filter(isReadableImageSource) : [];
    } catch {
      return [];
    }
  }
  return [];
}

function storedEntryMeta(bodyMeasurements?: string | null) {
  const raw = String(bodyMeasurements || "");
  const match = raw.match(/^__HARMONIE_ENTRY_TYPE__:(SESSION|FOLLOW_UP|RETURN)(?:\r?\n([\s\S]*))?$/);
  if (!match) return { entryType: "SESSION" as EntryType, bodyMeasurements: bodyMeasurements || null };
  return {
    entryType: match[1] as EntryType,
    bodyMeasurements: (match[2] || "").trim() || null,
  };
}

function sessionEntryType(session: EvolutionSession): EntryType {
  // Compatibilidade: versões intermediárias chegaram a devolver entryType pelo Prisma.
  // A versão atual não depende dessas colunas para abrir prontuários antigos.
  const explicit = String(session.entryType || "").toUpperCase();
  if (explicit === "FOLLOW_UP" || explicit === "RETURN" || explicit === "SESSION") return explicit as EntryType;
  return storedEntryMeta(session.bodyMeasurements).entryType;
}

function normalizeEntryType(value?: string | null): EntryType {
  if (value === "FOLLOW_UP" || value === "RETURN") return value;
  return "SESSION";
}

function entryLabel(value?: string | null) {
  const type = normalizeEntryType(value);
  if (type === "FOLLOW_UP") return "Acompanhamento / fotos";
  if (type === "RETURN") return "Retorno presencial";
  return "Sessão realizada";
}

function entryBadgeClass(value?: string | null) {
  const type = normalizeEntryType(value);
  if (type === "FOLLOW_UP") return "bg-[#F1F5F9] text-[#52657F]";
  if (type === "RETURN") return "bg-[#F6F0E5] text-[#9B732E]";
  return "bg-[#F5EFE6] text-[#641C2C]";
}

function safeFilePart(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();
}

function FieldLabel({ children }: { children: ReactNode }) {
  return (
    <label className="mb-2 block text-[10px] font-bold uppercase tracking-[0.18em] text-[#641C2C]/65">
      {children}
    </label>
  );
}

async function getUploadConfig(): Promise<UploadConfig> {
  const res = await fetch("/api/uploads/clinical-image-signature", {
    method: "POST",
    cache: "no-store",
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(data?.error || "O armazenamento de fotos não está configurado.");
  }
  return data as UploadConfig;
}

async function uploadClinicalImage(file: File) {
  if (!file.type.startsWith("image/")) {
    throw new Error("Selecione apenas arquivos de imagem.");
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error("Cada foto deve ter no máximo 10 MB.");
  }

  const config = await getUploadConfig();
  const formData = new FormData();
  formData.append("file", file);

  if (config.mode === "signed") {
    formData.append("api_key", config.apiKey);
    formData.append("timestamp", String(config.timestamp));
    formData.append("folder", config.folder);
    formData.append("signature", config.signature);
  } else {
    formData.append("upload_preset", config.uploadPreset);
    if (config.folder) formData.append("folder", config.folder);
  }

  const res = await fetch(`https://api.cloudinary.com/v1_1/${config.cloudName}/image/upload`, {
    method: "POST",
    body: formData,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.secure_url) {
    const cloudinaryMessage = data?.error?.message;
    throw new Error(cloudinaryMessage || "Não foi possível enviar a foto. Tente novamente.");
  }

  return data.secure_url as string;
}

type TimelineItem = { session: EvolutionSession; plan: EvolutionPlan };

const NO_PLAN = "";

export default function ClinicalEvolutionSection({ patient, contractSignature }: Props) {
  const [plans, setPlans] = useState<EvolutionPlan[]>([]);
  const [legacyPhotos, setLegacyPhotos] = useState<LegacyPhoto[]>([]);
  const [legacyStructuredEvolutions, setLegacyStructuredEvolutions] = useState<LegacyStructuredEvolution[]>([]);
  const [loading, setLoading] = useState(true);

  // Formulário único: Foto • Dia • Descrição (+ o que foi utilizado do tratamento)
  const [sessionDate, setSessionDate] = useState(localDateInputValue());
  const [description, setDescription] = useState("");
  const [selectedPlanId, setSelectedPlanId] = useState<string>(NO_PLAN);
  const [amountUsed, setAmountUsed] = useState<string>("");
  const [isReturn, setIsReturn] = useState(false);
  const [uploadedImages, setUploadedImages] = useState<string[]>([]);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exportingPlanId, setExportingPlanId] = useState<string | null>(null);
  const [filterPlanId, setFilterPlanId] = useState<string>("ALL");

  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [editUnit, setEditUnit] = useState("SESSAO");
  const [editTotal, setEditTotal] = useState("");

  const [signingSession, setSigningSession] = useState<EvolutionSession | null>(null);
  const [sendingLinkId, setSendingLinkId] = useState<string | null>(null);
  const [signatureSaving, setSignatureSaving] = useState(false);
  const signatureRef = useRef<SignatureCanvas>(null);

  async function loadData() {
    setLoading(true);
    try {
      const [plansRes, photosRes, structuredRes] = await Promise.all([
        fetch(`/api/patients/${patient.id}/evolution`, { cache: "no-store" }),
        fetch(`/api/patients/${patient.id}/photos`, { cache: "no-store" }),
        fetch(`/api/patients/${patient.id}/structured-evolutions`, { cache: "no-store" }),
      ]);

      const plansData = plansRes.ok ? await plansRes.json() : [];
      const photosData = photosRes.ok ? await photosRes.json() : [];
      const structuredData = structuredRes.ok ? await structuredRes.json() : [];
      setPlans(Array.isArray(plansData) ? plansData : []);
      setLegacyPhotos(Array.isArray(photosData) ? photosData : []);
      setLegacyStructuredEvolutions(Array.isArray(structuredData) ? structuredData : []);
    } catch (error) {
      console.error("Erro ao carregar evolução clínica:", error);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [patient.id]);

  // Tratamentos que a paciente "tem" (o acompanhamento geral não aparece como saldo)
  const treatments = useMemo(
    () =>
      plans
        .map((plan) => ({ plan, balance: planBalance(plan) }))
        .filter(({ balance }) => !balance.isGeneral)
        .sort((a, b) => Number(a.balance.finished) - Number(b.balance.finished)),
    [plans],
  );

  const availableTreatments = treatments.filter(({ plan, balance }) => plan.status !== "CANCELED" && balance.remaining > 0);
  const selected = treatments.find(({ plan }) => plan.id === selectedPlanId) || null;

  // Linha do tempo única: a mais nova fica em cima, as antigas vão descendo
  const timeline = useMemo<TimelineItem[]>(() => {
    const items = plans.flatMap((plan) => (plan.sessions || []).map((session) => ({ session, plan })));
    return items
      .filter((item) => filterPlanId === "ALL" || item.plan.id === filterPlanId)
      .sort((a, b) => {
        const byDate = new Date(b.session.sessionDate).getTime() - new Date(a.session.sessionDate).getTime();
        if (byDate !== 0) return byDate;
        return new Date(b.session.createdAt || 0).getTime() - new Date(a.session.createdAt || 0).getTime();
      });
  }, [plans, filterPlanId]);

  function resetForm() {
    setSessionDate(localDateInputValue());
    setDescription("");
    setUploadedImages([]);
    setAmountUsed("");
    setIsReturn(false);
    setSelectedPlanId(NO_PLAN);
  }

  function choosePlan(planId: string) {
    setSelectedPlanId(planId);
    const chosen = treatments.find(({ plan }) => plan.id === planId);
    // Sessões: padrão 1. UI/ml: a pessoa informa quanto usou.
    setAmountUsed(chosen && chosen.balance.unit === "SESSAO" ? "1" : "");
  }

  async function handleImagesUpload(files: FileList | null) {
    if (!files?.length) return;

    const availableSlots = Math.max(0, 20 - uploadedImages.length);
    if (!availableSlots) {
      alert("Este registro já atingiu o limite de 20 fotos.");
      return;
    }

    const selectedFiles = Array.from(files).slice(0, availableSlots);
    setUploadingImages(true);
    try {
      const newUrls: string[] = [];
      for (const file of selectedFiles) {
        newUrls.push(await uploadClinicalImage(file));
      }
      setUploadedImages((prev) => [...prev, ...newUrls]);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Não foi possível enviar as fotos.";
      alert(`Erro ao enviar foto: ${message}`);
    } finally {
      setUploadingImages(false);
    }
  }

  async function saveEvolution() {
    const cleanDescription = description.trim();
    if (!sessionDate) return alert("Informe o dia do registro.");
    if (!cleanDescription) return alert("Descreva a evolução.");
    if (uploadingImages) return alert("Aguarde o envio das fotos terminar antes de salvar.");

    let amount = 0;
    if (selected) {
      amount = Number(String(amountUsed).replace(",", "."));
      if (!Number.isFinite(amount) || amount <= 0) {
        return alert(`Informe quanto foi utilizado de ${selected.plan.treatmentName} (em ${unitShort(selected.balance.unit)}).`);
      }
      if (amount > selected.balance.remaining) {
        return alert(`Saldo insuficiente: restam ${formatAmount(selected.balance.remaining)} ${unitShort(selected.balance.unit)}.`);
      }
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/patients/${patient.id}/evolution/entries`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planId: selected?.plan.id || null,
          sessionDate: `${sessionDate}T12:00:00.000Z`,
          description: cleanDescription,
          images: uploadedImages,
          amountUsed: amount,
          entryType: selected ? "SESSION" : isReturn ? "RETURN" : "FOLLOW_UP",
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || "Não foi possível salvar a evolução.");

      resetForm();
      await loadData();
    } catch (error) {
      alert(error instanceof Error ? error.message : "Não foi possível salvar a evolução.");
    } finally {
      setSaving(false);
    }
  }

  function startEditPlan(plan: EvolutionPlan) {
    const balance = planBalance(plan);
    setEditingPlanId(plan.id);
    setEditUnit(balance.unit);
    setEditTotal(String(balance.total));
  }

  async function savePlanBalance(plan: EvolutionPlan) {
    const res = await fetch(`/api/evolution-plans/${plan.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ unit: editUnit, totalAmount: Number(editTotal.replace(",", ".")) }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) return alert(data?.error || "Não foi possível ajustar o saldo.");
    setEditingPlanId(null);
    await loadData();
  }

  async function handleExportPDF(plan: EvolutionPlan) {
    setExportingPlanId(plan.id);
    try {
      await downloadEvolutionPdf({
        patientName: patient.name,
        treatmentName: plan.treatmentName,
        totalSessions: plan.totalSessions,
        completedSessions: plan.completedSessions,
        sessions: (plan.sessions || []).map((session) => {
          const meta = storedEntryMeta(session.bodyMeasurements);
          return {
            ...session,
            entryType: sessionEntryType(session),
            bodyMeasurements: meta.bodyMeasurements,
            images: parseImages(session.imagesJson),
          };
        }),
      });
    } catch (error) {
      console.error("Erro ao gerar PDF da evolução:", error);
      alert("Não foi possível gerar o PDF. Tente novamente.");
    } finally {
      setExportingPlanId(null);
    }
  }

  async function sendAcknowledgementLink(session: EvolutionSession) {
    setSendingLinkId(session.id);
    try {
      const res = await fetch(`/api/evolution-sessions/${session.id}/sign-link`, { method: "POST" });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.url) throw new Error(data?.error || "Não foi possível gerar o link.");
      const first = patient.name.trim().split(/\s+/)[0];
      const message = `Olá ${first}, tudo bem? Segue o registro do seu atendimento na clínica Dra. Mariana Thomaz Carmona. Pode conferir e dar o seu visto por aqui: ${data.url}`;
      const link = getWhatsappLink(patient.phone, message);
      if (link) {
        window.open(link, "_blank", "noopener,noreferrer");
      } else {
        await navigator.clipboard?.writeText(data.url).catch(() => null);
        alert(`Paciente sem telefone cadastrado. Link copiado:\n${data.url}`);
      }
    } catch (error) {
      alert(error instanceof Error ? error.message : "Não foi possível gerar o link.");
    } finally {
      setSendingLinkId(null);
    }
  }

  function openAcknowledgement(session: EvolutionSession) {
    setSigningSession(session);
    window.setTimeout(() => signatureRef.current?.clear(), 50);
  }

  async function saveAcknowledgement() {
    if (!signingSession) return;
    if (!signatureRef.current || signatureRef.current.isEmpty()) {
      alert("Peça para a paciente dar o visto/assinar no quadro antes de confirmar.");
      return;
    }

    setSignatureSaving(true);
    try {
      const signatureImage = signatureRef.current.getTrimmedCanvas().toDataURL("image/png");
      const res = await fetch(`/api/evolution-sessions/${signingSession.id}/sign`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ signatureImage }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || "Não foi possível registrar a ciência da paciente.");

      setSigningSession(null);
      await loadData();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Não foi possível registrar a ciência da paciente.";
      alert(message);
    } finally {
      setSignatureSaving(false);
    }
  }

  function downloadImageHref(imageUrl: string, plan: EvolutionPlan, session: EvolutionSession, index: number) {
    const name = `${safeFilePart(patient.name)}-${safeFilePart(plan.treatmentName)}-${formatDate(session.sessionDate).replaceAll("/", "-")}-foto-${index + 1}`;
    if (isLegacyDataImage(imageUrl)) return imageUrl;
    return `/api/clinical-images/download?url=${encodeURIComponent(imageUrl)}&name=${encodeURIComponent(name)}`;
  }

  function legacyPhotoDownloadHref(photo: LegacyPhoto, index: number) {
    const name = `${safeFilePart(patient.name)}-${safeFilePart(photo.procedureName || photo.title || "foto-clinica")}-${formatDate(photo.takenAt).replaceAll("/", "-")}-foto-${index + 1}`;
    if (isLegacyDataImage(photo.imageUrl)) return photo.imageUrl;
    return `/api/clinical-images/download?url=${encodeURIComponent(photo.imageUrl)}&name=${encodeURIComponent(name)}`;
  }

  return (
    <div className="space-y-6 font-sans">
      {/* 1. O QUE A PACIENTE TEM E O DIA QUE FECHOU */}
      <section className="rounded-sm border border-[#ECE7DD] bg-brand-surface shadow-sm">
        <div className="flex items-start gap-4 border-b border-[#F2EEE7] p-6">
          <div className="rounded-md bg-[#641C2C]/10 p-3 text-[#641C2C]">
            <FileText size={20} />
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#641C2C]/70">Prontuário clínico</p>
            <h3 className="mt-1 font-serif text-2xl uppercase tracking-widest text-[#211C1A]">Evolução</h3>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-[#594438]/60">
              O que a paciente tem contratado e quanto já utilizou. Cada evolução nova entra no topo da linha do tempo.
            </p>
          </div>
        </div>

        {loading ? (
          <p className="p-8 text-center text-sm text-brand-taupe">Carregando histórico clínico…</p>
        ) : treatments.length === 0 ? (
          <p className="p-8 text-center text-[11px] uppercase tracking-widest text-brand-taupe">
            Nenhum tratamento fechado ainda. Você já pode registrar evoluções de acompanhamento abaixo.
          </p>
        ) : (
          <ul className="divide-y divide-[#F2EEE7]">
            {treatments.map(({ plan, balance }) => {
              const pct = balance.total > 0 ? Math.min(100, (balance.used / balance.total) * 100) : 0;
              const unitText = unitShort(balance.unit);
              return (
                <li key={plan.id} className="px-6 py-4">
                  <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="font-serif text-lg uppercase text-[#211C1A]">{plan.treatmentName}</h4>
                        {balance.finished && (
                          <span className="rounded bg-emerald-50 px-2 py-0.5 text-[8px] font-bold uppercase tracking-wider text-emerald-700">Concluído</span>
                        )}
                        {plan.status === "CANCELED" && (
                          <span className="rounded bg-brand-surface-muted px-2 py-0.5 text-[8px] font-bold uppercase tracking-wider text-brand-text">Cancelado</span>
                        )}
                      </div>
                      <p className="mt-1 text-[10px] font-bold uppercase tracking-wide text-brand-taupe">
                        Fechado em {formatDate(plan.createdAt)}
                        {plan.createdByName ? ` • por ${plan.createdByName}` : ""}
                        {plan.packageName && plan.packageName !== "Sessão avulsa" ? ` • ${plan.packageName}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <p className="font-serif text-xl text-[#641C2C]">
                          {formatAmount(balance.used)}/{formatAmount(balance.total)} <span className="text-xs uppercase">{unitText}</span>
                        </p>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-brand-taupe">
                          {balance.remaining > 0 ? `Restam ${formatAmount(balance.remaining)} ${unitText}` : "Saldo utilizado"}
                        </p>
                      </div>
                      <button type="button" onClick={() => startEditPlan(plan)} title="Ajustar saldo (ex.: 150 UI)" className="flex h-9 w-9 items-center justify-center rounded-full border border-[#ECE7DD] text-[#641C2C] hover:bg-[#F5EFE6]">
                        <Pencil size={13} />
                      </button>
                      <button type="button" onClick={() => handleExportPDF(plan)} disabled={exportingPlanId === plan.id} title="Baixar PDF da evolução" className="flex h-9 w-9 items-center justify-center rounded-full border border-[#C8A35F]/50 text-[#C8A35F] hover:bg-[#F8F3EC] disabled:opacity-50">
                        {exportingPlanId === plan.id ? <Activity size={13} className="animate-spin" /> : <Download size={13} />}
                      </button>
                    </div>
                  </div>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#F2EEE7]">
                    <div className="h-full rounded-full bg-[#641C2C] transition-all" style={{ width: `${pct}%` }} />
                  </div>

                  {editingPlanId === plan.id && (
                    <div className="mt-4 flex flex-col gap-3 rounded-sm border border-[#ECE7DD] bg-[#F8F3EC] p-4 sm:flex-row sm:items-end">
                      <div>
                        <FieldLabel>Unidade</FieldLabel>
                        <select value={editUnit} onChange={(e) => setEditUnit(e.target.value)} className="h-10 border border-[#ECE7DD] bg-brand-surface px-3 text-sm">
                          {TREATMENT_UNITS.map((unit) => <option key={unit.value} value={unit.value}>{unit.label}</option>)}
                        </select>
                      </div>
                      <div>
                        <FieldLabel>Total contratado</FieldLabel>
                        <input value={editTotal} onChange={(e) => setEditTotal(e.target.value)} inputMode="decimal" className="h-10 w-32 border border-[#ECE7DD] bg-brand-surface px-3 text-sm" />
                      </div>
                      <div className="flex gap-2">
                        <button type="button" onClick={() => savePlanBalance(plan)} className="h-10 bg-[#211C1A] px-5 text-[10px] font-bold uppercase tracking-wider text-white">Salvar</button>
                        <button type="button" onClick={() => setEditingPlanId(null)} className="h-10 border border-[#D8D0C5] px-4 text-[10px] font-bold uppercase tracking-wider text-brand-text">Cancelar</button>
                      </div>
                      <p className="text-[11px] text-brand-taupe sm:ml-auto sm:max-w-56">Já utilizado: {formatAmount(balance.used)}. Evoluções registradas não são alteradas.</p>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* 2. ADICIONAR EVOLUÇÃO — Foto • Dia • Descrição */}
      <section className="rounded-sm border border-[#ECE7DD] bg-[#F8F3EC] p-6 shadow-sm">
        <div className="mb-5 flex items-center gap-2">
          <Sparkles size={16} className="text-[#C8A35F]" />
          <h4 className="font-serif text-lg uppercase tracking-wider text-[#211C1A]">Adicionar evolução</h4>
        </div>

        <div className="grid gap-5 lg:grid-cols-[200px_minmax(0,1fr)]">
          <div className="space-y-5">
            <div>
              <FieldLabel>Dia</FieldLabel>
              <div className="relative">
                <CalendarDays size={16} className="pointer-events-none absolute left-3 top-3.5 text-[#641C2C]/50" />
                <input
                  type="date"
                  value={sessionDate}
                  onChange={(event) => setSessionDate(event.target.value)}
                  className="h-11 w-full border border-[#ECE7DD] bg-brand-surface pl-10 pr-3 text-sm outline-none focus:border-[#C8A35F]"
                />
              </div>
            </div>

            <div>
              <FieldLabel>Foto</FieldLabel>
              <label style={{ display: "flex", marginBottom: 0 }} className={`flex h-28 cursor-pointer flex-col items-center justify-center gap-1 rounded-sm border-2 border-dashed text-center transition-all ${
                uploadingImages ? "cursor-wait border-brand-champagne/60 bg-brand-surface-muted" : "border-[#C8A35F]/35 bg-brand-surface hover:border-[#C8A35F]"
              }`}>
                {uploadingImages ? <Activity size={20} className="animate-spin text-brand-taupe" /> : <Camera size={20} className="text-[#C8A35F]" />}
                <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#641C2C]">
                  {uploadingImages ? "Enviando…" : "Adicionar fotos"}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  disabled={uploadingImages}
                  onChange={(event) => {
                    handleImagesUpload(event.target.files);
                    event.currentTarget.value = "";
                  }}
                />
              </label>
            </div>
          </div>

          <div className="space-y-5">
            <div>
              <FieldLabel>Descrição</FieldLabel>
              <textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Ex.: aplicados 15 UI de toxina em glabela; pele íntegra, sem intercorrências…"
                className="min-h-28 w-full resize-y border border-[#ECE7DD] bg-brand-surface p-3 text-sm leading-6 outline-none focus:border-[#C8A35F]"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_180px]">
              <div>
                <FieldLabel>Utilizou algum tratamento?</FieldLabel>
                <select
                  value={selectedPlanId}
                  onChange={(e) => choosePlan(e.target.value)}
                  className="h-11 w-full border border-[#ECE7DD] bg-brand-surface px-3 text-sm outline-none focus:border-[#C8A35F]"
                >
                  <option value={NO_PLAN}>Não — só acompanhamento / fotos</option>
                  {availableTreatments.map(({ plan, balance }) => (
                    <option key={plan.id} value={plan.id}>
                      {plan.treatmentName} — restam {formatAmount(balance.remaining)} {unitShort(balance.unit)}
                    </option>
                  ))}
                </select>
              </div>
              {selected ? (
                <div>
                  <FieldLabel>Quantidade ({unitShort(selected.balance.unit)})</FieldLabel>
                  <input
                    value={amountUsed}
                    onChange={(e) => setAmountUsed(e.target.value)}
                    inputMode="decimal"
                    placeholder={selected.balance.unit === "UI" ? "Ex.: 15" : "Ex.: 1"}
                    className="h-11 w-full border border-[#ECE7DD] bg-brand-surface px-3 text-sm outline-none focus:border-[#C8A35F]"
                  />
                </div>
              ) : (
                <label style={{ display: "flex", letterSpacing: "0.08em" }} className="items-end gap-2 pb-3 text-[11px] font-semibold text-[#594438]/70">
                  <input type="checkbox" checked={isReturn} onChange={(e) => setIsReturn(e.target.checked)} />
                  Retorno presencial
                </label>
              )}
            </div>
          </div>
        </div>

        {uploadedImages.length > 0 && (
          <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-8">
            {uploadedImages.map((imageUrl, index) => (
              <div key={`${imageUrl}-${index}`} className="relative aspect-square overflow-hidden rounded-sm border border-[#ECE7DD] bg-brand-surface shadow-sm">
                <img src={imageUrl} alt={`Foto ${index + 1}`} className="h-full w-full object-cover" />
                <button
                  type="button"
                  onClick={() => setUploadedImages((current) => current.filter((_, itemIndex) => itemIndex !== index))}
                  aria-label="Remover foto"
                  className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white"
                >
                  <X size={13} />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="mt-6 flex flex-col gap-3 border-t border-[#ECE7DD] pt-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[11px] leading-5 text-brand-taupe">
            {selected
              ? `Vai descontar ${amountUsed || "?"} ${unitShort(selected.balance.unit)} de ${selected.plan.treatmentName} (restam ${formatAmount(selected.balance.remaining)}).`
              : "Registro de acompanhamento: não desconta nenhum tratamento."}
          </p>
          <button
            type="button"
            onClick={saveEvolution}
            disabled={saving || uploadingImages}
            className="flex h-12 items-center justify-center gap-3 bg-[#211C1A] px-8 text-[10px] font-bold uppercase tracking-[0.18em] text-white shadow-lg transition-all hover:bg-[#641C2C] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? <Activity size={17} className="animate-spin" /> : <Plus size={17} />}
            {saving ? "Salvando…" : "Salvar evolução"}
          </button>
        </div>
      </section>

      {/* 3. LINHA DO TEMPO — a mais nova em cima */}
      <section className="rounded-sm border border-[#ECE7DD] bg-brand-surface p-6 shadow-sm">
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h4 className="font-serif text-lg uppercase tracking-wider text-[#211C1A]">
            Histórico de evoluções <span className="text-sm text-brand-taupe">({timeline.length})</span>
          </h4>
          {plans.length > 1 && (
            <select value={filterPlanId} onChange={(e) => setFilterPlanId(e.target.value)} className="h-9 border border-[#ECE7DD] bg-brand-surface px-3 text-[12px]">
              <option value="ALL">Todos os tratamentos</option>
              {plans.map((plan) => <option key={plan.id} value={plan.id}>{plan.treatmentName}</option>)}
            </select>
          )}
        </div>

        {!loading && timeline.length === 0 ? (
          <div className="rounded-sm border border-dashed border-[#641C2C]/15 bg-[#F8F3EC] p-8 text-center text-sm text-brand-taupe">
            Nenhuma evolução registrada ainda.
          </div>
        ) : (
          <ol className="relative space-y-4 border-l border-[#ECE7DD] pl-6">
            {timeline.map(({ session, plan }) => {
              const sessionImages = parseImages(session.imagesJson);
              const storedMeta = storedEntryMeta(session.bodyMeasurements);
              const currentEntryType = sessionEntryType(session);
              const cleanBodyMeasurements = storedMeta.bodyMeasurements;
              const mainDescription = session.clinicalNotes || cleanBodyMeasurements || session.performedProcedure || "Registro clínico";
              const hasLegacyExtra = Boolean(
                cleanBodyMeasurements && session.clinicalNotes && !session.clinicalNotes.includes(cleanBodyMeasurements),
              );
              const consumed = sessionConsumption(session);
              const balance = planBalance(plan);

              return (
                <li key={session.id} className="relative">
                  <span className="absolute -left-[31px] top-5 h-3 w-3 rounded-full border-2 border-white bg-[#641C2C] shadow" />
                  <article className="rounded-sm border border-[#ECE7DD] bg-brand-surface p-5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="text-[12px] font-bold text-[#2C2724]">{formatDate(session.sessionDate)}</span>
                      {!balance.isGeneral && (
                        <span className="rounded bg-[#F5EFE6] px-2 py-1 text-[9px] font-semibold uppercase tracking-wider text-[#641C2C]">
                          {plan.treatmentName}
                        </span>
                      )}
                      {consumed > 0 ? (
                        <span className="rounded bg-[#641C2C] px-2 py-1 text-[8px] font-bold uppercase tracking-wider text-white">
                          Utilizou {formatAmount(consumed)} {consumed === 1 && balance.unit === "SESSAO" ? "sessão" : unitShort(balance.unit)}
                        </span>
                      ) : (
                        <span className={`rounded px-2 py-1 text-[8px] font-bold uppercase tracking-wider ${entryBadgeClass(currentEntryType)}`}>
                          {entryLabel(currentEntryType)}
                        </span>
                      )}
                      {session.createdByName && (
                        <span className="text-[10px] text-brand-taupe">• registrado por {session.createdByName}</span>
                      )}
                    </div>

                    <p className="mt-3 whitespace-pre-line text-sm leading-7 text-[#2C2724]">{mainDescription}</p>
                    {hasLegacyExtra && (
                      <p className="mt-3 whitespace-pre-line rounded-sm bg-[#F8F3EC] p-3 text-[12px] leading-6 text-brand-text">{cleanBodyMeasurements}</p>
                    )}

                    {sessionImages.length > 0 && (
                      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                        {sessionImages.map((imageUrl, index) => (
                          <div key={`${session.id}-${index}`} className="group/image relative aspect-[4/3] overflow-hidden rounded-sm border border-[#ECE7DD] bg-[#F5EFE6]">
                            <img src={imageUrl} alt={`Foto da evolução de ${formatDate(session.sessionDate)}`} loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-300 group-hover/image:scale-[1.03]" />
                            <div className="absolute inset-x-0 bottom-0 flex justify-end gap-1 bg-gradient-to-t from-black/65 to-transparent p-2 pt-8">
                              <a href={imageUrl} target="_blank" rel="noreferrer" aria-label="Abrir foto em tamanho original" className="flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-[#2C2724] shadow-sm">
                                <ExternalLink size={14} />
                              </a>
                              <a
                                href={downloadImageHref(imageUrl, plan, session, index)}
                                download={isLegacyDataImage(imageUrl) ? `${safeFilePart(patient.name)}-${safeFilePart(plan.treatmentName)}-${index + 1}.jpg` : undefined}
                                aria-label="Baixar foto"
                                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-[#641C2C] shadow-sm"
                              >
                                <Download size={14} />
                              </a>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="mt-4 flex flex-col gap-3 border-t border-[#F2EEE7] pt-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex flex-wrap items-center gap-3 text-[9px] font-bold uppercase tracking-wider">
                        {session.signedAt ? (
                          <span className="flex items-center gap-1.5 text-emerald-600">
                            <CheckCircle2 size={13} /> Paciente ciente • {formatDateTime(session.signedAt)}
                          </span>
                        ) : (
                          <button type="button" onClick={() => openAcknowledgement(session)} className="flex items-center gap-1.5 rounded-sm border border-[#641C2C]/20 px-3 py-2 text-[#641C2C] transition-colors hover:bg-[#F5EFE6]">
                            <PenLine size={13} /> Paciente dar ciência / visto
                          </button>
                        )}
                        {!session.signedAt && (
                          <button type="button" disabled={sendingLinkId === session.id} onClick={() => sendAcknowledgementLink(session)} className="flex items-center gap-1.5 rounded-sm border border-emerald-600/25 px-3 py-2 text-emerald-700 transition-colors hover:bg-emerald-50 disabled:opacity-50">
                            <Send size={13} /> {sendingLinkId === session.id ? "Gerando link..." : "Visto pelo celular"}
                          </button>
                        )}
                        {contractSignature ? (
                          <span className="flex items-center gap-1.5 text-emerald-600/75"><ShieldCheck size={12} /> Contrato assinado</span>
                        ) : (
                          <span className="flex items-center gap-1.5 text-amber-500/80"><ShieldCheck size={12} /> Contrato sem assinatura</span>
                        )}
                      </div>
                      {session.signedAt && session.signatureImage && (
                        <div className="flex items-center gap-2 rounded-sm border border-emerald-100 bg-emerald-50/50 px-3 py-1.5">
                          <img src={session.signatureImage} alt="Visto da paciente" className="h-7 w-20 object-contain" />
                          <span className="text-[8px] font-bold uppercase tracking-wider text-emerald-700">Visto registrado</span>
                        </div>
                      )}
                    </div>
                  </article>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {legacyStructuredEvolutions.length > 0 && (
        <section className="rounded-sm border border-[#ECE7DD] bg-brand-surface p-6 shadow-sm">
          <div>
            <h4 className="font-serif text-lg uppercase tracking-wider text-[#211C1A]">Evoluções anteriores</h4>
            <p className="mt-1 text-[11px] leading-5 text-brand-taupe">
              Registros criados no modelo antigo foram mantidos somente para consulta; nada foi apagado.
            </p>
          </div>
          <div className="mt-5 space-y-3">
            {legacyStructuredEvolutions.map((item) => {
              const details = [
                item.productUsed ? `Produto: ${item.productUsed}` : null,
                item.batch ? `Lote: ${item.batch}` : null,
                item.bodyArea ? `Região: ${item.bodyArea}` : null,
                item.quantity ? `Quantidade: ${item.quantity}` : null,
                item.complaint ? `Queixa: ${item.complaint}` : null,
                item.clinicalAssessment ? `Avaliação: ${item.clinicalAssessment}` : null,
                item.intercurrences ? `Intercorrências: ${item.intercurrences}` : null,
                item.guidance ? `Orientações: ${item.guidance}` : null,
              ].filter(Boolean);

              return (
                <article key={item.id} className="rounded-sm border border-[#ECE7DD] bg-[#F8F3EC] p-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-[9px] font-bold uppercase tracking-wider text-[#641C2C]">{formatDate(item.createdAt)}</span>
                    <span className="text-sm font-semibold text-[#2C2724]">{item.procedurePerformed}</span>
                  </div>
                  {details.length > 0 && (
                    <p className="mt-3 whitespace-pre-line text-[12px] leading-6 text-brand-text">{details.join("\n")}</p>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}

      {legacyPhotos.length > 0 && (
        <section className="rounded-sm border border-[#ECE7DD] bg-brand-surface p-6 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-[#F5EFE6] p-2.5 text-[#641C2C]">
              <ImageIcon size={18} />
            </div>
            <div>
              <h4 className="font-serif text-lg uppercase tracking-wider text-[#211C1A]">Fotos anteriores</h4>
              <p className="mt-1 text-[11px] leading-5 text-brand-taupe">
                Imagens que já estavam cadastradas na antiga aba “Antes e Depois” foram preservadas aqui.
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
            {legacyPhotos.filter((photo) => isReadableImageSource(photo.imageUrl)).map((photo, index) => (
              <article
                key={photo.id}
                className="overflow-hidden rounded-sm border border-[#ECE7DD] bg-[#F8F3EC]"
              >
                <div className="group/image relative aspect-[4/3] overflow-hidden bg-[#F5EFE6]">
                  <img
                    src={photo.imageUrl}
                    alt={photo.title || photo.procedureName || "Foto clínica"}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover/image:scale-[1.03]"
                  />
                  <div className="absolute inset-x-0 bottom-0 flex justify-end gap-1 bg-gradient-to-t from-black/65 to-transparent p-2 pt-8">
                    <a
                      href={photo.imageUrl}
                      target="_blank"
                      rel="noreferrer"
                      aria-label="Abrir foto em tamanho original"
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-[#2C2724] shadow-sm"
                    >
                      <ExternalLink size={14} />
                    </a>
                    <a
                      href={legacyPhotoDownloadHref(photo, index)}
                      download={isLegacyDataImage(photo.imageUrl) ? `${safeFilePart(patient.name)}-foto-antiga-${index + 1}.jpg` : undefined}
                      aria-label="Baixar foto"
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-[#641C2C] shadow-sm"
                    >
                      <Download size={14} />
                    </a>
                  </div>
                </div>
                <div className="p-3">
                  <p className="text-[9px] font-bold uppercase tracking-wider text-[#641C2C]">{formatDate(photo.takenAt)}</p>
                  <p className="mt-1 truncate text-[11px] text-[#2C2724]">{photo.title || photo.procedureName || "Registro clínico"}</p>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {signingSession && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-xl overflow-hidden rounded-md bg-[#F5EFE6] shadow-2xl">
            <div className="flex items-start justify-between border-b border-[#E7DED0] bg-brand-surface px-5 py-4">
              <div>
                <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#641C2C]/60">Ciência da evolução</p>
                <h3 className="mt-1 font-serif text-xl text-[#211C1A]">Visto da paciente</h3>
              </div>
              <button
                type="button"
                onClick={() => setSigningSession(null)}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[#ECE7DD] bg-brand-surface text-brand-text"
                aria-label="Fechar"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-5 sm:p-6">
              <div className="rounded-xl border border-[#E7DED0] bg-brand-surface p-4 text-sm leading-6 text-[#4A433F]">
                Eu, <strong>{patient.name}</strong>, declaro que visualizei este registro de evolução, incluindo a data, a descrição e as imagens clínicas vinculadas, e confirmo minha ciência sobre o acompanhamento registrado.
              </div>

              <div className="mt-5 flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#641C2C]/60">Assine ou dê seu visto abaixo</span>
                <button
                  type="button"
                  onClick={() => signatureRef.current?.clear()}
                  className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-brand-text"
                >
                  <RotateCcw size={12} /> Limpar
                </button>
              </div>

              <div className="mt-2 h-56 overflow-hidden rounded-xl border-2 border-dashed border-[#641C2C]/30 bg-brand-surface touch-none">
                <SignatureCanvas
                  ref={signatureRef}
                  penColor="#211C1A"
                  canvasProps={{
                    className: "h-full w-full",
                    width: 900,
                    height: 300,
                  }}
                />
              </div>

              <p className="mt-3 text-[10px] leading-5 text-brand-text">
                Este visto registra ciência deste lançamento específico do prontuário. Ele não substitui o contrato ou os termos de consentimento do procedimento.
              </p>

              <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setSigningSession(null)}
                  className="h-11 border border-[#D8D0C5] bg-brand-surface px-5 text-[10px] font-bold uppercase tracking-wider text-brand-text"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={saveAcknowledgement}
                  disabled={signatureSaving}
                  className="flex h-11 items-center justify-center gap-2 bg-[#211C1A] px-6 text-[10px] font-bold uppercase tracking-wider text-white disabled:opacity-50"
                >
                  {signatureSaving ? <Activity size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}
                  {signatureSaving ? "Registrando…" : "Confirmar ciência"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
