"use client";

import { useState, useCallback, memo } from "react";
import { MoreHorizontal, Phone, Edit3, MessageCircle, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCurrentUser } from "@/hooks/useCurrentUser";

const PatientCard = memo(({ p, onOpenSale }: { p: any; onOpenSale: (p: any) => void }) => {
  const { isAdmin } = useCurrentUser();
  const router = useRouter();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const inactive = p.isActive === false;

  const handleNavigate = useCallback(() => {
    router.push(`/patients/${p.id}`);
  }, [router, p.id]);

  const handleMenuToggle = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsMenuOpen((prev) => !prev);
  }, []);

  const handleEdit = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      router.push(`/patients/${p.id}/edit`);
    },
    [router, p.id],
  );

  const handleWhatsApp = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      if (!p.phone) return alert("Paciente sem telefone.");
      const cleanPhone = p.phone.replace(/\D/g, "");
      window.open(`https://api.whatsapp.com/send?phone=55${cleanPhone}`, "_blank");
    },
    [p.phone],
  );

  const handleDelete = useCallback(
    async (e: React.MouseEvent) => {
      e.stopPropagation();
      if (confirm(`Excluir definitivamente a ficha de ${p.name}? Só é possível para ficha sem histórico.`)) {
        const res = await fetch(`/api/patients/${p.id}`, { method: "DELETE" });
        if (res.ok) window.location.reload();
        else {
          const body = await res.json().catch(() => null);
          alert(body?.error || "Não foi possível excluir a ficha.");
        }
      }
    },
    [p.id, p.name],
  );

  const initials = String(p.name || "?")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w: string) => w[0])
    .join("")
    .toUpperCase();
  const since = p.createdAt ? new Date(p.createdAt).toLocaleDateString("pt-BR", { month: "short", year: "numeric" }) : null;

  return (
    <div
      role="link"
      tabIndex={0}
      onClick={handleNavigate}
      onKeyDown={(e) => e.key === "Enter" && handleNavigate()}
      className={`card group relative flex cursor-pointer flex-col p-5 ${inactive ?"opacity-70":""}`}
    >
      <div className="flex items-start gap-4">
        <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full border border-brand-champagne bg-brand-background font-serif text-[18px] text-brand-primary">
          {initials}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-serif text-[24px] leading-tight text-brand-strong transition-colors group-hover:text-brand-primary">{p.name}</h3>
          <p className="mt-1 flex items-center gap-1.5 text-[13px] text-brand-text">
            <Phone size={13} className="text-brand-taupe" /> {p.phone || "Sem telefone"}
          </p>
        </div>
        <div className="relative">
          <button onClick={handleMenuToggle} className="rounded p-1.5 text-brand-taupe transition-colors hover:bg-brand-primary/5 hover:text-brand-primary" aria-label={`Mais ações para ${p.name}`}>
            <MoreHorizontal size={18} />
          </button>
          {isMenuOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsMenuOpen(false);
                }}
              />
              <div className="absolute right-0 z-50 mt-1 w-44 rounded-md border border-brand-champagne bg-brand-surface py-1 text-[13px] shadow-[0_8px_24px_rgba(57,21,29,.10)]">
                <button onClick={handleEdit} className="flex w-full items-center gap-2.5 px-3 py-2 text-brand-strong hover:bg-brand-primary/5">
                  <Edit3 size={14} className="text-brand-taupe" /> Editar dados
                </button>
                <button onClick={handleWhatsApp} className="flex w-full items-center gap-2.5 px-3 py-2 text-brand-strong hover:bg-brand-primary/5">
                  <MessageCircle size={14} className="text-brand-taupe" /> WhatsApp
                </button>
                {isAdmin && (
                  <>
                    <div className="my-1 h-px bg-brand-champagne/60" />
                    <button onClick={handleDelete} className="flex w-full items-center gap-2.5 px-3 py-2 text-brand-ruby hover:bg-brand-ruby/5">
                      <Trash2 size={14} /> Excluir ficha
                    </button>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-brand-taupe">
        {inactive && <span className="text-brand-ruby">Inativa</span>}
        {p.crmSource && <span>Veio por {p.crmSource}</span>}
        {since && <span>Desde {since}</span>}
        {p.email && <span className="min-w-0 truncate">{p.email}</span>}
      </div>

      <div className="mt-5 flex gap-2 border-t border-brand-champagne/60 pt-4">
        <button
          onClick={(e) => {
            e.stopPropagation();
            handleNavigate();
          }}
          className="btn-secondary h-9 flex-1 px-3"
        >
          Abrir ficha
        </button>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onOpenSale(p);
          }}
          className="btn-primary h-9 flex-1 px-3"
        >
          Fechar venda
        </button>
      </div>
    </div>
  );
});

PatientCard.displayName = "PatientCard";
export default PatientCard;
