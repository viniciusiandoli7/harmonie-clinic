"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  Target,
  BarChart3,
  CalendarDays,
  FileText,
  MessageCircle,
  PanelLeftClose,
  PanelLeftOpen,
  DollarSign,
  Home,
  LogOut,
  PackageSearch,
  Users,
  History,
  UserCog,
  MoreHorizontal,
  X as CloseIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import type { LucideIcon } from "lucide-react";
import { brand } from "@/lib/brand";
import { useCurrentUser } from "@/hooks/useCurrentUser";

type MenuItem = { label: string; href: string; icon: LucideIcon; adminOnly?: boolean };

// Grupos do menu. adminOnly: visível somente para a conta ADMIN (Dra. Mariana).
const MENU_GROUPS: { title: string; items: MenuItem[] }[] = [
  {
    title: "Atendimento",
    items: [
      { label: "Início", href: "/dashboard", icon: Home },
      { label: "Agenda", href: "/appointments", icon: CalendarDays },
      { label: "Pacientes", href: "/patients", icon: Users },
      { label: "Comercial", href: "/commercial", icon: Target },
      { label: "WhatsApp", href: "/whatsapp", icon: MessageCircle },
      { label: "Estoque", href: "/inventory", icon: PackageSearch },
    ],
  },
  {
    title: "Gestão",
    items: [
      { label: "Financeiro", href: "/finance", icon: DollarSign, adminOnly: true },
      { label: "Relatórios", href: "/reports/monthly", icon: FileText, adminOnly: true },
      { label: "Executivo", href: "/executive", icon: BarChart3, adminOnly: true },
      { label: "Equipe", href: "/settings/users", icon: UserCog, adminOnly: true },
      { label: "Atividades", href: "/activity", icon: History },
    ],
  },
];

const COLLAPSE_KEY = "mariana-sidebar-collapsed";

function isActive(pathname: string | null, href: string) {
  return pathname === href || (href !== "/dashboard" && !!pathname?.startsWith(href));
}

