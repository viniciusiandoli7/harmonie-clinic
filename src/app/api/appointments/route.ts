import { getActor } from "@/lib/session";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import {
  createAppointment,
  getAppointments,
  AppointmentConflictError,
} from "@/services/appointmentService";
import { createAppointmentSchema } from "@/validators/appointmentValidator";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { resolveSeller } from "@/lib/seller";
import { reserveInventoryForAppointmentRaw } from "@/lib/inventorySql";
import { BlockedTimeConflictError } from "@/services/blockedTimeService";
import { isAppointmentStatusSchemaError, repairAppointmentStatusSchema } from "@/lib/appointmentStatusSchema";


function normalizeProcedureName(value?: string | null) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function splitProcedures(value?: string | null) {
  return String(value || "")
    .split("+")
    .map((item) => item.trim())
    .filter(Boolean);
}

async function linkInventoryToAppointment(params: {
  patientId: string;
  procedureName?: string | null;
  appointmentDate: Date;
}) {
  const procedures = splitProcedures(params.procedureName)
    .filter((procedure) => !["consulta", "retorno"].includes(normalizeProcedureName(procedure)));

  if (procedures.length === 0) return;

  const patient = await prisma.patient.findUnique({
    where: { id: params.patientId },
    select: { name: true },
  });

  if (!patient) return;

  for (const procedure of procedures) {
    try {
      const updated = await reserveInventoryForAppointmentRaw(prisma as any, {
        patientName: patient.name,
        procedureName: procedure,
        appointmentDate: params.appointmentDate,
      });

      if (updated) {
        await (prisma as any).auditLog.create({
          data: {
            action: "UPDATE",
            entity: "InventoryItem",
            entityId: updated.id,
            description: `Estoque reservado pela agenda: ${updated.product} • ${patient.name}`,
            userName: (await getActor())?.name || "Sistema",
            afterJson: updated,
          },
        });
      }
    } catch (error) {
      console.warn("Não foi possível vincular estoque ao agendamento:", procedure, error);
    }
  }
}

/** Comercial escolhida em "Agendado por"; sem escolha, o registro automático usa quem está logado. */
async function scheduledByFrom(sellerId: string | undefined) {
  const actor = await getActor();
  if (sellerId === undefined || !actor?.id) return undefined;
  return resolveSeller(sellerId, { id: actor.id, name: actor.name });
}

const statusSchema = z.enum(["SCHEDULED", "CONFIRMED", "COMPLETED", "NO_SHOW", "RESCHEDULED", "CANCELED", "RETURN", "FIT_IN"]);

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  try {
    const url = new URL(req.url);

    const patientId = url.searchParams.get("patientId") ?? undefined;
    const statusParam = url.searchParams.get("status");
    const dateFromStr = url.searchParams.get("dateFrom");
    const dateToStr = url.searchParams.get("dateTo");
    const limitParam = Number(url.searchParams.get("limit") || 0);
    const order = url.searchParams.get("order") === "desc" ? "desc" : "asc";

    const status = statusParam ? statusSchema.parse(statusParam) : undefined;

    const dateFrom = dateFromStr ? new Date(dateFromStr) : undefined;
    const dateTo = dateToStr ? new Date(dateToStr) : undefined;

    const data = await getAppointments({
      patientId,
      status,
      dateFrom: dateFrom && !isNaN(dateFrom.getTime()) ? dateFrom : undefined,
      dateTo: dateTo && !isNaN(dateTo.getTime()) ? dateTo : undefined,
      limit: Number.isFinite(limitParam) && limitParam > 0 ? limitParam : undefined,
      order,
    });

    return NextResponse.json(data);
  } catch (error: any) {
    if (error?.name === "ZodError") {
      return NextResponse.json({ error: error.errors }, { status: 400 });
    }

    console.error("ERRO GET /api/appointments:", error);
    return NextResponse.json({ error: "Erro ao listar" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  try {
    const body = await req.json();

    // 🛡️ REFINAMENTO: Log para debugar o que o frontend está enviando
    const parsed = createAppointmentSchema
      .extend({
        room: z.enum(["A", "B"]).optional(),
      })
      .parse(body);

    const createData = {
      patientId: parsed.patientId,
      date: parsed.date, // O validator deve garantir que é uma data válida ISO-8601
      status: parsed.status,
      durationMinutes: parsed.durationMinutes,
      notes: parsed.notes ?? null,
      procedureName: parsed.procedureName ?? null,
      price: parsed.price ?? null,
      paymentStatus: parsed.paymentStatus,
      room: parsed.room ?? "A" as const,
      scheduledBy: await scheduledByFrom(parsed.sellerId),
    };

    let appointment;
    try {
      appointment = await createAppointment(createData);
    } catch (error) {
      if (!isAppointmentStatusSchemaError(error)) throw error;

      console.warn("Enums da agenda ausentes/incompletos. Aplicando reparo restrito aos status e repetindo a criação.");
      await repairAppointmentStatusSchema();
      appointment = await createAppointment(createData);
    }

    await linkInventoryToAppointment({
      patientId: parsed.patientId,
      procedureName: parsed.procedureName ?? null,
      appointmentDate: new Date(parsed.date),
    });

    return NextResponse.json(appointment, { status: 201 });
  } catch (error: any) {
    if (error?.name === "ZodError") {
      console.error("Erro de Validação (Zod):", error.errors);
      return NextResponse.json({ error: "Dados inválidos", details: error.errors }, { status: 400 });
    }

    if (error instanceof AppointmentConflictError || error instanceof BlockedTimeConflictError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }

    console.error("ERRO POST /api/appointments:", error);
    return NextResponse.json({ error: "Erro interno ao criar agendamento" }, { status: 500 });
  }
}