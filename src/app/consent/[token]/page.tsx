"use client";

import { ptLabel } from "@/lib/labels";
import { useEffect, useState } from "react";

type ConsentDocument = {
  title: string;
  content: string;
  treatmentName: string;
  status: "PENDING" | "SIGNED" | "CANCELED";
  patient: {
    name: string;
  };
};

export default function ConsentPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const [doc, setDoc] = useState<ConsentDocument | null>(null);
  const [token, setToken] = useState("");
  const [signatureName, setSignatureName] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function run() {
      const resolved = await params;
      setToken(resolved.token);

      const res = await fetch(`/api/public/consent/${resolved.token}`, {
        cache: "no-store",
      });

      if (!res.ok) return;
      const data = await res.json();
      setDoc(data);
    }

    run();
  }, [params]);

  async function handleSign() {
    if (!token || !signatureName.trim()) return;

    setSaving(true);
    try {
      const res = await fetch(`/api/public/consent/${token}/sign`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          signatureName,
        }),
      });

      if (!res.ok) return;

      const updated = await fetch(`/api/public/consent/${token}`, {
        cache: "no-store",
      });
      const data = await updated.json();
      setDoc(data);
    } finally {
      setSaving(false);
    }
  }

  if (!doc) {
    return <div className="min-h-screen bg-brand-background p-5 sm:p-8 lg:p-10">Carregando...</div>;
  }

  return (
    <div className="min-h-screen bg-brand-background px-6 py-12">
      <div className="mx-auto max-w-4xl border border-brand-champagne/70 bg-brand-surface p-8 md:p-5 sm:p-8 lg:p-10">
        <p className="micro-label text-brand-primary">
          Mariana Thomaz Carmona
        </p>

        <h1
          className="mt-3 text-[34px] leading-tight text-brand-strong"
          style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
        >
          {doc.title}
        </h1>

        <div className="mt-6 grid gap-3 border border-brand-champagne/70 bg-brand-surface p-4 text-sm text-brand-strong">
          <div>
            <strong>Paciente:</strong> {doc.patient.name}
          </div>
          <div>
            <strong>Tratamento:</strong> {doc.treatmentName}
          </div>
          <div>
            <strong>Situação:</strong> {ptLabel(doc.status)}
          </div>
        </div>

        <div className="mt-8 whitespace-pre-line text-[14px] leading-8 text-brand-strong">
          {doc.content}
        </div>

        {doc.status !== "SIGNED" ? (
          <div className="mt-10 border border-brand-champagne/70 bg-brand-surface p-5">
            <label className="mb-2 block text-sm font-medium text-brand-strong">
              Nome para assinatura
            </label>
            <input
              value={signatureName}
              onChange={(e) => setSignatureName(e.target.value)}
              className="h-11 w-full border border-brand-champagne/70 px-3 outline-none"
            />

            <button
              type="button"
              onClick={handleSign}
              disabled={saving}
              className="mt-4 h-11 bg-brand-strong px-5 text-sm font-semibold text-white disabled:opacity-60"
            >
              {saving ? "Assinando..." : "Assinar documento"}
            </button>
          </div>
        ) : (
          <div className="mt-10 border border-brand-success/25 bg-brand-success/10 p-5 text-brand-success">
            Documento assinado com sucesso.
          </div>
        )}
      </div>
    </div>
  );
}