export default function Sidebar() {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const currentUser = useCurrentUser();

  useEffect(() => {
    setCollapsed(window.localStorage.getItem(COLLAPSE_KEY) === "1");
  }, []);

  function toggle() {
    setCollapsed((value) => {
      window.localStorage.setItem(COLLAPSE_KEY, value ? "0" : "1");
      return !value;
    });
  }

  const groups = MENU_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => !item.adminOnly || currentUser.isAdmin),
  })).filter((group) => group.items.length > 0);
  const flatMenu = groups.flatMap((group) => group.items);
  // Celular: 4 atalhos fixos + "Mais" com o restante do menu.
  const PRIMARY = ["/dashboard", "/appointments", "/patients", "/commercial"];
  const primaryMenu = PRIMARY.map((href) => flatMenu.find((item) => item.href === href)).filter(Boolean) as typeof flatMenu;
  const moreMenu = flatMenu.filter((item) => !PRIMARY.includes(item.href));
  const moreActive = moreMenu.some((item) => isActive(pathname, item.href));

  if (pathname === "/login") return null;

  const roleLabel = currentUser.isAdmin ? "Diretora clínica" : "Comercial de vendas";

  return (
    <>
      <aside
        className={`sticky top-0 hidden h-screen flex-col border-r border-brand-champagne/70 bg-brand-surface text-brand-text transition-[width] duration-300 lg:flex ${
          collapsed ? "w-[84px]" : "w-[264px]"
        }`}
        aria-label="Navegação principal"
      >
        <div className={`flex items-center pt-6 ${collapsed ? "flex-col gap-4 px-3" : "justify-between gap-1 pl-4 pr-2"}`}>
          <Link href="/dashboard" aria-label="Ir para o início" className="flex min-w-0 items-center gap-3">
            <img src={brand.symbol} alt="" className="h-11 w-auto shrink-0 object-contain" />
            {!collapsed && (
              <span className="min-w-0">
                <span className="block whitespace-nowrap font-serif text-[18px] leading-none text-brand-primary">Mariana Carmona</span>
                <span className="mt-1.5 block whitespace-nowrap font-serif text-[12px] italic text-brand-taupe">Naturalidade como essência</span>
              </span>
            )}
          </Link>
          <button
            type="button"
            onClick={toggle}
            className="rounded p-1.5 text-brand-taupe transition-colors hover:bg-brand-primary/5 hover:text-brand-primary"
            aria-label={collapsed ? "Expandir menu" : "Recolher menu"}
            title={collapsed ? "Expandir menu" : "Recolher menu"}
          >
            {collapsed ? <PanelLeftOpen size={17} strokeWidth={1.6} /> : <PanelLeftClose size={17} strokeWidth={1.6} />}
          </button>
        </div>

        <span className={`mt-7 block h-px bg-brand-champagne/70 ${collapsed ? "mx-5" : "mx-6"}`} />

        <nav className="mt-4 flex-1 overflow-y-auto px-3 pb-4">
          {groups.map((group) => (
            <div key={group.title} className="mt-4 first:mt-2">
              {!collapsed && (
                <p className="mb-1.5 px-3 text-[10px] font-medium uppercase tracking-[0.2em] text-brand-taupe">{group.title}</p>
              )}
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = isActive(pathname, item.href);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        title={collapsed ? item.label : undefined}
                        aria-current={active ? "page" : undefined}
                        className={`relative flex items-center gap-3 rounded px-3 py-2.5 text-[13px] transition-colors ${
                          active
                            ? "bg-brand-primary/[0.07] font-medium text-brand-primary"
                            : "text-brand-text hover:bg-brand-primary/[0.04] hover:text-brand-primary"
                        } ${collapsed ? "justify-center" : ""}`}
                      >
                        {active && <span className="absolute inset-y-2 left-0 w-[2px] rounded-full bg-brand-primary" />}
                        <Icon size={17} strokeWidth={1.6} className={active ? "text-brand-primary" : "text-brand-taupe"} />
                        {!collapsed && <span>{item.label}</span>}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className={`border-t border-brand-champagne/70 py-5 ${collapsed ? "px-3" : "px-5"}`}>
          <div className={`flex items-center gap-3 ${collapsed ? "justify-center" : ""}`}>
            {currentUser.isAdmin ? (
              <img src={brand.profilePhoto} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover" />
            ) : (
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-primary font-serif text-lg text-brand-background">
                {(currentUser.firstName || "?").charAt(0).toUpperCase()}
              </span>
            )}
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium text-brand-strong">{currentUser.name || "\u00a0"}</p>
                <p className="truncate text-[11px] text-brand-taupe">{roleLabel}</p>
              </div>
            )}
          </div>
          <div className={`mt-4 flex gap-2 ${collapsed ? "flex-col items-center" : ""}`}>
            {!collapsed && (
              <Link href="/activity?senha=1" className="flex-1 rounded border border-brand-champagne/80 px-3 py-2 text-center text-[12px] text-brand-text transition-colors hover:border-brand-primary/40 hover:text-brand-primary">
                Trocar senha
              </Link>
            )}
            <button
              type="button"
              onClick={() => signOut({ callbackUrl: "/login" })}
              className="flex items-center justify-center gap-2 rounded border border-brand-champagne/80 px-3 py-2 text-[12px] text-brand-text transition-colors hover:border-brand-primary/40 hover:text-brand-primary"
              title="Sair do sistema"
            >
              <LogOut size={14} strokeWidth={1.6} />
              {!collapsed && "Sair"}
            </button>
          </div>
        </div>
      </aside>

      {/* Celular e tablet: barra superior + navegação inferior. */}
      <header className="fixed inset-x-0 top-0 z-50 flex items-center justify-between border-b border-brand-champagne/70 bg-brand-surface/95 px-4 py-3 backdrop-blur lg:hidden">
        <Link href="/dashboard" className="flex min-w-0 items-center gap-3">
          <img src={brand.symbol} alt="Mariana Carmona" className="h-9 w-9 shrink-0 object-contain" />
          <span className="truncate font-serif text-[20px] leading-none text-brand-primary">Mariana Carmona</span>
        </Link>
        <button
          type="button"
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="rounded border border-brand-champagne px-3 py-1.5 text-[12px] text-brand-primary"
        >
          Sair
        </button>
      </header>

      {moreOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden" role="dialog" aria-modal="true" aria-label="Mais opções">
          <button type="button" className="absolute inset-0 bg-brand-strong/30" onClick={() => setMoreOpen(false)} aria-label="Fechar menu" />
          <div className="absolute inset-x-0 bottom-0 rounded-t-xl border-t border-brand-champagne bg-brand-surface px-4 pb-8 pt-4">
            <div className="mb-3 flex items-center justify-between">
              <p className="font-serif text-[22px] text-brand-strong">Mais</p>
              <button type="button" onClick={() => setMoreOpen(false)} className="rounded p-2 text-brand-taupe" aria-label="Fechar">
                <CloseIcon size={18} />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {moreMenu.map((item) => {
                const Icon = item.icon;
                const active = isActive(pathname, item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMoreOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={`flex flex-col items-center gap-1.5 rounded-md border px-2 py-3 text-[12px] ${active ? "border-brand-primary/40 text-brand-primary" : "border-brand-champagne/70 text-brand-text"}`}
                  >
                    <Icon size={19} strokeWidth={1.6} />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <nav
        className="fixed inset-x-0 bottom-0 z-50 grid grid-cols-5 border-t border-brand-champagne/70 bg-brand-surface/95 px-1 pb-[max(0.375rem,env(safe-area-inset-bottom))] pt-1.5 backdrop-blur lg:hidden"
        aria-label="Menu principal"
      >
        {primaryMenu.map((item) => {
          const Icon = item.icon;
          const active = isActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`flex min-w-0 flex-col items-center gap-1 rounded py-1.5 text-[10px] transition-colors ${active ? "text-brand-primary" : "text-brand-taupe"}`}
            >
              <Icon size={19} strokeWidth={1.6} />
              <span className={`truncate ${active ? "font-medium" : ""}`}>{item.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          aria-expanded={moreOpen}
          className={`flex min-w-0 flex-col items-center gap-1 rounded py-1.5 text-[10px] transition-colors ${moreActive ? "text-brand-primary" : "text-brand-taupe"}`}
        >
          <MoreHorizontal size={19} strokeWidth={1.6} />
          <span className={moreActive ? "font-medium" : ""}>Mais</span>
        </button>
      </nav>
    </>
  );
}
