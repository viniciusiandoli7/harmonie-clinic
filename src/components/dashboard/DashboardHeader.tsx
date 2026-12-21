"use client";

type Props = {
  loading: boolean;
  onRefresh: () => void;
};

export default function DashboardHeader({ loading, onRefresh }: Props) {
  return (
    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
      <div>
        <p className="micro-label mb-2 text-brand-primary">
          Mariana Thomaz Carmona
        </p>
        <h1 className="text-5xl font-normal tracking-tight text-brand-strong">
          Bem-vinda, Dra. Mariana
        </h1>
      </div>

      <button
        type="button"
        onClick={onRefresh}
        disabled={loading}
        className="btn-primary h-11 disabled:opacity-60"
      >
        {loading ? "Atualizando..." : "Atualizar dashboard"}
      </button>
    </div>
  );
}