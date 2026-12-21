import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { createAuditLog } from "@/lib/audit";

type Params = { params: Promise<{ id: string }> };

function cleanText(value: unknown) {
  return String(value ?? "").trim();
}

/** Edita uma mensagem pronta. */
export async function PATCH(req: NextRequest, { params }: Params) {
  const guard = await requireUser();
  if ("error" in guard) return guard.error;
  const { id } = await params;
  const body = await req.json().catch(() => ({}));

  const before = await prisma.whatsAppTemplate.findUnique({ where: { id } });
  if (!before) return NextResponse.json({ error: "Mensagem não encontrada." }, { status: 404 });

  const title = cleanText(body.title);
  const content = cleanText(body.content);
  const category = cleanText(body.category) || "Geral";
  const time = cleanText(body.defaultTime);
  if (!title) return NextResponse.json({ error: "Informe um título para a mensagem." }, { status: 400 });
  if (!content) return NextResponse.json({ error: "Informe o texto da mensagem." }, { status: 400 });
  if (time && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) {
    return NextResponse.json({ error: "Informe um horário válido no formato HH:mm." }, { status: 400 });
  }

  const updated = await prisma.whatsAppTemplate.update({
    where: { id },
    data: { title, content, category, defaultTime: time || null },
  });

  await createAuditLog({
    action: "UPDATE",
    entity: "WhatsAppTemplate",
    entityId: id,
    description: `Mensagem pronta editada: ${updated.title}`,
    beforeJson: before,
    afterJson: updated,
  }).catch(() => null);

  return NextResponse.json({ ...updated, defaultTime: updated.defaultTime || "" });
}

/** Arquiva a mensagem (some da lista, mas continua guardada no banco). */
export async function DELETE(_req: NextRequest, { params }: Params) {
  const guard = await requireUser();
  if ("error" in guard) return guard.error;
  const { id } = await params;

  const before = await prisma.whatsAppTemplate.findUnique({ where: { id } });
  if (!before) return NextResponse.json({ error: "Mensagem não encontrada." }, { status: 404 });

  await prisma.whatsAppTemplate.update({ where: { id }, data: { isActive: false } });

  await createAuditLog({
    action: "DELETE",
    entity: "WhatsAppTemplate",
    entityId: id,
    description: `Mensagem pronta arquivada: ${before.title}`,
    beforeJson: before,
  }).catch(() => null);

  return NextResponse.json({ ok: true });
}
