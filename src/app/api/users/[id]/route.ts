import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { hashPassword, validatePasswordStrength } from "@/lib/password";

type Ctx = { params: Promise<{ id: string }> };

const select = {
  id: true,
  name: true,
  username: true,
  role: true,
  jobTitle: true,
  isActive: true,
  lastLoginAt: true,
  createdAt: true,
} as const;

const updateSchema = z.object({
  name: z.string().trim().min(2).optional(),
  role: z.enum(["ADMIN", "COMERCIAL"]).optional(),
  jobTitle: z.string().trim().max(80).nullable().optional(),
  isActive: z.boolean().optional(),
  password: z.string().optional(),
});

export async function PATCH(req: NextRequest, ctx: Ctx) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;
  const { id } = await ctx.params;

  const parsed = updateSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Dados inválidos" }, { status: 400 });
  const data = parsed.data;

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) return NextResponse.json({ error: "Usuário não encontrado" }, { status: 404 });

  // Nunca deixar o sistema sem nenhum ADMIN ativo.
  const losingAdmin = target.role === "ADMIN" && (data.role === "COMERCIAL" || data.isActive === false);
  if (losingAdmin) {
    const otherAdmins = await prisma.user.count({ where: { role: "ADMIN", isActive: true, id: { not: id } } });
    if (otherAdmins === 0) {
      return NextResponse.json({ error: "É preciso manter pelo menos uma conta ADMIN ativa." }, { status: 400 });
    }
  }

  let passwordHash: string | undefined;
  if (data.password) {
    const weak = validatePasswordStrength(data.password);
    if (weak) return NextResponse.json({ error: weak }, { status: 400 });
    passwordHash = hashPassword(data.password);
  }

  const user = await prisma.user.update({
    where: { id },
    data: {
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.role !== undefined ? { role: data.role } : {}),
      ...(data.jobTitle !== undefined ? { jobTitle: data.jobTitle } : {}),
      ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
      ...(passwordHash ? { passwordHash } : {}),
    },
    select,
  });

  return NextResponse.json(user);
}
