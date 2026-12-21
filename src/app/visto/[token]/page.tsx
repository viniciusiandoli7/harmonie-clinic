"use client";

import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import SignatureCanvas from "react-signature-canvas";
import { CheckCircle2, Eraser, Loader2, ShieldCheck } from "lucide-react";

type EvolutionInfo = {
  patientFirstName: string;
  treatmentName: string;
  sessionDate: string;
  description: string;
  used: string | null;
  signedAt: string | null;
};

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
}

export default function EvolutionAcknowledgementPage() {
  const params = useParams<{ token: string }>();
  const token = String(params?.token || "");
  const sigRef = useRef<SignatureCanvas>(null);

  const [info, setInfo] = useState<EvolutionInfo | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/public/evolution-sign/${encodeURIComponent(token)}`, { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (cancelled) return;
        if (!res.ok) setError(data?.error || "Link inválido ou expirado.");
        else setInfo(data);
      })
      .catch(() => !cancelled && setError("Não foi possível abrir o link. Verifique sua conexão."))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [token]);

  async function confirm() {
    if (!sigRef.current || sigRef.current.isEmpty()) {
      alert("Desenhe seu visto/assinatura no quadro antes de confirmar.");
      return;
    }
    setSaving(true);
    try {
      const signatureImage = sigRef.current.getTrimmedCanvas().toDataURL("image/png");
      const res = await fetch(`/api/public/evolution-sign/${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ signatureImage }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || "Não foi possível registrar o visto.");
      setDone(true);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Não foi possível registrar o visto.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="min-h-screen bg-brand-background px-4 py-10 text-brand-strong">
      <div className="mx-auto max-w-lg">
        <p className="micro-label text-center text-brand-primary">Mariana Thomaz Carmona</p>
        <h1 className="mt-2 text-center font-serif text-3xl">Visto da evolução</h1>

        <div className="mt-8 rounded-md border border-brand-champagne/70 bg-brand-surface p-6 shadow-sm">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-10 text-sm text-brand-text/70">
              <Loader2 className="animate-spin" size={16} /> Carregando...
            </div>
          ) : error ? (
            <p className="py-8 text-center text-sm text-brand-primary">{error}</p>
          ) : done || info?.signedAt ? (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <CheckCircle2 className="text-brand-success" size={40} />
              <p className="font-semibold">Visto registrado. Obrigada{info?.patientFirstName ? `, ${info.patientFirstName}` : ""}!</p>
              <p className="text-xs text-brand-text/70">Você já pode fechar esta página.</p>
            </div>
          ) : info ? (
            <>
              <p className="text-sm">
                Olá{info.patientFirstName ? `, ${info.patientFirstName}` : ""}! Confira o registro do seu atendimento e dê o seu visto abaixo.
              </p>
              <dl className="mt-5 space-y-3 rounded-sm bg-brand-surface p-4 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-brand-text/70">Tratamento</dt>
                  <dd className="text-right font-semibold">{info.treatmentName}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-brand-text/70">Data</dt>
                  <dd className="font-semibold">{formatDate(info.sessionDate)}</dd>
                </div>
                {info.used && (
                  <div className="flex justify-between gap-4">
                    <dt className="text-brand-text/70">Utilizado</dt>
                    <dd className="font-semibold">{info.used}</dd>
                  </div>
                )}
                {info.description && <p className="whitespace-pre-line border-t border-brand-champagne/70 pt-3 text-[13px] leading-relaxed">{info.description}</p>}
              </dl>

              <p className="micro-label mt-6 text-brand-text/70">Seu visto</p>
              <div className="mt-2 overflow-hidden rounded-sm border-2 border-dashed border-brand-champagne bg-brand-surface">
                <SignatureCanvas ref={sigRef} penColor="#211C1A" canvasProps={{ className: "h-48 w-full touch-none" }} />
              </div>
              <div className="mt-4 flex gap-3">
                <button type="button" onClick={() => sigRef.current?.clear()} className="flex items-center gap-2 rounded-sm border border-brand-champagne px-4 py-3 text-xs font-semibold text-brand-text">
                  <Eraser size={14} /> Limpar
                </button>
                <button type="button" disabled={saving} onClick={confirm} className="flex flex-1 items-center justify-center gap-2 rounded-sm bg-brand-primary px-4 py-3 text-xs font-semibold text-white disabled:opacity-60">
                  {saving ? <Loader2 className="animate-spin" size={14} /> : <CheckCircle2 size={14} />} Confirmar visto
                </button>
              </div>
              <p className="mt-4 flex items-center gap-1.5 text-[11px] text-brand-text/60">
                <ShieldCheck size={12} /> Seu visto fica registrado com data e hora no prontuário.
              </p>
            </>
          ) : null}
        </div>
      </div>
    </main>
  );
}
