"use client";

import { useSellers } from "@/hooks/useSellers";
import { useCurrentUser } from "@/hooks/useCurrentUser";

/**
 * "Agendado por": a comercial que marcou a paciente (conta no fechamento do dia e no ranking).
 * Valor vazio = a Dra. (quem está logada). A comercial já vem selecionada com o próprio nome.
 */
export function useScheduledByDefault() {
  const user = useCurrentUser();
  return !user.isAdmin && user.id ? user.id : "";
}

export default function ScheduledBySelect({
  value,
  onChange,
  currentName,
  id,
  className,
}: {
  value: string;
  onChange: (id: string) => void;
  /** Nome gravado no agendamento, para quando a conta não está mais na lista. */
  currentName?: string | null;
  id?: string;
  className?: string;
}) {
  const sellers = useSellers();
  const user = useCurrentUser();
  const shown = user.isAdmin && value === user.id ? "" : value;
  const listed = (user.isAdmin && !shown) || sellers.some((s) => s.id === shown);

  return (
    <select id={id} value={shown} onChange={(e) => onChange(e.target.value)} className={className}>
      {user.isAdmin && <option value="">Dra. Mariana</option>}
      {!listed && <option value={shown}>{currentName || "Outra conta"}</option>}
      {sellers.map((s) => (
        <option key={s.id} value={s.id}>{s.name}</option>
      ))}
    </select>
  );
}
