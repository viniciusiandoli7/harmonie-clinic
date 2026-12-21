"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { 
  ChevronLeft, User, FileText, Layout, DollarSign, 
  Calendar, ShieldCheck, MoreHorizontal, Trash2, Edit3,
  PenTool, Clock3, MessageCircle, Camera, PlusCircle, Ban
} from "lucide-react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { generateContractPdf } from "@/lib/contractPdf";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { CONTRACTOR_INFO } from "@/lib/contractLegalCore";
import { generateImageAuthorizationPdf } from "@/lib/imageAuthorizationPdf";

// Abas clínicas pesadas são baixadas somente quando necessárias.
const ClinicalEvolutionSection = dynamic(() => import("@/components/patients/ClinicalEvolutionSection"));
const PatientTreatmentPlanSection = dynamic(() => import("@/components/patients/PatientTreatmentPlanSection"));
const PatientSafetySection = dynamic(() => import("@/components/patients/PatientSafetySection"));
const PatientPostCareSection = dynamic(() => import("@/components/patients/PatientPostCareSection"));


function answerText(value: any) {
  if (value === true) return "Sim";
  if (value === false) return "Não";
  if (value === null || value === undefined || value === "") return "—";
  return String(value);
}

function buildAnamneseRows(anamnesis: any) {
  return [
    ["Qual motivo te trouxe até essa consulta?", anamnesis?.mainComplaint],
    ["Qual a sua profissão?", anamnesis?.profession],
    ["Se expõe ao sol sem uso do filtro solar?", anamnesis?.sunExposure],
    ["Já realizou algum procedimento estético antes? Qual e há quanto tempo?", anamnesis?.previousAestheticProcedures || [anamnesis?.previousFillers, anamnesis?.previousBotox].filter(Boolean).join(" • ")],
    ["Já tomou Roacutan? Há quanto tempo?", [answerText(Boolean(anamnesis?.takingRoacutan)), anamnesis?.roacutanDetails].filter((v) => v && v !== "—").join(" — ")],
    ["Está tomando algum medicamento ou suplementação?", anamnesis?.medications],
    ["Possui alguma alergia?", anamnesis?.allergies],
    ["Possui alergia a albumina (ovo) ou frutos do mar?", [anamnesis?.allergicToEgg ? "Ovo/albumina" : "", anamnesis?.allergicToSeafood].filter(Boolean).join(" • ")],
    ["Já levou anestesia de dentista?", anamnesis?.dentalAnesthesia],
    ["Teve alguma reação à anestesia do dentista?", anamnesis?.dentalAnesthesiaReaction],
    ["Já teve alguma reação indesejada a algum procedimento?", anamnesis?.procedureReaction],
    ["Tem tendência a cicatriz ou a queloide?", anamnesis?.keloidTendency],
    ["Possui alguma condição de saúde física, psíquica ou emocional?", anamnesis?.diseases],
    ["Possui herpes?", anamnesis?.hasHerpes],
    ["Fumante?", anamnesis?.smoker],
    ["Pressão", anamnesis?.bloodPressure],
    ["Ingere uma boa quantidade de água durante o dia?", anamnesis?.waterIntake],
    ["Está grávida ou amamentando?", anamnesis?.pregnantOrNursing],
    ["Faz exercícios físicos?", anamnesis?.exercises],
    ["Tem cuidados com a pele em casa? O que usa?", anamnesis?.skinCareRoutine],
    ["Passou ou pretende passar por processo de emagrecimento com perda maior de 5kg?", anamnesis?.weightLoss],
    ["Já fez ou pretende passar por alguma cirurgia?", anamnesis?.surgeries || anamnesis?.intendsSurgery],
    ["Tomou vacina nos últimos 30 dias?", anamnesis?.recentTreatmentOrVaccine],
    ["Possui doença autoimune?", anamnesis?.hasAutoimmuneDisease],
    ["Tem histórico de câncer?", anamnesis?.cancerHistory],
    ["Possui diabetes?", anamnesis?.hasDiabetes],
    ["Usa anticoagulantes ou medicamentos que afinam o sangue?", anamnesis?.usesAnticoagulant],
    ["Usa aspirina/AAS com frequência?", anamnesis?.usesAspirin],
    ["Possui trombose ou algum problema de circulação?", anamnesis?.circulationProblems],
    ["Possui implantes permanentes? (PMMA, silicone, hidrogel)", anamnesis?.permanentImplants],
  ];
}

