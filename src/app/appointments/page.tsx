"use client";

import { useCallback, useState, useMemo, useEffect } from "react";
import { ChevronLeft, ChevronRight, X, CalendarOff, Plus } from "lucide-react";
import AppointmentEditModal from "@/components/calendar/AppointmentEditModal";
import ScheduledBySelect, { useScheduledByDefault } from "@/components/calendar/ScheduledBySelect";
import BlockedTimeQuickModal from "@/components/calendar/BlockedTimeQuickModal";
import BlockedTimeEditModal from "@/components/calendar/BlockedTimeEditModal";
import { CLINIC_PROCEDURES } from "@/constants/procedures";

// --- CONFIGURAÇÕES ---
const PROCEDIMENTOS = CLINIC_PROCEDURES;

const HOURS = Array.from({ length: 25 }, (_, i) => {
  const hour = Math.floor(i / 2) + 8;
  const min = i % 2 === 0 ? "00" : "30";
  return `${hour.toString().padStart(2, '0')}:${min}`;
});

const DIAS_SEMANA_NOMES = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"];

// Altura (px) de cada linha de 30 minutos. Os cards ocupam a duração real da consulta.
const ROW_DAY_PX = 60;
const ROW_WEEK_PX = 56;
const DURATIONS = [30, 60, 90, 120] as const;
const QUICK_PROCEDURES = ["consulta", "retorno", "avaliacao", "avaliação"];

function suggestedDuration(procedures: string[]) {
  if (procedures.length === 0) return 30;
  const allQuick = procedures.every((p) => QUICK_PROCEDURES.includes(p.trim().toLowerCase()));
  return allQuick ? 30 : 60;
}

