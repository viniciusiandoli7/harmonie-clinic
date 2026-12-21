import type { ReactNode } from "react";

/**
 * Cabeçalho padrão das telas internas: título serifado (Cormorant), descrição curta
 * e ações à direita. Em telas pequenas as ações descem para baixo do título.
 */
export default function PageHeader({
  title,
  description,
  actions,
  children,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="mb-8 border-b border-brand-champagne/70 pb-6">
      <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <h1 className="page-title">{title}</h1>
          {description && <p className="mt-3 max-w-2xl text-[14px] leading-6 text-brand-text/85">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
      </div>
      {children && <div className="mt-6">{children}</div>}
    </header>
  );
}

/** Abas de seção (sublinhado fino, rolam na horizontal no celular). */
export function Tabs<T extends string>({
  tabs,
  active,
  onChange,
}: {
  tabs: readonly { id: T; label: string }[];
  active: T;
  onChange: (id: T) => void;
}) {
  return (
    <nav className="no-scrollbar -mx-4 -mb-6 flex gap-6 overflow-x-auto px-4 sm:mx-0 sm:px-0" role="tablist">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={active === tab.id}
          onClick={() => onChange(tab.id)}
          className={`relative shrink-0 whitespace-nowrap pb-3 text-[13px] transition-colors ${
            active === tab.id ? "font-medium text-brand-primary" : "text-brand-text/75 hover:text-brand-strong"
          }`}
        >
          {tab.label}
          {active === tab.id && <span className="absolute inset-x-0 bottom-0 h-[2px] bg-brand-primary" />}
        </button>
      ))}
    </nav>
  );
}