export default function PatientDetailPage() {
  const currentUser = useCurrentUser();
  const { id } = useParams();
  const router = useRouter();
  
  // ESTADOS
  const [activeTab, setActiveTab] = useState("GERAL");
  const [hasSignedContract, setHasSignedContract] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [patient, setPatient] = useState<any>(null);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [sales, setSales] = useState<any[]>([]);
  const [contracts, setContracts] = useState<any[]>([]);
  const [deletingContractId, setDeletingContractId] = useState<string | null>(null);
  const [imageAuthorizations, setImageAuthorizations] = useState<any[]>([]);
  const [imageAuthorizationBusy, setImageAuthorizationBusy] = useState(false);
  const [timeline, setTimeline] = useState<any[]>([]);
  const [insights, setInsights] = useState<any>(null);
  const [plan, setPlan] = useState<any>(null);
  const [loadedTabs, setLoadedTabs] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  // Carrega primeiro apenas o necessário para a tela inicial. As abas mais
  // pesadas são buscadas sob demanda para o prontuário abrir rapidamente.
  useEffect(() => {
    async function loadInitial() {
      try {
        setLoading(true);
        setLoadError("");

        const [pRes, aRes, iRes] = await Promise.all([
          fetch(`/api/patients/${id}`),
          fetch(`/api/appointments?patientId=${id}`),
          fetch(`/api/patients/${id}/insights`),
        ]);

        const patientData = pRes.ok ? await pRes.json() : null;
        if (!pRes.ok || !patientData?.id) {
          const err = await pRes.json().catch(() => null);
          setLoadError(err?.error || "Não foi possível carregar a paciente. Atualize a página e tente novamente.");
          setPatient(null);
          return;
        }

        setPatient(patientData);
        setAppointments(aRes.ok ? await aRes.json() : []);
        setInsights(iRes.ok ? await iRes.json() : null);
        setLoadedTabs({ GERAL: true });
      } catch (error) {
        console.error("Erro ao carregar prontuário:", error);
        setLoadError("Não foi possível carregar o prontuário.");
      } finally {
        setLoading(false);
      }
    }

    if (id) loadInitial();
  }, [id]);

  useEffect(() => {
    if (!id || loadedTabs[activeTab]) return;

    let cancelled = false;
    async function loadTabData() {
      try {
        if (activeTab === "TIMELINE") {
          const res = await fetch(`/api/patients/${id}/timeline`);
          const data = res.ok ? await res.json() : { timeline: [] };
          if (!cancelled) setTimeline(data.timeline || []);
        } else if (activeTab === "CONTRATOS") {
          const [contractsRes, imageAuthRes] = await Promise.all([
            fetch(`/api/patients/${id}/contracts`),
            fetch(`/api/patients/${id}/image-authorizations`),
          ]);
          if (!cancelled) {
            setContracts(contractsRes.ok ? await contractsRes.json() : []);
            setImageAuthorizations(imageAuthRes.ok ? await imageAuthRes.json() : []);
          }
        } else if (activeTab === "PRONTUARIO") {
          const res = await fetch(`/api/patients/${id}/contracts?summary=1`);
          const summary = res.ok ? await res.json() : [];
          if (!cancelled) setHasSignedContract(Array.isArray(summary) && summary.some((c: any) => c.status === "SIGNED"));
        } else if (activeTab === "FINANCEIRO") {
          const res = await fetch(`/api/sales?patientId=${id}`);
          if (!cancelled) setSales(res.ok ? await res.json() : []);
        }
      } catch (error) {
        console.error(`Erro ao carregar aba ${activeTab}:`, error);
      } finally {
        if (!cancelled) {
          setLoadedTabs((prev) => ({ ...prev, [activeTab]: true }));
        }
      }
    }

    if (["TIMELINE", "CONTRATOS", "PRONTUARIO", "FINANCEIRO"].includes(activeTab)) {
      loadTabData();
    } else {
      setLoadedTabs((prev) => ({ ...prev, [activeTab]: true }));
    }

    return () => { cancelled = true; };
  }, [activeTab, id, loadedTabs]);

  const handleDeleteSale = async (saleId: string) => {
    const confirmDelete = window.confirm("ATENÇÃO: Excluir esta venda também apagará os registros dela do Financeiro da clínica. Deseja continuar?");
    if (!confirmDelete) return;

    try {
      const res = await fetch(`/api/sales/${saleId}`, { method: "DELETE" });
      if (res.ok) {
        setSales(sales.filter(s => s.id !== saleId));
        alert("Venda e transações financeiras excluídas com sucesso!");
      } else {
          alert("Falha ao excluir a venda.")
      }
    } catch (error) {
      console.error("Erro ao deletar", error);
    }
  };

  const handleDeleteContract = async (contract: any) => {
    if (contract?.status === "SIGNED") {
      alert("Este contrato já foi assinado e será preservado no histórico. Se houver alguma correção, gere um novo contrato para a paciente.");
      return;
    }

    const confirmDelete = window.confirm(
      "Excluir este contrato gerado por engano?\n\nSomente o contrato será apagado. A venda, o financeiro, o tratamento, as evoluções e as fotos da paciente permanecerão intactos."
    );
    if (!confirmDelete) return;

    setDeletingContractId(contract.id);
    try {
      const res = await fetch(`/api/patient-contracts/${contract.id}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Não foi possível excluir o contrato.");

      setContracts((current) => current.filter((item) => item.id !== contract.id));
      alert("Contrato excluído com sucesso. Os demais dados da paciente foram preservados.");
    } catch (error) {
      alert(error instanceof Error ? error.message : "Não foi possível excluir o contrato.");
    } finally {
      setDeletingContractId(null);
    }
  };

  // --- WHATSAPP CONTRATOS ---
  const sendWhatsAppContract = (contract: any) => {
    const baseUrl = window.location.origin;
    const link = `${baseUrl}/assinar-contrato/${contract.token}`;
    const phone = patient?.phone ? patient.phone.replace(/\D/g, '') : '';
    const message = `Olá, ${patient?.name}! 🌟\n\nAqui é da *Dra. Mariana Thomaz Carmona*.\nSegue o link seguro para você assinar digitalmente o seu contrato:\n\n${link}`;

    if (phone) {
      window.open(`https://api.whatsapp.com/send?phone=55${phone}&text=${encodeURIComponent(message)}`, '_blank');
    } else {
      window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(message)}`, '_blank');
    }
  };

  const refreshImageAuthorizations = async () => {
    const res = await fetch(`/api/patients/${id}/image-authorizations`, { cache: "no-store" });
    const data = res.ok ? await res.json() : [];
    setImageAuthorizations(Array.isArray(data) ? data : []);
    return Array.isArray(data) ? data : [];
  };

  const createImageAuthorization = async () => {
    setImageAuthorizationBusy(true);
    try {
      const res = await fetch(`/api/patients/${id}/image-authorizations`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Não foi possível gerar a autorização.");
      await refreshImageAuthorizations();
      return data;
    } catch (error) {
      alert(error instanceof Error ? error.message : "Não foi possível gerar a autorização.");
      return null;
    } finally {
      setImageAuthorizationBusy(false);
    }
  };

  const sendWhatsAppImageAuthorization = (authorization: any) => {
    const link = `${window.location.origin}/autorizar-imagem/${authorization.token}`;
    const phone = patient?.phone ? patient.phone.replace(/\D/g, "") : "";
    const firstName = String(patient?.name || "").split(" ")[0] || "";
    const message = `Olá${firstName ? `, ${firstName}` : ""}! 😊\n\nSegue o link seguro para você ler, selecionar e assinar a autorização de uso de imagem e voz:\n\n${link}\n\nA autorização é facultativa e independente do seu atendimento.`;
    const url = phone
      ? `https://api.whatsapp.com/send?phone=55${phone}&text=${encodeURIComponent(message)}`
      : `https://api.whatsapp.com/send?text=${encodeURIComponent(message)}`;
    window.open(url, "_blank");
  };

  const revokeImageAuthorization = async (authorization: any) => {
    if (!window.confirm("Revogar esta autorização? O registro histórico será preservado e o sistema deixará de indicar liberação para novas divulgações.")) return;
    setImageAuthorizationBusy(true);
    try {
      const res = await fetch(`/api/patients/${id}/image-authorizations/${authorization.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "REVOKE", reason: "Revogação solicitada pela paciente" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Não foi possível revogar a autorização.");
      await refreshImageAuthorizations();
      setPatient((current: any) => current ? { ...current, imageAuthorized: Boolean(data?.imageAuthorized) } : current);
    } catch (error) {
      alert(error instanceof Error ? error.message : "Não foi possível revogar a autorização.");
    } finally {
      setImageAuthorizationBusy(false);
    }
  };

  const downloadImageAuthorizationPdf = async (authorization: any) => {
    try {
      await generateImageAuthorizationPdf({
        patient: { name: patient?.name, cpf: patient?.cpf },
        authorization,
      });
    } catch (error) {
      console.error(error);
      alert("Não foi possível gerar o PDF da autorização.");
    }
  };

  const normalizeContractItems = (itemsJson: any, total: number) => {
    if (Array.isArray(itemsJson)) {
      return itemsJson.map((item) => ({
        description: item.description || item.productName || "Procedimento",
        quantity: item.quantity || 1,
        unitPrice: item.unitPrice || item.price || 0,
        total: item.total || item.totalPrice || ((Number(item.unitPrice || item.price || 0)) * Number(item.quantity || 1)),
        observation: item.observation || "",
      }));
    }

    if (itemsJson && typeof itemsJson === "object") {
      return [{
        description: itemsJson.service || itemsJson.description || "Procedimento estético",
        quantity: itemsJson.quantity || 1,
        unitPrice: itemsJson.price || total || 0,
        total: total || itemsJson.price || 0,
        observation: itemsJson.observation || "",
      }];
    }

    return [{
      description: "Procedimento estético",
      quantity: 1,
      unitPrice: total || 0,
      total: total || 0,
      observation: "",
    }];
  };

  const downloadContractPdf = async (contract: any) => {
    try {
      const items = normalizeContractItems(contract.itemsJson, Number(contract.total || 0));
      const contractTotal = Number(contract.total || 0);
      const itemsSubtotal = items.reduce((sum: number, item: any) => sum + Number(item.total || 0), 0);
      const subtotal = Math.max(itemsSubtotal || contractTotal, contractTotal);
      const discount = Math.max(0, subtotal - contractTotal);

      await generateContractPdf({
        filename: `${String(contract.title || "contrato")
          .toLowerCase()
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, "") || "contrato"}-${new Date(contract.createdAt).toISOString().slice(0, 10)}.pdf`,
        title: contract.title || "Contrato de Prestação de Serviços Estéticos",
        patient: {
          name: patient?.name,
          cpf: patient?.cpf,
          rg: patient?.rg,
          phone: patient?.phone,
          birthDate: patient?.birthDate,
          email: patient?.email,
          address: patient?.address,
          addressNumber: patient?.addressNumber,
          addressComplement: patient?.addressComplement,
          neighborhood: patient?.neighborhood,
          city: patient?.city,
          state: patient?.state,
          zipCode: patient?.zipCode,
        },
        clinic: CONTRACTOR_INFO,
        items,
        subtotal,
        discount,
        total: contractTotal || subtotal,
        paymentMethodLabel: "Conforme venda registrada",
        paymentDetails: "Contrato gerado a partir do fechamento da venda.",
        contentHtml: contract.content,
        contractDate: contract.createdAt,
        contractToken: contract.token,
        contractNumber: contract.contractNumber,
        validUntil: contract.validUntil,
        status: contract.status,
        signatureName: contract.signatureName,
        signatureImage: contract.signatureImage,
        signedAt: contract.signedAt,
      });
    } catch (error) {
      console.error("Erro ao gerar PDF do contrato:", error);
      alert("Não foi possível gerar o PDF do contrato.");
    }
  };


  const anamnesis = patient?.anamnesis || {};
  const onlineAnamneseLink = typeof window !== "undefined" && patient?.id ? `${window.location.origin}/anamnese/${patient.id}` : "";
  const anamneseMessage = onlineAnamneseLink
    ? `Olá${patient?.name ? `, ${String(patient.name).split(" ")[0]}` : ""}! Tudo bem? 😊\n\nSegue a sua ficha de anamnese on-line para preencher antes da consulta com a Dra. Mariana:\n\n${onlineAnamneseLink}`
    : "";
  const phoneDigits = String(patient?.phone || "").replace(/\D/g, "");
  const whatsappAnamneseLink = anamneseMessage
    ? `https://api.whatsapp.com/send?${phoneDigits ? `phone=${phoneDigits.startsWith("55") ? phoneDigits : `55${phoneDigits}`}&` : ""}text=${encodeURIComponent(anamneseMessage)}`
    : "";
  const anamneseRows = buildAnamneseRows(anamnesis);
  const anamnesePreenchida = Boolean(anamnesis?.consentSigned || anamnesis?.mainComplaint || anamnesis?.profession);

  if (loading) return (
    <div className="flex items-center justify-center min-h-screen bg-[#F5EFE6]">
      <div className="text-center font-serif italic text-[#641C2C] animate-pulse">Sincronizando prontuário...</div>
    </div>
  );

  if (!patient?.id) return (
    <div className="flex min-h-screen items-center justify-center bg-[#F5EFE6] p-6">
      <div className="max-w-xl rounded-[10px] border border-[#641C2C]/15 bg-brand-surface p-8 text-center shadow-sm">
        <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#641C2C]/70">Prontuário indisponível</p>
        <h1 className="mt-3 font-serif text-3xl text-[#211C1A]">Não foi possível carregar esta paciente</h1>
        <p className="mt-4 text-sm leading-7 text-[#594438]/70">
          {loadError || "Atualize a página. Se o banco estava sendo preparado agora, a próxima tentativa deve carregar normalmente."}
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <button onClick={() => window.location.reload()} className="btn-primary">Atualizar página</button>
          <button onClick={() => router.push("/patients")} className="btn-secondary">Voltar ao CRM</button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F5EFE6] font-sans antialiased text-[#211C1A]">
      
      {/* HEADER FIXO */}
      <div className="bg-white/90 backdrop-blur-md border-b border-[#E8DCCB] px-4 py-4 sm:px-6 lg:px-10 lg:py-5 sticky top-0 z-40 flex justify-between items-center shadow-sm">
        <div className="flex items-center gap-6">
          <button onClick={() => router.push('/patients')} className="p-2 hover:bg-[#F5EFE6] rounded-full transition-all text-[#59443899] hover:text-[#211C1A]">
            <ChevronLeft size={22} />
          </button>
          <div className="h-10 w-px bg-[#E8DCCB]" />
          <div>
            <h1 className="text-2xl font-serif uppercase tracking-widest leading-none flex items-center gap-4">
              {patient?.name}
              <div className="relative">
                <button onClick={() => setIsMenuOpen(!isMenuOpen)} className="p-1 hover:bg-brand-surface-muted rounded-full">
                  <MoreHorizontal size={18} className="text-[#BBB]" />
                </button>
                {isMenuOpen && (
                  <div className="absolute left-0 mt-2 w-48 bg-brand-surface border border-[#E8DCCB] rounded-sm shadow-xl z-20 animate-in fade-in zoom-in duration-200">
                    <button onClick={() => router.push(`/patients/${id}/edit`)} className="flex items-center gap-3 w-full px-4 py-3 text-[10px] font-bold uppercase hover:bg-[#F5EFE6]">
                      <Edit3 size={14} /> Editar Dados
                    </button>
                  </div>
                )}
              </div>
            </h1>
            <p className="text-[9px] font-bold text-[#641C2C] uppercase tracking-[0.2em] mt-1.5">
              {patient?.crmStatus || insights?.status || "Novo Lead • Em Avaliação"}
            </p>
          </div>
        </div>
      </div>

      {/* SUB-NAVEGAÇÃO */}
      <div className="px-4 sm:px-6 lg:px-10 mt-8 border-b border-[#E8DCCB] overflow-x-auto">
        <div className="flex min-w-max gap-6 lg:gap-12">
          {[
            { id: "GERAL", label: "Informações", icon: <User size={14}/> },
            { id: "TIMELINE", label: "Timeline", icon: <Clock3 size={14}/> },
            { id: "PRONTUARIO", label: "Evolução & Fotos", icon: <FileText size={14}/> },
            { id: "SEGURANCA", label: "Segurança", icon: <ShieldCheck size={14}/> },
            { id: "PLANO", label: "Plano de Tratamento", icon: <Layout size={14}/> },
            { id: "WHATSAPP", label: "Pós & WhatsApp", icon: <MessageCircle size={14}/> },
            { id: "CONTRATOS", label: "Contratos", icon: <PenTool size={14}/> },
            ...(currentUser.isAdmin ? [{ id: "FINANCEIRO", label: "Financeiro", icon: <DollarSign size={14}/> }] : []),
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`pb-4 text-[10px] font-bold uppercase tracking-[0.2em] flex items-center gap-2 transition-all relative ${
                activeTab === tab.id ? 'text-[#641C2C]' : 'text-[#59443899] hover:text-[#211C1A]'
              }`}
            >
              {tab.icon} {tab.label}
              {activeTab === tab.id && <div className="absolute bottom-0 left-0 w-full h-0.5 bg-[#641C2C]" />}
            </button>
          ))}
        </div>
      </div>

      <div className="px-4 py-8 sm:px-6 lg:px-10 lg:py-10 max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-8 lg:gap-12">
        
        <main className="min-h-[60vh]">
          {/* ABA INFORMAÇÕES */}
          {activeTab === "GERAL" && (
              <div className="animate-in fade-in slide-in-from-bottom-2 duration-700">
                <div className="bg-brand-surface border border-brand-champagne/70 p-10 rounded-sm shadow-sm grid grid-cols-3 gap-y-10">
                   <DataField label="WhatsApp" value={patient?.phone} highlight />
                   <DataField label="E-mail" value={patient?.email} />
                   <DataField label="Nascimento" value={patient?.birthDate ? new Date(patient.birthDate).toLocaleDateString('pt-BR') : "—"} />
                   <DataField label="Origem" value={patient?.crmSource || "—"} />
                   <DataField label="Indicação" value={patient?.referralName || "—"} />
                   <DataField label="Status CRM" value={patient?.crmStatus || "Novo Lead"} highlight />
                   <DataField label="Imagem autorizada" value={patient?.imageAuthorized ? "Sim" : "Não"} />
                </div>
                

                <div className="mt-8 bg-brand-surface border border-brand-champagne/70 rounded-sm shadow-sm p-8">
                  <div className="flex flex-col gap-5 xl:flex-row xl:items-start xl:justify-between">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.28em] text-[#641C2C]">Ficha de anamnese</p>
                      <h3 className="mt-2 font-serif text-2xl text-[#211C1A]">
                        {anamnesePreenchida ? "Anamnese salva na ficha" : "Anamnese pendente"}
                      </h3>
                      <p className="mt-2 max-w-2xl text-[13px] leading-6 text-[#594438]/70">
                        Envie a ficha on-line para a paciente preencher antes da sessão. Assim que ela salvar, as respostas ficam registradas aqui na ficha dela.
                      </p>
                    </div>

                    <div className="flex flex-col gap-2 sm:flex-row xl:flex-col">
                      {whatsappAnamneseLink && (
                        <a href={whatsappAnamneseLink} target="_blank" rel="noreferrer" className="inline-flex items-center justify-center rounded-xl bg-[#641C2C] px-5 py-3 text-[10px] font-bold uppercase tracking-[0.18em] text-white shadow-sm">
                          Enviar pelo WhatsApp
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (!onlineAnamneseLink) return;
                          navigator.clipboard?.writeText(onlineAnamneseLink);
                          alert("Link da anamnese copiado.");
                        }}
                        className="inline-flex items-center justify-center rounded-xl border border-[#641C2C]/20 bg-[#F5EFE6] px-5 py-3 text-[10px] font-bold uppercase tracking-[0.18em] text-[#641C2C]"
                      >
                        Copiar link
                      </button>
                      <Link href={`/patients/${patient.id}/edit`} className="inline-flex items-center justify-center rounded-xl border border-[#E8DCCB] bg-brand-surface px-5 py-3 text-[10px] font-bold uppercase tracking-[0.18em] text-[#594438]">
                        Editar ficha
                      </Link>
                    </div>
                  </div>

                  <div className="mt-8 grid gap-3 md:grid-cols-2">
                    {anamneseRows.slice(0, 12).map(([question, value]) => (
                      <div key={question} className="rounded-md border border-[#F0E6D8] bg-[#FDFBF7] p-4">
                        <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-[#641C2C]/65">{question}</p>
                        <p className="mt-2 text-[13px] leading-5 text-[#211C1A]">{answerText(value)}</p>
                      </div>
                    ))}
                  </div>

                  {anamneseRows.length > 12 && (
                    <details className="mt-4 rounded-md border border-dashed border-[#641C2C]/20 bg-[#F5EFE6]/60 p-4">
                      <summary className="cursor-pointer text-[10px] font-bold uppercase tracking-[0.22em] text-[#641C2C]">Ver anamnese completa</summary>
                      <div className="mt-4 grid gap-3 md:grid-cols-2">
                        {anamneseRows.slice(12).map(([question, value]) => (
                          <div key={question} className="rounded-md border border-[#F0E6D8] bg-brand-surface p-4">
                            <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-[#641C2C]/65">{question}</p>
                            <p className="mt-2 text-[13px] leading-5 text-[#211C1A]">{answerText(value)}</p>
                          </div>
                        ))}
                      </div>
                    </details>
                  )}
                </div>

                <h3 className="text-[11px] font-bold uppercase tracking-[0.4em] text-[#59443899] mt-16 mb-8 flex items-center gap-3">
                  <Calendar size={14} /> Histórico de Visitas
                </h3>
                <div className="bg-brand-surface border border-brand-champagne/70 rounded-sm shadow-sm overflow-hidden">
                   <table className="w-full text-left">
                      <thead className="bg-[#F8F3EC] border-b border-[#F0F0F0] text-[9px] font-bold uppercase text-[#BBB] tracking-widest">
                         <tr><th className="px-8 py-4">Data</th><th className="px-8 py-4">Procedimento</th><th className="px-8 py-4 text-right">Valor</th></tr>
                      </thead>
                      <tbody className="text-[12px] divide-y divide-[#F9F9F9]">
                         {appointments.map(app => (
                           <tr key={app.id} className="hover:bg-[#F5EFE6]">
                             <td className="px-8 py-4">{new Date(app.date).toLocaleDateString()}</td>
                             <td className="px-8 py-4 font-bold">{app.procedureName || "Consulta"}</td>
                             <td className="px-8 py-4 text-right font-serif">R$ {app.price?.toLocaleString('pt-BR')}</td>
                           </tr>
                         ))}
                      </tbody>
                   </table>
                </div>
              </div>
          )}


          {/* ABA TIMELINE DO PACIENTE */}
          {activeTab === "TIMELINE" && (
            <div className="bg-brand-surface border border-brand-champagne/70 p-10 rounded-sm shadow-sm animate-in fade-in duration-500">
              <h3 className="font-serif text-xl uppercase tracking-widest mb-8">Timeline da Paciente</h3>
              <div className="space-y-5">
                {timeline.length === 0 ? (
                  <div className="rounded-[10px] border border-dashed border-[#641C2C]/20 bg-[#F5EFE6]/60 p-10 text-center text-sm text-[#594438]/60">Nenhum evento registrado ainda.</div>
                ) : timeline.slice(0, 40).map((item: any, index: number) => (
                  <div key={`${item.type}-${item.date}-${index}`} className="relative flex gap-5 border-l border-[#641C2C]/20 pl-6 pb-5 last:pb-0">
                    <div className="absolute -left-2 top-0 h-4 w-4 rounded-full bg-[#641C2C] border-2 border-[#F5EFE6]" />
                    <div className="flex-1 rounded-md border border-brand-champagne/70 bg-[#F5EFE6]/60 p-4">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-[#641C2C]">{item.type}</p>
                          <p className="mt-1 text-sm font-bold text-[#211C1A]">{item.title}</p>
                          <p className="mt-1 text-[12px] text-[#594438]/70">{item.detail}</p>
                        </div>
                        <span className="text-[11px] text-[#594438]/55">{new Date(item.date).toLocaleDateString("pt-BR")}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ABA PRONTUÁRIO COM ASSINATURA AUTOMÁTICA */}
          {activeTab === "PRONTUARIO" && patient?.id && (
              <div className="animate-in fade-in duration-500">
                <ClinicalEvolutionSection 
                  patient={{ id: patient.id, name: patient.name || "Paciente", phone: patient.phone }} 
                  contractSignature={hasSignedContract || contracts.some(c => c.status === "SIGNED") ? "signed" : null}
                />
              </div>
          )}
          
          {/* ABA SEGURANÇA */}
          {activeTab === "SEGURANCA" && patient?.id && (
            <PatientSafetySection patientId={patient.id} />
          )}

          {/* ABA PLANO DE TRATAMENTO */}
          {activeTab === "PLANO" && patient?.id && (
            <PatientTreatmentPlanSection patientId={patient.id} />
          )}

          {/* ABA WHATSAPP E PÓS */}
          {activeTab === "WHATSAPP" && patient?.id && (
            <PatientPostCareSection patient={{ id: patient.id, name: patient.name || "Paciente", phone: patient.phone }} />
          )}

          {/* ABA PROTOCOLO LEGADO */}
          {false && activeTab === "PLANO" && (
            <div className="bg-brand-surface border border-brand-champagne/70 p-10 rounded-sm shadow-sm animate-in fade-in duration-500">
               <h3 className="font-serif text-xl uppercase tracking-widest mb-6">
                 {plan ? `Protocolo: ${plan.treatmentName}` : "Nenhum Plano Ativo"}
               </h3>
               {plan ? (
                 <div className="grid grid-cols-2 gap-10">
                    <div className="border-l-2 border-[#641C2C] pl-6">
                      <p className="text-[10px] font-bold text-[#641C2C] uppercase tracking-widest mb-1">Sessões</p>
                      <p className="text-lg font-bold">{plan.totalSessions} contratadas</p>
                    </div>
                    <div className="border-l-2 border-[#641C2C] pl-6">
                      <p className="text-[10px] font-bold text-[#641C2C] uppercase tracking-widest mb-1">Status</p>
                      <p className="text-sm font-bold uppercase text-emerald-600">{plan.status}</p>
                    </div>
                 </div>
               ) : (
                 <p className="text-sm text-brand-taupe italic font-serif">Aguardando fechamento de novo protocolo clínico.</p>
               )}
            </div>
          )}

          {/* ABA CONTRATOS */}
          {activeTab === "CONTRATOS" && (
            <div className="space-y-6 animate-in fade-in duration-500 font-sans">
              <section className="bg-brand-surface border border-brand-champagne/70 p-6 md:p-10 rounded-sm shadow-sm">
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between mb-7">
                  <div>
                    <div className="flex items-center gap-2 text-[#641C2C]"><Camera size={16}/><span className="text-[9px] font-bold uppercase tracking-[0.2em]">Documento independente</span></div>
                    <h3 className="font-serif text-xl uppercase tracking-widest mt-2">Autorização de Uso de Imagem e Voz</h3>
                    <p className="mt-2 max-w-2xl text-xs leading-relaxed text-[#64748B]">Disponível para todas as pacientes, independentemente de compra ou contrato. Fotos clínicas do prontuário não significam autorização para divulgação.</p>
                  </div>
                  <button
                    type="button"
                    disabled={imageAuthorizationBusy}
                    onClick={createImageAuthorization}
                    className="shrink-0 inline-flex items-center justify-center gap-2 bg-[#211C1A] px-4 py-3 text-[9px] font-bold uppercase tracking-widest text-white hover:bg-[#641C2C] disabled:opacity-50"
                  >
                    <PlusCircle size={14}/> Gerar autorização
                  </button>
                </div>

                {imageAuthorizations.length > 0 ? (
                  <div className="space-y-3">
                    {imageAuthorizations.map((authorization) => {
                      const contentLabels: Record<string, string> = {
                        photos: "Fotografias", before_after: "Antes e depois", videos: "Vídeos", identifiable_face: "Rosto identificável", non_identifiable: "Sem exposição intencional da identidade", voice_testimonial: "Voz/depoimento"
                      };
                      const channelLabels: Record<string, string> = {
                        social_site: "Redes sociais/site", educational_portfolio: "Educativo/institucional/portfólio", sponsored_ads: "Anúncios patrocinados"
                      };
                      const selectedContent = Array.isArray(authorization.contentTypesJson) ? authorization.contentTypesJson.map((key: string) => contentLabels[key] || key) : [];
                      const selectedChannels = Array.isArray(authorization.channelsJson) ? authorization.channelsJson.map((key: string) => channelLabels[key] || key) : [];
                      return (
                        <div key={authorization.id} className="border border-[#ECE7DD] bg-[#F8F3EC] p-4 md:p-5">
                          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                            <div className="min-w-0">
                              <p className="text-[9px] font-bold uppercase tracking-widest text-brand-taupe">{new Date(authorization.createdAt).toLocaleDateString("pt-BR")}</p>
                              <div className="mt-1 flex flex-wrap items-center gap-2">
                                <p className="text-sm font-bold text-[#211C1A]">Autorização de imagem e voz</p>
                                {authorization.status === "SIGNED" && <span className="rounded bg-emerald-50 px-2 py-1 text-[9px] font-bold uppercase text-emerald-700">✓ Autorizado</span>}
                                {authorization.status === "PENDING" && <span className="rounded bg-amber-50 px-2 py-1 text-[9px] font-bold uppercase text-amber-700">⏳ Pendente</span>}
                                {authorization.status === "REVOKED" && <span className="rounded bg-red-50 px-2 py-1 text-[9px] font-bold uppercase text-red-700">Revogado</span>}
                                {authorization.status === "CANCELED" && <span className="rounded bg-brand-surface-muted px-2 py-1 text-[9px] font-bold uppercase text-brand-text">Cancelado</span>}
                              </div>
                              {authorization.status === "SIGNED" && (
                                <div className="mt-2 max-w-2xl text-[10px] leading-relaxed text-[#64748B]">
                                  <div><strong>Conteúdo:</strong> {selectedContent.join(" • ") || "—"}</div>
                                  <div><strong>Canais:</strong> {selectedChannels.join(" • ") || "—"}</div>
                                  {authorization.signedAt && <div><strong>Assinado em:</strong> {new Date(authorization.signedAt).toLocaleString("pt-BR")}</div>}
                                </div>
                              )}
                              {authorization.status === "REVOKED" && authorization.revokedAt && <p className="mt-2 text-[10px] text-red-600">Revogado em {new Date(authorization.revokedAt).toLocaleString("pt-BR")}. Histórico preservado.</p>}
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <button onClick={() => downloadImageAuthorizationPdf(authorization)} className="inline-flex items-center gap-1.5 border border-[#C8A35F] bg-brand-surface px-3 py-2 text-[9px] font-bold uppercase tracking-widest text-[#641C2C]"><FileText size={12}/> PDF</button>
                              {authorization.status === "PENDING" && <button onClick={() => sendWhatsAppImageAuthorization(authorization)} className="inline-flex items-center gap-1.5 border border-emerald-200 bg-emerald-50 px-3 py-2 text-[9px] font-bold uppercase tracking-widest text-emerald-700"><MessageCircle size={12}/> Enviar WhatsApp</button>}
                              {authorization.status === "SIGNED" && <button disabled={imageAuthorizationBusy} onClick={() => revokeImageAuthorization(authorization)} className="inline-flex items-center gap-1.5 border border-red-200 bg-red-50 px-3 py-2 text-[9px] font-bold uppercase tracking-widest text-red-700 disabled:opacity-50"><Ban size={12}/> Revogar</button>}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="border border-dashed border-[#D8C4AD] bg-[#F8F3EC] p-6 text-center text-sm text-[#64748B]">Ainda não existe autorização de divulgação para esta paciente. O atendimento e os registros clínicos podem continuar normalmente.</div>
                )}
              </section>

              <section className="bg-brand-surface border border-brand-champagne/70 p-6 md:p-10 rounded-sm shadow-sm">
                <h3 className="font-serif text-xl uppercase tracking-widest mb-8">Contratos de Prestação de Serviços</h3>
                <div className="space-y-4">
                  {contracts.length > 0 ? contracts.map(c => (
                    <div key={c.id} className="flex flex-col gap-3 md:flex-row md:justify-between md:items-center border-b pb-4 group">
                      <div>
                        <p className="text-[10px] font-bold text-brand-taupe uppercase">{new Date(c.createdAt).toLocaleDateString()}</p>
                        <p className="text-sm font-bold text-[#211C1A]">{c.title}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-right">
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded">
                            {c.status === "SIGNED" ? <span className="text-emerald-600 bg-emerald-50 px-3 py-1 rounded">✅ Assinado</span> : <span className="text-amber-600 bg-amber-50 px-3 py-1 rounded">⏳ Pendente</span>}
                          </p>
                        </div>
                        <button onClick={() => downloadContractPdf(c)} className="text-[9px] border border-[#C8A35F] bg-[#F8F3EC] text-[#641C2C] px-4 py-2 rounded font-bold uppercase tracking-widest hover:bg-[#F5EFE6] transition-colors flex items-center gap-2 shadow-sm"><FileText size={12}/> PDF</button>
                        {c.status !== "SIGNED" && <button onClick={() => sendWhatsAppContract(c)} className="text-[9px] border border-emerald-200 bg-emerald-50 text-emerald-700 px-4 py-2 rounded font-bold uppercase tracking-widest hover:bg-emerald-100 transition-colors flex items-center gap-2 shadow-sm"><FileText size={12}/> Enviar WhatsApp</button>}
                        {c.status !== "SIGNED" && (
                          <button
                            onClick={() => handleDeleteContract(c)}
                            disabled={deletingContractId === c.id}
                            title="Excluir somente este contrato"
                            className="text-[9px] border border-red-200 bg-red-50 text-red-700 px-3 py-2 rounded font-bold uppercase tracking-widest hover:bg-red-100 transition-colors flex items-center gap-2 shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <Trash2 size={12}/> {deletingContractId === c.id ? "Excluindo..." : "Excluir"}
                          </button>
                        )}
                        {c.status === "SIGNED" && c.signatureImage && <img src={c.signatureImage} alt="Visto" className="h-8 object-contain" />}
                      </div>
                    </div>
                  )) : <p className="text-sm text-brand-taupe italic">Nenhum contrato de prestação de serviços encontrado.</p>}
                </div>
              </section>
            </div>
          )}

          {/* ABA FINANCEIRO */}
          {activeTab === "FINANCEIRO" && currentUser.isAdmin && (
            <div className="bg-brand-surface border border-brand-champagne/70 p-10 rounded-sm shadow-sm animate-in fade-in duration-500 font-sans">
               <h3 className="font-serif text-xl uppercase tracking-widest mb-8">Fluxo Financeiro do Paciente</h3>
               <div className="space-y-4">
                 {sales.length > 0 ? sales.map(s => (
                   <div key={s.id} className="flex justify-between items-center border-b pb-4 group">
                     <div>
                       <p className="text-[10px] font-bold text-brand-taupe uppercase">{new Date(s.createdAt).toLocaleDateString()}</p>
                       <p className="text-sm font-bold text-[#211C1A]">{s.service?.name || "Venda Registrada"}</p>
                     </div>
                     <div className="flex items-center gap-6 text-right">
                        <div>
                          <p className="font-serif text-lg text-[#211C1A]">R$ {s.finalPrice?.toLocaleString('pt-BR')}</p>
                          <p className="text-[8px] font-bold text-[#641C2C] uppercase">Venda Concluída</p>
                        </div>
                        {currentUser.isAdmin && <button 
                          onClick={() => handleDeleteSale(s.id)}
                          className="text-brand-taupe hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all"
                        >
                          <Trash2 size={16} />
                        </button>}
                     </div>
                   </div>
                 )) : (
                   <p className="text-sm text-brand-taupe italic">Nenhum registro de venda encontrado para este CPF.</p>
                 )}
               </div>
            </div>
          )}
        </main>

        {/* SIDEBAR DE INSIGHTS */}
        <aside className="space-y-6">
           <div className="bg-brand-surface border border-brand-champagne/70 p-8 shadow-lg rounded-sm sticky top-32 transition-all">
              <h4 className="text-[12px] font-serif uppercase tracking-widest mb-8 border-b border-[#F0F0F0] pb-4 flex justify-between items-center">
                Insight Clínico 
                <div className={`w-2 h-2 rounded-full ${appointments.length > 0 ? 'bg-emerald-500 animate-pulse' : 'bg-brand-champagne/50'}`} />
              </h4>
              
              <div className="space-y-8">
                 <SummaryBox label="Total de Visitas" value={appointments.length.toString()} />
                 <SummaryBox label="Score de Fidelidade" value={appointments.length > 2 ? "ALTO" : "BAIXO"} highlight={appointments.length > 2} />
                 
                 <div className="mt-10 bg-[#F5EFE6] p-5 border border-[#E8DCCB] rounded-sm relative">
                    <div className="absolute -top-3 left-4 bg-[#641C2C] text-white px-2 py-0.5 text-[7px] font-semibold uppercase tracking-widest">Atenção</div>
                    <p className="text-[11px] leading-relaxed italic text-[#60759B]">
                       “{patient?.notes || "Nenhuma observação crítica registrada no sistema."}”
                    </p>
                 </div>
              </div>
           </div>
        </aside>

      </div>
    </div>
  );
}

// COMPONENTES AUXILIARES
function DataField({ label, value, highlight }: any) {
  return (
    <div>
      <p className="text-[8px] font-bold text-[#BBB] uppercase tracking-[0.2em] mb-1.5">{label}</p>
      <p className={`text-[13px] ${highlight ? 'text-[#641C2C] font-bold' : 'text-[#211C1A]'}`}>{value || "—"}</p>
    </div>
  );
}

function SummaryBox({ label, value, highlight }: any) {
  return (
    <div className="flex justify-between items-end border-b border-[#F9F9F9] pb-4">
       <span className="text-[9px] font-bold text-[#59443899] uppercase tracking-widest">{label}</span>
       <span className={`text-[12px] font-bold ${highlight ? 'text-emerald-600' : 'text-[#211C1A]'}`}>{value}</span>
    </div>
  );
}