function timeLabel(date: Date) {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

type BlockedTime = {
  id: string;
  start: string;
  end: string;
  reason?: string | null;
};

export default function AgendaPage() {
  const [view, setView] = useState<"DIA" | "SEMANA" | "MES">("DIA");
  // No celular o formulário de agendamento fica recolhido até ser aberto.
  const [formOpen, setFormOpen] = useState(false);
  const [currentDate, setCurrentDate] = useState(new Date());
  
  // --- ESTADOS DO BANCO DE DADOS ---
  const [dbPatients, setDbPatients] = useState<any[]>([]);
  const [dbAppointments, setDbAppointments] = useState<any[]>([]);
  const [dbBlockedTimes, setDbBlockedTimes] = useState<BlockedTime[]>([]);
  const [editingAppointment, setEditingAppointment] = useState<any | null>(null);
  const [editingBlockedTime, setEditingBlockedTime] = useState<BlockedTime | null>(null);
  const [blockModalOpen, setBlockModalOpen] = useState(false);
  const [blockInitialDate, setBlockInitialDate] = useState<string | null>(null);
  
  // --- ESTADO DO FORMULÁRIO LATERAL ---
  const [searchPatient, setSearchPatient] = useState("");
  const [showPatientDropdown, setShowPatientDropdown] = useState(false);
  const [formData, setFormData] = useState({ 
    patientId: "", 
    procedures: [] as string[], 
    date: formatDate(new Date()), 
    time: "08:00", 
    room: "SALA A" as "SALA A" | "SALA B",
    durationMinutes: 30,
  });
  // Se a pessoa escolheu a duração manualmente, não sobrescrevemos pela sugestão do procedimento.
  const [durationTouched, setDurationTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  // Quem agendou: a comercial vem com o próprio nome; a Dra. escolhe (vazio = ela mesma).
  const scheduledByDefault = useScheduledByDefault();
  const [scheduledBy, setScheduledBy] = useState<string | null>(null);
  const scheduledByValue = scheduledBy ?? scheduledByDefault;

  // --- CARREGAR DADOS DA API ---
  const visibleRange = useMemo(() => {
    const start = new Date(currentDate);
    const end = new Date(currentDate);

    if (view === "DIA") {
      start.setHours(0, 0, 0, 0);
      end.setHours(23, 59, 59, 999);
    } else if (view === "SEMANA") {
      start.setDate(start.getDate() - start.getDay());
      start.setHours(0, 0, 0, 0);
      end.setTime(start.getTime());
      end.setDate(end.getDate() + 7);
      end.setMilliseconds(-1);
    } else {
      start.setDate(1);
      start.setHours(0, 0, 0, 0);
      end.setFullYear(start.getFullYear(), start.getMonth() + 1, 1);
      end.setHours(0, 0, 0, 0);
      end.setMilliseconds(-1);
    }

    return { start, end };
  }, [currentDate, view]);

  const loadPatients = useCallback(async () => {
    try {
      const res = await fetch("/api/patients?compact=true");
      const data = await res.json();
      setDbPatients(Array.isArray(data) ? data : (data.data || []));
    } catch (err) {
      console.error("Erro ao carregar pacientes", err);
    }
  }, []);

  const loadAppointments = useCallback(async () => {
    try {
      const params = new URLSearchParams({
        dateFrom: visibleRange.start.toISOString(),
        dateTo: visibleRange.end.toISOString(),
      });
      const res = await fetch(`/api/appointments?${params.toString()}`);
      const data = await res.json();
      setDbAppointments(Array.isArray(data) ? data : (data.data || []));
    } catch (err) {
      console.error("Erro ao carregar agenda", err);
    }
  }, [visibleRange]);

  const loadBlockedTimes = useCallback(async () => {
    try {
      const params = new URLSearchParams({
        dateFrom: visibleRange.start.toISOString(),
        dateTo: visibleRange.end.toISOString(),
      });
      const res = await fetch(`/api/blocked-times?${params.toString()}`);
      const data = await res.json();
      setDbBlockedTimes(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Erro ao carregar bloqueios da agenda", err);
    }
  }, [visibleRange]);

  useEffect(() => { void loadPatients(); }, [loadPatients]);
  useEffect(() => { void loadAppointments(); }, [loadAppointments]);
  useEffect(() => { void loadBlockedTimes(); }, [loadBlockedTimes]);

  // --- TRATAMENTO DOS DADOS PARA A TELA ---
  const parsedAppointments = useMemo(() => {
    return dbAppointments.filter(app => app.status !== "CANCELED").map(app => {
      const d = new Date(app.date);
      const duration = Number(app.durationMinutes) || 30;
      const end = new Date(d.getTime() + duration * 60_000);
      return {
        ...app,
        patientName: app.patient?.name || "Paciente Removido",
        localDate: formatDate(d),
        localTime: `${String(d.getHours()).padStart(2, '0')}:${d.getMinutes() < 30 ? '00' : '30'}`,
        // deslocamento dentro da linha de 30 min (ex.: 10:15 começa no meio da linha)
        offsetRatio: (d.getMinutes() % 30) / 30,
        slots: duration / 30,
        startMs: d.getTime(),
        endMs: end.getTime(),
        timeRange: `${timeLabel(d)}–${timeLabel(end)}`,
        uiRoom: app.room === "B" ? "SALA B" : "SALA A"
      };
    });
  }, [dbAppointments]);

  const filteredPatientsForSchedule = useMemo(() => {
    const term = searchPatient.trim().toLowerCase();
    const list = dbPatients
      .slice()
      .sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""), "pt-BR"));

    if (!term) return list;

    return list.filter((patient) =>
      [patient.name, patient.phone, patient.email]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term))
    );
  }, [dbPatients, searchPatient]);

  // --- DISPONIBILIDADE EM TEMPO REAL DO FORMULÁRIO ---
  const availability = useMemo(() => {
    if (!formData.date || !formData.time) return null;
    const [y, m, d] = formData.date.split("-").map(Number);
    const [h, min] = formData.time.split(":").map(Number);
    const start = new Date(y, m - 1, d, h, min, 0).getTime();
    const end = start + formData.durationMinutes * 60_000;
    const roomCode = formData.room;
    const overlapping = (room: string) =>
      parsedAppointments.find((a) => a.uiRoom === room && a.startMs < end && start < a.endMs);
    const blocked = dbBlockedTimes.find((b) => new Date(b.start).getTime() < end && start < new Date(b.end).getTime());
    const otherRoom = roomCode === "SALA A" ? "SALA B" : "SALA A";
    return {
      end: timeLabel(new Date(end)),
      conflict: overlapping(roomCode),
      blocked,
      otherRoom,
      otherRoomFree: !overlapping(otherRoom),
    };
  }, [formData.date, formData.time, formData.durationMinutes, formData.room, parsedAppointments, dbBlockedTimes]);

  const prefillSlot = (day: Date, hour: string, room?: "SALA A" | "SALA B") => {
    setFormData((prev) => ({ ...prev, date: formatDate(day), time: hour, ...(room ? { room } : {}) }));
    setFormOpen(true);
    if (typeof window !== "undefined" && window.innerWidth < 1280) window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // --- AUXILIARES DE DATA ---
  function formatDate(date: Date) {
    const yyyy = date.getFullYear();
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  const getDaysInMonth = (date: Date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const days = [];
    const lastDay = new Date(year, month + 1, 0).getDate();
    
    for (let i = 0; i < firstDay; i++) days.push(null);
    for (let i = 1; i <= lastDay; i++) days.push(new Date(year, month, i));
    return days;
  };

  const currentWeekDays = useMemo(() => {
    const start = new Date(currentDate);
    start.setDate(currentDate.getDate() - currentDate.getDay());
    return Array.from({ length: 7 }).map((_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [currentDate]);

  const getSlotRange = (day: Date, hour: string) => {
    const [h, min] = hour.split(":").map(Number);
    const start = new Date(day);
    start.setHours(h, min, 0, 0);
    const end = new Date(start.getTime() + 30 * 60 * 1000);
    return { start, end };
  };

  const getBlockedTimeForSlot = (day: Date, hour: string) => {
    const slot = getSlotRange(day, hour);
    return dbBlockedTimes.find((block) => {
      const start = new Date(block.start);
      const end = new Date(block.end);
      return start < slot.end && end > slot.start;
    });
  };

  const getBlockedTimesForDay = (day: Date) => {
    const startOfDay = new Date(day);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(startOfDay);
    endOfDay.setDate(endOfDay.getDate() + 1);

    return dbBlockedTimes.filter((block) => {
      const start = new Date(block.start);
      const end = new Date(block.end);
      return start < endOfDay && end > startOfDay;
    });
  };

  const openBlockModalFromForm = () => {
    if (!formData.date) return;
    const [y, m, d] = formData.date.split("-").map(Number);
    const [h, min] = formData.time.split(":").map(Number);
    const initial = new Date(y, m - 1, d, h, min, 0);
    setBlockInitialDate(initial.toISOString());
    setBlockModalOpen(true);
  };

  // --- LÓGICA DE NAVEGAÇÃO ---
  const handleHoje = () => {
    setCurrentDate(new Date());
    setFormData(prev => ({ ...prev, date: formatDate(new Date()) }));
  };

  const changeDate = (amount: number) => {
    const newDate = new Date(currentDate);
    if (view === "DIA") newDate.setDate(newDate.getDate() + amount);
    if (view === "SEMANA") newDate.setDate(newDate.getDate() + (amount * 7));
    if (view === "MES") newDate.setMonth(newDate.getMonth() + amount);
    setCurrentDate(newDate);
    
    if (view === "DIA") setFormData(prev => ({ ...prev, date: formatDate(newDate) }));
  };

  // --- SALVAR NOVO AGENDAMENTO (API) ---
  const handleCreateAppointment = async () => {
    if (!formData.patientId || formData.procedures.length === 0 || !formData.date || !formData.time) {
      return alert("Preencha o paciente, a data, o horário e adicione pelo menos um procedimento.");
    }

    if (availability?.conflict) {
      return alert(`${formData.room} já está ocupada das ${availability.conflict.timeRange} (${availability.conflict.patientName}).${availability.otherRoomFree ? ` A ${availability.otherRoom} está livre nesse horário.` : ""}`);
    }

    const [y, m, d] = formData.date.split('-');
    const [h, min] = formData.time.split(':');
    const dateObj = new Date(Number(y), Number(m)-1, Number(d), Number(h), Number(min), 0);

    setSaving(true);
    try {
      const res = await fetch("/api/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientId: formData.patientId,
          date: dateObj.toISOString(),
          durationMinutes: formData.durationMinutes,
          procedureName: formData.procedures.join(" + "),
          room: formData.room === "SALA B" ? "B" : "A",
          status: "SCHEDULED",
          paymentStatus: "PENDING",
          price: null,
          notes: null,
          sellerId: scheduledByValue,
        })
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        const errMsg = data?.error?.formErrors?.[0] ?? data?.error ?? data?.message ?? "Erro desconhecido na API";
        throw new Error(errMsg);
      }
      
      setSearchPatient("");
      setShowPatientDropdown(false);
      setFormData(prev => ({ ...prev, patientId: "", procedures: [], durationMinutes: 30 }));
      setDurationTouched(false);
      loadAppointments();
    } catch (err: any) {
      alert(`Ocorreu um erro ao agendar:\n${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  // --- ARRASTAR E SOLTAR (API) ---
  const onDragStart = (e: React.DragEvent, id: string) => {
    e.dataTransfer.setData("appointmentId", id);
  };

  const handleDrop = async (e: React.DragEvent, targetDate: string, targetTime?: string, targetRoom?: "SALA A" | "SALA B") => {
    e.preventDefault();
    const id = e.dataTransfer.getData("appointmentId");
    const app = dbAppointments.find(a => a.id === id);
    if(!app) return;

    const [y, m, d] = targetDate.split('-');
    let h = 8, min = 0;
    if (targetTime) {
      const parts = targetTime.split(':');
      h = parseInt(parts[0]);
      min = parseInt(parts[1]);
    } else {
      const oldD = new Date(app.date);
      h = oldD.getHours();
      min = oldD.getMinutes();
    }

    const newDate = new Date(Number(y), Number(m)-1, Number(d), h, min, 0);

    try {
      const res = await fetch(`/api/appointments/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: newDate.toISOString(),
          room: targetRoom ? (targetRoom === "SALA B" ? "B" : "A") : app.room
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || data?.message || "Não foi possível mover o agendamento.");
      }
      void loadAppointments();
    } catch(err) {
      alert(err instanceof Error ? err.message : "Não foi possível mover o agendamento.");
    }
  };

  return (
    <div className="flex flex-col text-[12px] text-brand-strong xl:h-screen xl:flex-row xl:overflow-hidden">
      
      {/* SIDEBAR AGENDAMENTO */}
      <aside className="z-30 flex flex-col border-b border-brand-champagne bg-brand-surface px-4 py-4 sm:px-6 xl:w-80 xl:shrink-0 xl:overflow-y-auto xl:border-b-0 xl:border-r xl:p-6">
        <div className="flex items-center justify-between xl:mb-6">
          <h2 className="text-[24px] leading-tight"><span className="xl:hidden">{formOpen ? "Novo agendamento" : "Agenda"}</span><span className="hidden xl:inline">Novo agendamento</span></h2>
          <button type="button" onClick={() => setFormOpen((v) => !v)} className="btn-secondary h-9 px-3 xl:hidden" aria-expanded={formOpen}>
            {formOpen ? <><X size={14} /> Fechar</> : <><Plus size={14} /> Agendar consulta</>}
          </button>
        </div>

        <div className={`mt-4 flex-1 space-y-5 xl:mt-0 xl:block ${formOpen ?"block":"hidden"}`}>
          <div className="space-y-1 relative">
            <label>Paciente</label>
            <input
              value={searchPatient}
              onFocus={() => setShowPatientDropdown(true)}
              onChange={e => {
                const value = e.target.value;
                setSearchPatient(value);
                setShowPatientDropdown(true);

                const exact = dbPatients.find(p => String(p.name || "").toLowerCase() === value.trim().toLowerCase());
                setFormData({ ...formData, patientId: exact?.id || "" });
              }}
              placeholder="Buscar ou selecionar paciente..."
              className="h-11 w-full border px-3 text-[14px]"
            />
            {showPatientDropdown && (
              <div className="absolute left-0 right-0 top-full z-[80] mt-2 max-h-64 overflow-y-auto rounded-md border border-brand-champagne/70 bg-brand-surface shadow-[0_18px_45px_rgba(100,28,44,.14)]">
                {filteredPatientsForSchedule.length === 0 ? (
                  <div className="px-4 py-3 text-[11px] text-brand-text/60">Nenhum paciente encontrado.</div>
                ) : (
                  filteredPatientsForSchedule.map((patient) => (
                    <button
                      key={patient.id}
                      type="button"
                      onClick={() => {
                        setSearchPatient(patient.name || "");
                        setFormData({ ...formData, patientId: patient.id });
                        setShowPatientDropdown(false);
                      }}
                      className="block w-full border-b border-brand-background px-4 py-3 text-left text-[14px] text-brand-strong hover:bg-brand-background"
                    >
                      {patient.name}
                      {patient.phone && <span className="ml-2 font-normal text-brand-text/55">{patient.phone}</span>}
                    </button>
                  ))
                )}
              </div>
            )}
            {formData.patientId && (
              <button
                type="button"
                onClick={() => {
                  setSearchPatient("");
                  setFormData({ ...formData, patientId: "" });
                }}
                className="micro-label mt-2 text-brand-primary/70"
              >
                Limpar paciente
              </button>
            )}
          </div>

          <div className="space-y-2">
            <label>Procedimentos</label>
            <select 
              value="" 
              onChange={e => {
                const val = e.target.value;
                if (val && !formData.procedures.includes(val)) {
                  const procedures = [...formData.procedures, val];
                  setFormData({...formData, procedures, durationMinutes: durationTouched ? formData.durationMinutes : suggestedDuration(procedures)});
                }
              }} 
              className="h-11 w-full border px-3 text-[14px]"
            >
              <option value="">Adicionar procedimento...</option>
              {PROCEDIMENTOS.map(p => <option key={p} value={p}>{p}</option>)}
            </select>
            
            <div className="flex flex-wrap gap-1.5 mt-2">
              {formData.procedures.map(proc => (
                <span key={proc} className="inline-flex items-center gap-1.5 bg-brand-background border border-brand-champagne/70 text-brand-primary text-[12px] px-2 py-1 rounded">
                  {proc}
                  <button type="button" onClick={() => setFormData({...formData, procedures: formData.procedures.filter(p => p !== proc)})} className="hover:text-brand-ruby transition-colors">
                    <X size={10} strokeWidth={3} />
                  </button>
                </span>
              ))}
              {formData.procedures.length === 0 && (
                <span className="text-[12px] text-brand-taupe">Nenhum procedimento escolhido</span>
              )}
            </div>
          </div>

          <div className="space-y-1">
             <label>Data</label>
             <input 
               type="date" 
               value={formData.date} 
               onChange={e => {
                 setFormData({...formData, date: e.target.value});
                 if(e.target.value) {
                   const [y, m, d] = e.target.value.split('-');
                   setCurrentDate(new Date(Number(y), Number(m)-1, Number(d)));
                   setView("DIA");
                 }
               }} 
               className="w-full py-1.5 border-b border-brand-champagne/70 bg-transparent outline-none focus:border-brand-primary transition-colors" 
             />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label>Horário</label>
              <select
                value={formData.time}
                onChange={e => setFormData(prev => ({ ...prev, time: e.target.value }))}
                aria-label="Horário do agendamento"
                className="w-full py-1.5 border-b border-brand-champagne/70 bg-transparent outline-none focus:border-brand-primary transition-colors cursor-pointer"
              >
                {HOURS.map(hour => (
                  <option key={hour} value={hour}>{hour}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label>Sala</label>
              <select 
                value={formData.room} 
                onChange={e => setFormData({...formData, room: e.target.value as any})} 
                className="w-full py-1.5 border-b border-brand-champagne/70 bg-transparent outline-none focus:border-brand-primary transition-colors"
              >
                <option value="SALA A">SALA A</option>
                <option value="SALA B">SALA B</option>
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label>Duração</label>
            <div className="grid grid-cols-4 gap-1">
              {DURATIONS.map((minutes) => (
                <button
                  key={minutes}
                  type="button"
                  onClick={() => { setDurationTouched(true); setFormData(prev => ({ ...prev, durationMinutes: minutes })); }}
                  className={`py-1.5 text-[11px] font-semibold border rounded-sm transition-colors ${formData.durationMinutes === minutes ?"bg-brand-primary text-brand-background border-brand-primary":"border-brand-champagne/70 text-brand-text hover:border-brand-primary"}`}
                >
                  {minutes < 60 ? `${minutes}min` : `${Math.floor(minutes / 60)}h${minutes % 60 ? String(minutes % 60) : ""}`}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="scheduled-by">Agendado por</label>
            <ScheduledBySelect
              id="scheduled-by"
              value={scheduledByValue}
              onChange={setScheduledBy}
              className="w-full py-1.5 border-b border-brand-champagne/70 bg-transparent outline-none focus:border-brand-primary transition-colors cursor-pointer"
            />
          </div>

          {availability && (
            <div className={`rounded-sm border px-3 py-2 text-[11px] leading-relaxed ${availability.conflict || availability.blocked ?"border-brand-ruby/20 bg-brand-ruby/5 text-brand-ruby":"border-brand-success/25 bg-brand-success/10 text-brand-success"}`}>
              {availability.conflict ? (
                <>
                  <strong>{formData.room} ocupada</strong> das {availability.conflict.timeRange} por {availability.conflict.patientName}.
                  {availability.otherRoomFree && (
                    <button type="button" onClick={() => setFormData(prev => ({ ...prev, room: availability.otherRoom as "SALA A" | "SALA B" }))} className="mt-1 block font-semibold underline">
                      Usar {availability.otherRoom} (livre)
                    </button>
                  )}
                </>
              ) : availability.blocked ? (
                <><strong>Horário bloqueado:</strong> {availability.blocked.reason || "indisponível"}.</>
              ) : (
                <>✓ {formData.room} livre • {formData.time} às {availability.end}</>
              )}
            </div>
          )}

          <button 
            onClick={handleCreateAppointment} 
            disabled={saving}
            className="btn-primary w-full mt-6 disabled:opacity-50"
          >
            {saving ? "Agendando…" : "Agendar consulta"}
          </button>

          <button
            type="button"
            onClick={openBlockModalFromForm}
            className="btn-secondary mt-2 w-full h-11 flex items-center justify-center gap-2"
          >
            <CalendarOff size={14} /> Bloquear horário / diária
          </button>
          <p className="mt-2 text-[11px] leading-relaxed text-brand-taupe">
            Use para marcar dias em outras clínicas, compromissos ou períodos indisponíveis.
          </p>
        </div>
      </aside>

      {/* ÁREA DA AGENDA */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="z-20 flex flex-col gap-3 border-b border-brand-champagne bg-brand-background px-4 py-4 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
          <div>
            <h1 className="font-serif text-[26px] leading-tight text-brand-strong first-letter:uppercase sm:text-[30px]">
              {currentDate.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex rounded border border-brand-champagne bg-brand-surface-muted p-0.5">
              {(["DIA", "SEMANA", "MES"] as const).map((t) => (
                <button 
                  key={t} 
                  onClick={() => setView(t)} 
                  className={`rounded-[3px] px-4 py-1.5 text-[12px] transition-colors ${view === t ?"bg-brand-surface font-medium text-brand-primary":"text-brand-text hover:text-brand-strong"}`}
                >
                  {t === "DIA" ? "Dia" : t === "SEMANA" ? "Semana" : "Mês"}
                </button>
              ))}
            </div>

            <div className="flex items-center rounded border border-brand-champagne bg-brand-surface">
              <button onClick={() => changeDate(-1)} className="p-2 text-brand-taupe transition-colors hover:text-brand-primary" aria-label="Anterior"><ChevronLeft size={16}/></button>
              <button onClick={handleHoje} className="border-x border-brand-champagne px-3 py-1.5 text-[12px] transition-colors hover:text-brand-primary">Hoje</button>
              <button onClick={() => changeDate(1)} className="p-2 text-brand-taupe transition-colors hover:text-brand-primary" aria-label="Próximo"><ChevronRight size={16}/></button>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-x-auto p-3 sm:p-6 xl:overflow-y-auto">
          <div className="mx-auto max-w-400 overflow-hidden rounded-md border border-brand-champagne bg-brand-surface">
            
            {/* --- VISUALIZAÇÃO DIA --- */}
            {view === "DIA" && (
              <>
                <div className="flex bg-brand-surface border-b border-brand-champagne/70 ml-16 sticky top-0 z-30">
                  <div className="flex-1 py-3 text-center border-r border-brand-champagne/70 bg-brand-surface"><span className="text-[12px] font-medium text-brand-primary">Sala A <span className="font-normal text-brand-taupe">avançada</span></span></div>
                  <div className="flex-1 py-3 text-center bg-brand-surface"><span className="text-[12px] font-medium text-brand-primary">Sala B <span className="font-normal text-brand-taupe">básica</span></span></div>
                </div>
                <div className="divide-y divide-brand-champagne/40">
                  {HOURS.map(hour => (
                    <div key={hour} className="flex group/row" style={{ height: ROW_DAY_PX }}>
                      <div className="w-16 py-4 border-r border-brand-champagne/70 flex justify-center items-start bg-brand-background font-sans text-[11px] text-brand-taupe font-medium">{hour}</div>
                      <div className="flex-1 border-r border-brand-champagne/40 relative p-1 transition-colors hover:bg-brand-surface-muted/50 cursor-pointer" onClick={() => prefillSlot(currentDate, hour, "SALA A")} title={`Agendar ${hour} na Sala A`} onDragOver={e => e.preventDefault()} onDrop={e => handleDrop(e, formatDate(currentDate), hour, "SALA A")}>
                        {getBlockedTimeForSlot(currentDate, hour) && (
                          <BlockedSlotCard
                            block={getBlockedTimeForSlot(currentDate, hour)!}
                            onClick={() => setEditingBlockedTime(getBlockedTimeForSlot(currentDate, hour)!)}
                          />
                        )}
                        {parsedAppointments.filter(a => a.localTime === hour && a.uiRoom === "SALA A" && a.localDate === formatDate(currentDate)).map(app => (
                          <AppointmentCard key={app.id} app={app} rowPx={ROW_DAY_PX} onDragStart={onDragStart} onClick={() => setEditingAppointment(app)} />
                        ))}
                      </div>
                      <div className="flex-1 relative p-1 transition-colors hover:bg-brand-surface-muted/50 cursor-pointer" onClick={() => prefillSlot(currentDate, hour, "SALA B")} title={`Agendar ${hour} na Sala B`} onDragOver={e => e.preventDefault()} onDrop={e => handleDrop(e, formatDate(currentDate), hour, "SALA B")}>
                        {getBlockedTimeForSlot(currentDate, hour) && (
                          <BlockedSlotCard
                            block={getBlockedTimeForSlot(currentDate, hour)!}
                            onClick={() => setEditingBlockedTime(getBlockedTimeForSlot(currentDate, hour)!)}
                          />
                        )}
                        {parsedAppointments.filter(a => a.localTime === hour && a.uiRoom === "SALA B" && a.localDate === formatDate(currentDate)).map(app => (
                          <AppointmentCard key={app.id} app={app} rowPx={ROW_DAY_PX} onDragStart={onDragStart} onClick={() => setEditingAppointment(app)} />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}

            {/* --- VISUALIZAÇÃO SEMANA --- */}
            {view === "SEMANA" && (
              <div className="min-w-[760px]">
                <div className="grid grid-cols-8 border-b border-brand-champagne/70 bg-brand-surface sticky top-0 z-30">
                  <div className="w-16 border-r border-brand-champagne/70"></div>
                  {currentWeekDays.map(day => (
                    <div key={day.toString()} className="flex-1 py-3 text-center border-r border-brand-champagne/70 last:border-0">
                      <span className="text-[12px] text-brand-text">{DIAS_SEMANA_NOMES[day.getDay()]} <span className="font-serif text-[16px] text-brand-primary">{day.getDate()}</span></span>
                    </div>
                  ))}
                </div>
                <div className="divide-y divide-brand-champagne/40">
                  {HOURS.map(hour => (
                    <div key={hour} className="flex" style={{ height: ROW_WEEK_PX }}>
                      <div className="w-16 flex justify-center items-center border-r border-brand-champagne/70 bg-brand-background font-sans text-[11px] text-brand-taupe font-medium">{hour}</div>
                      {currentWeekDays.map(day => (
                        <div key={day.toString()} className="flex-1 border-r border-brand-champagne/40 last:border-0 relative p-0.5 transition-colors hover:bg-brand-surface-muted/50 cursor-pointer" onClick={() => prefillSlot(day, hour)} onDragOver={e => e.preventDefault()} onDrop={e => handleDrop(e, formatDate(day), hour)}>
                          {getBlockedTimeForSlot(day, hour) && (
                            <BlockedSlotCard
                              block={getBlockedTimeForSlot(day, hour)!}
                              compact
                              onClick={() => setEditingBlockedTime(getBlockedTimeForSlot(day, hour)!)}
                            />
                          )}
                          {parsedAppointments.filter(a => a.localTime === hour && a.localDate === formatDate(day)).map(app => (
                            <AppointmentCard key={app.id} app={app} rowPx={ROW_WEEK_PX} onDragStart={onDragStart} compact onClick={() => setEditingAppointment(app)} />
                          ))}
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* --- VISUALIZAÇÃO MÊS --- */}
            {view === "MES" && (
              <div className="grid min-w-[560px] grid-cols-7 border-collapse">
                {DIAS_SEMANA_NOMES.map(dia => (
                  <div key={dia} className="py-3 text-center border-b border-r border-brand-champagne/70 bg-brand-surface text-[11px] font-semibold text-brand-primary">{dia}</div>
                ))}
                {getDaysInMonth(currentDate).map((day, i) => (
                  <div 
                    key={i} 
                    className={`min-h-27.5 p-2 border-b border-r border-brand-surface-muted transition-colors relative group/day ${day ? 'cursor-pointer hover:bg-brand-background' : ''}`}
                    onDragOver={e => e.preventDefault()} 
                    onDrop={e => day && handleDrop(e, formatDate(day))}
                    onClick={() => {
                      if (day) {
                        setCurrentDate(day);
                        setFormData(prev => ({ ...prev, date: formatDate(day) }));
                        setView("DIA");
                      }
                    }}
                  >
                    {day && (
                      <>
                        <span className={`text-[13px] font-sans font-semibold w-6 h-6 flex items-center justify-center rounded-full transition-colors ${day.toDateString() === new Date().toDateString() ? 'bg-brand-primary text-brand-background' : 'text-brand-strong group-hover/day:bg-brand-champagne/50'}`}>
                          {day.getDate()}
                        </span>
                        <div className="mt-1 space-y-1">
                          {getBlockedTimesForDay(day).map((block) => (
                            <button
                              key={`block-${block.id}`}
                              type="button"
                              onClick={(e) => { e.stopPropagation(); setEditingBlockedTime(block); }}
                              className="micro-label w-full bg-brand-ruby/5 border border-brand-ruby/20 text-brand-primary p-1.5 text-left truncate shadow-sm border-l-2 border-l-[#641C2C] hover:bg-brand-ruby/10 transition-colors flex items-center gap-1"
                            >
                              <CalendarOff size={9} className="shrink-0" />
                              <span className="truncate">{formatBlockedTimeLabel(block)}</span>
                            </button>
                          ))}
                          {parsedAppointments.filter(a => a.localDate === formatDate(day)).map(app => (
                            <div 
                              key={app.id} 
                              draggable 
                              onDragStart={e => { e.stopPropagation(); onDragStart(e, app.id); }} 
                              onClick={(e) => { e.stopPropagation(); setEditingAppointment(app); }} 
                              className="micro-label bg-brand-surface border border-brand-champagne/70 text-brand-strong p-1.5 truncate cursor-move shadow-sm border-l-2 border-l-[#641C2C] hover:bg-brand-background transition-colors"
                            >
                              <span className="text-brand-primary mr-1">{app.localTime}</span> 
                              {app.patientName.split(' ')[0]}
                            </div>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </main>
      </div>

      {/* 🛡️ MODAL PARA EXCLUIR / EDITAR */}
      <AppointmentEditModal
        open={!!editingAppointment}
        appointment={editingAppointment}
        onClose={() => setEditingAppointment(null)}
        onSaved={loadAppointments}
      />

      <BlockedTimeQuickModal
        open={blockModalOpen}
        initialDate={blockInitialDate}
        onClose={() => setBlockModalOpen(false)}
        onSaved={loadBlockedTimes}
      />

      <BlockedTimeEditModal
        open={!!editingBlockedTime}
        blockedTime={editingBlockedTime}
        onClose={() => setEditingBlockedTime(null)}
        onSaved={loadBlockedTimes}
      />
    </div>
  );
}

function formatBlockedTimeLabel(block: BlockedTime) {
  const start = new Date(block.start);
  const end = new Date(block.end);
  const time = `${start.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}–${end.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;
  return `${time} • ${block.reason?.trim() || "Bloqueado"}`;
}

function BlockedSlotCard({ block, compact, onClick }: { block: BlockedTime; compact?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={(e) => { e.stopPropagation(); onClick(); }}
      className="absolute inset-x-1 top-0.5 bottom-0.5 z-10 border border-brand-ruby/20 border-l-4 border-l-[#641C2C] bg-brand-ruby/5/95 px-2 text-left shadow-sm transition hover:bg-brand-ruby/10"
      title={formatBlockedTimeLabel(block)}
    >
      <div className="flex items-center gap-1 text-brand-primary">
        <CalendarOff size={compact ? 10 : 11} className="shrink-0" />
        <span className={`${compact ?"text-[11px]":"text-[11px]"} font-semibold truncate`}>
          {block.reason?.trim() || "Bloqueado"}
        </span>
      </div>
    </button>
  );
}

// --- CARD REFINADO ---
const STATUS_STYLE: Record<string, string> = {
  CONFIRMED: "border-l-emerald-600",
  COMPLETED: "border-l-slate-400 opacity-80",
  NO_SHOW: "border-l-red-500",
  RETURN: "border-l-[#C8A35F]",
  FIT_IN: "border-l-sky-600",
};

function AppointmentCard({ app, onDragStart, compact, onClick, rowPx }: any) {
  // O card ocupa exatamente a duração da consulta (ex.: 60 min = 2 linhas),
  // assim fica visível que o horário seguinte da sala está ocupado.
  const top = 2 + (app.offsetRatio || 0) * rowPx;
  const height = Math.max(rowPx * (app.slots || 1) - 4, 24);
  // O conteúdo se ajusta à altura do card: consulta curta mostra tudo em uma linha;
  // a partir de ~1h os dados ficam empilhados. Nada é cortado no meio da letra.
  const roomy = height >= 76;
  const base = `absolute inset-x-1 bg-brand-surface border border-brand-champagne/70 shadow-sm cursor-move border-l-4 border-l-[#641C2C] ${STATUS_STYLE[app.status] || ""} z-20 transition-all hover:shadow-md hover:border-brand-primary group/card rounded-sm overflow-hidden`;
  const title = `${app.patientName} • ${app.timeRange}${app.procedureName ? ` • ${app.procedureName}` : ""}${app.createdByName ? ` • agendado por ${app.createdByName}` : ""}`;
  const handlers = {
    draggable: true,
    onDragStart: (e: React.DragEvent) => { e.stopPropagation(); onDragStart(e, app.id); },
    onClick: (e: React.MouseEvent) => { e.stopPropagation(); onClick(); },
  };

  if (!roomy) {
    return (
      // Coluna estreita (semana, celular): nome e horário um embaixo do outro.
      // Coluna larga: tudo em uma linha, com procedimento e quem agendou.
      <div {...handlers} style={{ top, height }} title={title} className={`${base} @container flex items-center`}>
        <div className={`flex w-full min-w-0 flex-col justify-center gap-0.5 px-1.5 ${compact ? "" : "@min-[300px]:flex-row @min-[300px]:items-center @min-[300px]:gap-2 @min-[300px]:px-2.5"}`}>
          <span className="truncate text-[12px] font-semibold leading-tight text-brand-strong @min-[300px]:max-w-[45%] @min-[300px]:shrink-0">{app.patientName}</span>
          <span className="truncate text-[11px] font-semibold leading-tight tabular-nums text-brand-primary @min-[300px]:shrink-0 @min-[300px]:overflow-visible">{app.timeRange}</span>
          {!compact && app.procedureName && <span className="hidden min-w-0 flex-1 truncate text-[11px] leading-tight text-brand-taupe @min-[300px]:block">{app.procedureName}</span>}
          {!compact && app.createdByName && <span className="ml-auto hidden max-w-[30%] shrink-0 truncate text-[11px] leading-tight text-brand-taupe @min-[480px]:block">por {app.createdByName}</span>}
        </div>
      </div>
    );
  }

  return (
    <div {...handlers} style={{ top, height }} title={title} className={`${base} flex flex-col gap-0.5 ${compact ? "p-1.5" : "p-2"}`}>
      <p className="truncate text-[12px] font-semibold leading-tight text-brand-strong">{app.patientName}</p>
      <p className="text-[11px] font-semibold leading-tight tabular-nums text-brand-primary">{app.timeRange}</p>
      {app.procedureName && <p className="truncate text-[11px] leading-tight text-brand-taupe">{app.procedureName}</p>}
      {!compact && app.createdByName && <p className="mt-auto truncate text-[11px] font-semibold leading-tight text-brand-taupe">por {app.createdByName}</p>}
    </div>
  );
}
