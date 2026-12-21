import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { hashPassword, validatePasswordStrength } from "@/lib/password";

const userPublicSelect = {
  id: true,
  name: true,
  username: true,
  role: true,
  jobTitle: true,
  isActive: true,
  lastLoginAt: true,
  createdAt: true,
} as const;

const createSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome."),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9._-]{3,32}$/, "Usuário: 3 a 32 caracteres (letras, números, ponto, hífen)."),
  password: z.string().min(1, "Informe a senha."),
  role: z.enum(["ADMIN", "COMERCIAL"]).default("COMERCIAL"),
  jobTitle: z.string().trim().max(80).optional().nullable(),
});

export async function GET() {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const users = await prisma.user.findMany({ orderBy: [{ isActive: "desc" }, { name: "asc" }], select: userPublicSelect });
  return NextResponse.json(users);
}

export async function POST(req: NextRequest) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const parsed = createSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Dados inválidos" }, { status: 400 });
  }

  const weak = validatePasswordStrength(parsed.data.password);
  if (weak) return NextResponse.json({ error: weak }, { status: 400 });

  const exists = await prisma.user.findUnique({ where: { username: parsed.data.username } });
  if (exists) return NextResponse.json({ error: "Este usuário já existe." }, { status: 409 });

  const user = await prisma.user.create({
    data: {
      name: parsed.data.name,
      username: parsed.data.username,
      passwordHash: hashPassword(parsed.data.password),
      role: parsed.data.role,
      jobTitle: parsed.data.jobTitle || (parsed.data.role === "COMERCIAL" ? "Comercial de Vendas" : null),
    },
    select: userPublicSelect,
  });

  return NextResponse.json(user, { status: 201 });
}
