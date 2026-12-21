"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, MessageCircle } from "lucide-react";
import { getWhatsappLink } from "@/lib/whatsapp";
import { Empty, Panel, buttonGhost, fmtTime, inputClass } from "./shared";

type Reminder = {
  id: string;
  date: string;
  room: string;
  status: string;
  procedureName?: string | null;
  reminderSentAt?: string | null;
  patient: { id: string; name: string; phone?: string | null };
};

function buildMessage(item: Reminder) {
  const first = item.patient.name.trim().split(/\s+/)[0];
  const day = new Date(item.date).toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" });
  const procedure = item.procedureName ? ` (${item.procedureName})` : "";
  return `Olá ${first}, tudo bem? 😊\n\nPassando para lembrar do seu horário na clínica Dra. Mariana Thomaz Carmona: ${day}, às ${fmtTime(item.date)}${procedure}.\n\nPode confirmar sua presença respondendo esta mensagem? Qualquer imprevisto, é só nos avisar para remarcarmos.`;
}

export default function RemindersPanel() {
  const [date, setDate] = useState("");
  const [items, setItems] = useState<Reminder[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (day?: string) => {
    setLoading(true);
    try {
      const url = day ? `/api/commercial/reminders?date=${day}` : "/api/commercial/reminders";
      const res = await fetch(url, { cache: "no-store" });
      const json = await res.json();
      setItems(json.appointments || []);
      setDate(json.date);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function mark(item: Reminder, action: "sent" | "confirmed") {
    const res = await fetch(`/api/commercial/reminders/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    if (res.ok) {
      const json = await res.json();
      setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, ...json } : x)));
    }
  }

  function send(item: Reminder) {
    const link = getWhatsappLink(item.patient.phone, buildMessage(item));
    if (!link) return alert("Paciente sem telefone cadastrado.");
    window.open(link, "_blank", "noopener,noreferrer");
    mark(item, "sent");
  }

  const pending = items.filter((i) => !i.reminderSentAt).length;

  return (
    <Panel
      title="Lembretes de consulta"
      subtitle={`Um clique abre o WhatsApp com a mensagem pronta. ${pending ? `${pending} pendente(s).` : "Todos enviados."}`}
      action={<div className="w-44"><input type="date" value={date} onChange={(e) => load(e.target.value)} className={inputClass} /></div>}
    >
      {loading ? (
        <Empty>Carregando...</Empty>
      ) : items.length === 0 ? (
        <Empty>Nenhuma consulta ativa nesse dia.</Empty>
      ) : (
        <ul className="divide-y divide-[rgba(90,31,43,.08)]">
          {items.map((item) => (
            <li key={item.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-brand-strong">
                  <span className="mr-2 tabular-nums text-brand-primary">{fmtTime(item.date)}</span>
                  <a href={`/patients/${item.patient.id}`} className="hover:underline">{item.patient.name}</a>
                </p>
                <p className="text-[11px] text-brand-text/60">
                  Sala {item.room} • {item.procedureName || "Atendimento"} • {item.patient.phone || "sem telefone"}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {item.status === "CONFIRMED" ? (
                  <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.12em] text-emerald-700">
                    <CheckCircle2 size={13} /> Confirmada
                  </span>
                ) : item.reminderSentAt ? (
                  <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-amber-700">Lembrete enviado {fmtTime(item.reminderSentAt)}</span>
                ) : null}
                <button type="button" onClick={() => send(item)} className={buttonGhost}>
                  <MessageCircle size={13} /> {item.reminderSentAt ? "Reenviar" : "Enviar lembrete"}
                </button>
                {item.status !== "CONFIRMED" && (
                  <button type="button" onClick={() => mark(item, "confirmed")} className={buttonGhost}>
                    <CheckCircle2 size={13} /> Confirmou
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
