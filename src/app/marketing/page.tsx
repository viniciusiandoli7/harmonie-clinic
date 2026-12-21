"use client";

import { useMemo, useRef, useState, useEffect } from "react";
import {
  Wand2, Download, Sparkles, LayoutTemplate, 
  Trash2, Maximize2, Share2, MousePointer2, 
  Upload, Type, ImageIcon, Palette, Focus
} from "lucide-react";
import { toPng } from "html-to-image";

// --- TIPOS ---
type MarketingGoal = "INSTAGRAM_POST" | "STORY";
type LayerType = "text" | "image" | "logo" | "cta";

interface Layer {
  id: string;
  type: LayerType;
  x: number; // Percentagem (0-100)
  y: number; // Percentagem (0-100)
  
  // Propriedades de Texto
  text?: string;
  fontSize?: number;
  italic?: boolean;

  // Propriedades de Imagem
  src?: string | null;
  scale?: number; // Percentagem (50-250)
}

const INDICATOR_LABELS: Record<string, string> = {
  seguidores: "Seguidores",
  mensagens: "Mensagens",
  agendamentos: "Agendamentos",
  comparecimentos: "Comparecimentos",
  fechamentos: "Fechamentos",
  depoimentos: "Depoimentos",
  googleReviews: "Avaliações no Google",
  indicacoes: "Indicações",
};

