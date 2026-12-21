"use client";

import { useState, useRef } from "react";
import { useParams } from "next/navigation";
import SignatureCanvas from "react-signature-canvas";
import { CheckCircle, Eraser, ShieldCheck } from "lucide-react";

export default function SignDocumentPage() {
  const { token } = useParams(); // Esse token será o ID secreto da sessão
  const sigCanvas = useRef<SignatureCanvas>(null);
  
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleClear = () => {
    sigCanvas.current?.clear();
  };

  const handleSave = async () => {
    if (sigCanvas.current?.isEmpty()) {
      alert("Por favor, assine no quadro em branco antes de confirmar.");
      return;
    }

    setLoading(true);
    // Transforma o desenho no celular em um link/texto
    const signatureBase64 = sigCanvas.current?.getTrimmedCanvas().toDataURL("image/png");

    try {
      // Envia a assinatura para o nosso backend salvar na sessão correta
      const res = await fetch(`/api/evolution-sessions/${token}/sign`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ signatureImage: signatureBase64 }),
      });

      if (!res.ok) throw new Error("Erro ao salvar assinatura");

      setSuccess(true);
    } catch (error) {
      console.error(error);
      alert("Erro ao enviar a assinatura. Verifique sua conexão e tente novamente.");
    } finally {
      setLoading(false);
    }
  };

  // TELA DE SUCESSO (O que o paciente vê após assinar)
  if (success) {
    return (
      <div className="min-h-screen bg-brand-background flex flex-col items-center justify-center p-6 text-center font-sans">
        <div className="w-20 h-20 bg-brand-success/15 text-brand-success rounded-full flex items-center justify-center mb-6 shadow-sm animate-in zoom-in duration-500">
          <CheckCircle size={40} />
        </div>
        <h1 className="text-3xl font-serif text-brand-strong mb-2">Assinatura Concluída!</h1>
        <p className="text-brand-taupe text-sm max-w-xs leading-relaxed mb-8">
          Seu documento foi assinado digitalmente com sucesso e já está anexado ao seu prontuário.
        </p>
        <p className="micro-label text-brand-primary flex items-center justify-center gap-2">
          <ShieldCheck size={14} /> Mariana Thomaz Carmona
        </p>
      </div>
    );
  }

  // TELA DE ASSINATURA (Mobile-First)
  return (
    <div className="min-h-screen bg-brand-background flex flex-col font-sans">
      
      {/* HEADER DA CLÍNICA */}
      <div className="bg-brand-strong py-6 px-6 text-center shadow-md">
        <h1 className="text-xl font-serif text-brand-primary">
          Mariana Thomaz Carmona
        </h1>
        <p className="micro-label text-white/70 mt-1 flex items-center justify-center gap-1.5">
          <ShieldCheck size={12} /> Assinatura Digital
        </p>
      </div>

      {/* ÁREA PRINCIPAL */}
      <div className="flex-1 flex flex-col p-6 max-w-md mx-auto w-full">
        
        <div className="text-center mb-8 mt-4">
          <h2 className="text-lg font-semibold text-brand-strong">Confirmação de Sessão</h2>
          <p className="text-sm text-brand-taupe mt-2 leading-relaxed">
            Por favor, utilize o dedo ou uma caneta touch para assinar no quadro em branco abaixo.
          </p>
        </div>

        {/* QUADRO DE DESENHO */}
        <div className="flex-1 flex flex-col">
          <div className="flex justify-between items-end mb-2 px-1">
            <span className="micro-label text-brand-taupe">Sua Assinatura</span>
            <button 
              onClick={handleClear}
              className="micro-label text-brand-ruby/80 hover:text-brand-ruby flex items-center gap-1"
            >
              <Eraser size={12} /> Limpar
            </button>
          </div>

          <div className="bg-brand-surface border-2 border-dashed border-brand-primary/50 rounded-xl shadow-inner overflow-hidden h-64 touch-none">
            <SignatureCanvas 
              ref={sigCanvas}
              penColor="#211C1A"
              canvasProps={{
                className: "w-full h-full",
              }}
            />
          </div>
        </div>

        {/* BOTÃO DE CONFIRMAR */}
        <div className="mt-8 mb-6">
          <button 
            onClick={handleSave}
            disabled={loading}
            className="w-full bg-brand-strong hover:bg-brand-primary text-white py-4 rounded-xl text-[12px] font-semibold transition-all shadow-lg flex items-center justify-center gap-2 disabled:opacity-70"
          >
            {loading ? "Enviando de forma segura..." : <><CheckCircle size={18} /> Confirmar Assinatura</>}
          </button>
          <p className="micro-label text-center text-brand-taupe mt-4">
            Ao assinar, você concorda com os termos da sessão realizada.
          </p>
        </div>

      </div>
    </div>
  );
}