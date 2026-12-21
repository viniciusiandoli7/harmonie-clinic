import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { createAuditLog } from "@/lib/audit";
import { PLAYBOOK_TEMPLATES } from "@/lib/whatsappPlaybook";

/**
 * Adiciona os modelos do playbook comercial. Só cria os que ainda não existem
 * (mesmo título, ativo ou arquivado): nenhuma mensagem já salva é alterada.
 */
export async function POST() {
  const guard = await requireUser();
  if ("error" in guard) return guard.error;

  const existing = await prisma.whatsAppTemplate.findMany({ select: { title: true } });
  const titles = new Set(existing.map((t) => t.title.trim().toLowerCase()));
  const missing = PLAYBOOK_TEMPLATES.filter((t) => !titles.has(t.title.trim().toLowerCase()));

  if (missing.length) {
    await prisma.whatsAppTemplate.createMany({
      data: missing.map((t) => ({ category: t.category, title: t.title, content: t.content, isActive: true })),
    });
    await createAuditLog({
      action: "CREATE",
      entity: "WhatsAppTemplate",
      entityId: "playbook",
      description: `${missing.length} mensagens do playbook comercial adicionadas`,
    }).catch(() => null);
  }

  return NextResponse.json({ added: missing.length, skipped: PLAYBOOK_TEMPLATES.length - missing.length });
}