export default function MarketingStudioPage() {
  const [goal, setGoal] = useState<MarketingGoal>("INSTAGRAM_POST");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [prompt, setPrompt] = useState("");
  const [monthlyIndicators, setMonthlyIndicators] = useState({ seguidores: 0, mensagens: 0, agendamentos: 0, comparecimentos: 0, fechamentos: 0, depoimentos: 0, googleReviews: 0, indicacoes: 0 });

  // ESTADO DE CAMADAS UNIFICADO (Totalmente Arrastável)
  const [layers, setLayers] = useState<Layer[]>([
    { id: "logo", type: "logo", x: 50, y: 12, text: "MARIANA CARMONA", fontSize: 10 },
    { id: "headline", type: "text", x: 50, y: 45, text: "Beleza Natural", fontSize: 32, italic: true },
    { id: "subheadline", type: "text", x: 50, y: 55, text: "Rejuvenescimento natural e elegante.", fontSize: 13 },
    { id: "cta", type: "cta", x: 50, y: 85, text: "AGENDE SUA AVALIAÇÃO", fontSize: 9 },
    // Camadas de Imagem Livres (iniciam sem foto)
    { id: "img1", type: "image", x: 25, y: 50, scale: 100, src: null },
    { id: "img2", type: "image", x: 75, y: 50, scale: 100, src: null },
  ]);

  const artboardRef = useRef<HTMLDivElement>(null);

  // --- LÓGICA DE MOVIMENTAÇÃO (PERCENTAGEM PARA EXPORTAÇÃO) ---
  const handleMouseMove = (e: React.MouseEvent) => {
    if (!draggingId || !artboardRef.current) return;
    const rect = artboardRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;

    setLayers(prev => prev.map(layer => 
      layer.id === draggingId 
        ? { ...layer, x: Math.max(0, Math.min(100, x)), y: Math.max(0, Math.min(100, y)) }
        : layer
    ));
  };

  const updateLayer = (id: string, data: Partial<Layer>) => {
    setLayers(prev => prev.map(l => l.id === id ? { ...l, ...data } : l));
  };

  const handleExport = async () => {
    if (!artboardRef.current) return;
    setSelectedId(null); // Remove seleção para exportar limpo
    try {
      const dataUrl = await toPng(artboardRef.current, { pixelRatio: 3, cacheBust: true });
      const link = document.createElement("a");
      link.download = `mariana-marketing-${Date.now()}.png`;
      link.href = dataUrl;
      link.click();
    } catch (err) { console.error(err); }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>, id: string) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      updateLayer(id, { src: reader.result as string });
    };
    reader.readAsDataURL(file);
  };

  // Memo para pegar o elemento selecionado para o painel de propriedades
  const selectedLayer = useMemo(() => {
    return layers.find(l => l.id === selectedId) || null;
  }, [layers, selectedId]);

  return (
    <div className="flex flex-col text-brand-strong lg:h-[calc(100vh-5rem)] lg:flex-row lg:overflow-hidden"
         onMouseMove={handleMouseMove}
         onMouseUp={() => setDraggingId(null)}>
      
      {/* 1. SIDEBAR DE CONTROLE (MARIANA STYLE) */}
      <aside className="z-20 flex w-full flex-col rounded-[10px] border border-brand-champagne bg-brand-surface lg:w-[360px] lg:shrink-0">
        <div className="border-b border-brand-champagne/70 p-5 sm:p-6">
          <h1 className="page-title">Marketing</h1>
          <p className="mt-2 text-[13px] text-brand-text/80">Monte artes para as redes com a identidade da clínica.</p>
        </div>

        <div className="flex-1 space-y-8 overflow-y-auto p-5 sm:p-6">
          <section className="rounded-[10px] border border-brand-champagne/70 bg-brand-background/70 p-5">
            <HeaderField icon={<Focus size={14} className="text-brand-primary" />} label="Indicadores Mensais" />
            <div className="grid grid-cols-2 gap-3">
              {Object.entries(monthlyIndicators).map(([key, value]) => (
                <label key={key} className="block">
                  <span className="micro-label mb-1 block text-brand-text/55">{INDICATOR_LABELS[key] ?? key}</span>
                  <input
                    type="number"
                    value={value}
                    onChange={(e) => setMonthlyIndicators((prev) => ({ ...prev, [key]: Number(e.target.value) }))}
                    className="h-10 w-full border px-3 text-[12px]"
                  />
                </label>
              ))}
            </div>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-brand-champagne/45">
              <div className="h-full rounded-full bg-brand-primary" style={{ width: `${Math.min(100, monthlyIndicators.fechamentos * 10)}%` }} />
            </div>
          </section>

          {/* Gerador de Imagem */}
          <section>
            <HeaderField icon={<Sparkles size={14} className="text-brand-primary" />} label="AI Visual Engine" />
            <textarea 
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Descreva a estética da imagem... (Ex: Luxo minimalista, luz dourada, tons pastéis)"
              className="w-full p-4 bg-brand-background border border-brand-champagne/70 text-[12px] outline-none min-h-[110px] focus:border-brand-primary transition-colors resize-none italic"
            />
            <button className="btn-primary w-full mt-4">
              <Wand2 size={14} className="group-hover:animate-pulse" /> Gerar Arte com IA
            </button>
          </section>

          {/* Configuração de Tela */}
          <section className="space-y-4">
            <HeaderField icon={<LayoutTemplate size={14} />} label="Proporção da Arte" />
            <div className="grid grid-cols-2 gap-3">
              <FormatBtn active={goal === 'INSTAGRAM_POST'} label="FEED (1:1)" onClick={() => setGoal("INSTAGRAM_POST")} />
              <FormatBtn active={goal === 'STORY'} label="STORY (9:16)" onClick={() => setGoal("STORY")} />
            </div>
          </section>

          {/* PROPRIEDADES CONTEXTUAIS (SÓ APARECE SE ALGO FOR SELECIONADO) */}
          {selectedLayer && (
             <section className="pt-8 border-t border-brand-background space-y-6 animate-in fade-in slide-in-from-top-4 duration-300">
                <HeaderField icon={<Palette size={14} />} label="Propriedades do Elemento" />
                
                {selectedLayer.type === 'image' && (
                  <div className="space-y-4">
                     <div className="space-y-2">
                        <label>Escala da Foto</label>
                        <div className="flex items-center gap-4">
                           <input type="range" min="50" max="250" value={selectedLayer.scale} onChange={(e) => updateLayer(selectedLayer.id, { scale: Number(e.target.value) })} className="w-full accent-[#641C2C] h-1" />
                           <span className="text-xs font-mono text-brand-primary">{selectedLayer.scale}%</span>
                        </div>
                     </div>
                     <button onClick={() => updateLayer(selectedLayer.id, { src: null })} className="w-full flex items-center justify-center gap-2 py-3 border border-brand-ruby/20 text-brand-ruby text-[11px] font-semibold hover:bg-brand-ruby/5 rounded-sm">
                        <Trash2 size={14}/> Remover Mídia
                     </button>
                  </div>
                )}

                {selectedLayer.text !== undefined && (
                   <div className="space-y-1">
                      <label>Conteúdo do Texto</label>
                      <input type="text" value={selectedLayer.text} onChange={(e) => updateLayer(selectedLayer.id, { text: e.target.value })} className="w-full border-b border-brand-champagne/70 py-2 text-sm outline-none focus:border-brand-primary" />
                   </div>
                )}
             </section>
          )}
        </div>

        <div className="p-8 border-t border-brand-background">
          <button onClick={handleExport} className="btn-primary w-full">
            <Download size={15} /> Exportar Ficha de Marketing
          </button>
        </div>
      </aside>

      {/* ÁREA CENTRAL: WORKSPACE (MESA DE LUZ SOFISTICADA) */}
      <main className="relative mt-6 flex min-h-[70vh] flex-1 flex-col items-center justify-center overflow-auto rounded-[10px] p-4 sm:p-8 lg:mt-0 lg:ml-6 lg:min-h-0 bg-brand-surface-muted bg-[radial-gradient(#641C2C_0.5px,transparent_0.5px)] [background-size:24px_24px] [background-opacity:0.05]"
            onClick={() => setSelectedId(null)}>
        
        {/* ARTBOARD (O CANVAS) */}
        <div 
          ref={artboardRef}
          className="relative bg-black shadow-[0_40px_100px_rgba(0,0,0,0.2)] overflow-hidden transition-all duration-500 ease-in-out border border-white/5"
          style={{
            width: goal === "STORY" ? "360px" : "480px",
            height: goal === "STORY" ? "640px" : "480px",
          }}
        >
          {/* GRADIENTE DE LUXO (DE FUNDO) */}
          <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-black/50 pointer-events-none z-10" />

          {/* RENDERIZANDO CAMADAS */}
          {layers.map((layer) => {
            const isSelected = selectedId === layer.id;
            
            // --- RENDER IMAGEM ---
            if (layer.type === 'image') {
              return (
                <div key={layer.id}
                     className={`absolute cursor-move overflow-hidden transition-all duration-300 flex items-center justify-center ${isSelected ? 'ring-2 ring-brand-primary z-20 shadow-2xl' : 'hover:ring-1 hover:ring-white/10 z-0'}`}
                     style={{ 
                       left: `${layer.x}%`, top: `${layer.y}%`, 
                       transform: 'translate(-50%, -50%)',
                       width: '45%', height: '80%' // Tamanho base livre
                     }}
                     onMouseDown={(e) => { e.stopPropagation(); setDraggingId(layer.id); setSelectedId(layer.id); }}>
                  
                  {layer.src ? (
                    <img src={layer.src} className="w-full h-full object-cover origin-center transition-transform" style={{ transform: `scale(${layer.scale / 100})` }} />
                  ) : (
                    <label className="flex flex-col items-center justify-center h-full w-full cursor-pointer hover:bg-white/5 transition-colors border-2 border-dashed border-white/10 text-center p-4">
                      <Upload size={18} className="text-white/10 mb-2" />
                      <span className="micro-label text-white/20 leading-relaxed">Adicionar mídia</span>
                      <input type="file" className="hidden" onChange={(e) => handleImageUpload(e, layer.id)} />
                    </label>
                  )}
                  {isSelected && <SelectionHandles />}
                </div>
              );
            }

            // --- RENDER TEXTO ---
            return (
              <div key={layer.id}
                   className={`absolute cursor-move select-none p-3 group transition-all duration-300 ${isSelected ? 'ring-1 ring-brand-primary bg-black/20' : 'hover:ring-1 hover:ring-white/10'}`}
                   style={{ 
                     left: `${layer.x}%`, top: `${layer.y}%`, 
                     transform: 'translate(-50%, -50%)',
                     zIndex: 30, textAlign: 'center'
                   }}
                   onMouseDown={(e) => { e.stopPropagation(); setDraggingId(layer.id); setSelectedId(layer.id); }}>
                
                {isSelected && <SelectionHandles />}
                
                <div 
                  contentEditable suppressContentEditableWarning
                  onInput={(e) => updateLayer(layer.id, { text: e.currentTarget.textContent || "" })}
                  className="outline-none whitespace-nowrap"
                  style={{
                    fontFamily: layer.italic ? 'Georgia, serif' : 'sans-serif',
                    fontSize: `${layer.fontSize}px`,
                    color: layer.type === 'cta' ? '#641C2C' : 'white',
                    fontWeight: layer.type === 'logo' || layer.type === 'cta' ? '600' : 'normal',
                    letterSpacing: layer.type === 'logo' || layer.type === 'cta' ? '0.4em' : 'normal',
                    textTransform: layer.type === 'logo' || layer.type === 'cta' ? 'uppercase' : 'none',
                    fontStyle: layer.italic ? 'italic' : 'normal',
                    border: layer.type === 'cta' ? '1px solid #641C2C' : 'none',
                    padding: layer.type === 'cta' ? '10px 20px' : '0',
                  }}
                >
                  {layer.text}
                </div>
              </div>
            );
          })}
        </div>
        
        {/* INSTRUÇÃO PREMIUM */}
        <div className="micro-label mt-12 flex items-center gap-3 text-brand-taupe opacity-70">
           <MousePointer2 size={12} /> Clique nos elementos para editar • Arraste para compor
        </div>
      </main>
    </div>
  );
}

// --- SUB-COMPONENTES AUXILIARES ---

function HeaderField({ icon, label }: any) {
  return (
    <div className="flex items-center gap-2 mb-4 text-brand-taupe">
      {icon}
      <h3 className="micro-label">{label}</h3>
    </div>
  );
}

function FormatBtn({ active, label, onClick }: any) {
  return (
    <button onClick={onClick} className={`py-3 text-[11px] font-semibold border transition-all rounded-sm ${active ? 'bg-brand-strong text-white border-brand-strong' : 'bg-brand-surface text-brand-taupe border-brand-champagne/70 hover:border-brand-primary'}`}>
      {label}
    </button>
  );
}

function SelectionHandles() {
  const handleStyle = "absolute w-2 h-2 bg-brand-primary z-30";
  return (
    <>
      <div className={`${handleStyle} -top-1 -left-1`} />
      <div className={`${handleStyle} -top-1 -right-1`} />
      <div className={`${handleStyle} -bottom-1 -left-1`} />
      <div className={`${handleStyle} -bottom-1 -right-1`} />
    </>
  );
}