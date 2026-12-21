import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { prisma } from "@/lib/prisma";
import { hashPassword, verifyPassword } from "@/lib/password";

export type UserRole = "ADMIN" | "COMERCIAL";

const normalize = (value?: string | null) => value?.trim() ?? "";

/**
 * Login por conta individual (tabela User).
 * Compatibilidade: o usuário configurado em ADMIN_USER/ADMIN_PASSWORD continua entrando
 * e, no primeiro acesso, vira automaticamente a conta ADMIN da Dra. Mariana.
 */
async function authorizeUser(usernameRaw: string, password: string) {
  const username = usernameRaw.toLowerCase();
  if (!username || !password) return null;

  const user = await prisma.user.findUnique({ where: { username } });

  if (user) {
    if (!user.isActive || !verifyPassword(password, user.passwordHash)) return null;
    await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } }).catch(() => null);
    return { id: user.id, name: user.name, role: user.role as UserRole };
  }

  const envUser = normalize(process.env.ADMIN_USER).toLowerCase();
  const envPassword = normalize(process.env.ADMIN_PASSWORD);
  if (envUser && envPassword && username === envUser && password === envPassword) {
    const created = await prisma.user.create({
      data: {
        name: "Dra. Mariana",
        username: envUser,
        passwordHash: hashPassword(envPassword),
        role: "ADMIN",
        jobTitle: "Diretora Clínica",
        lastLoginAt: new Date(),
      },
    });
    return { id: created.id, name: created.name, role: "ADMIN" as UserRole };
  }

  return null;
}

export const authOptions: NextAuthOptions = {
  secret: process.env.NEXTAUTH_SECRET,
  session: {
    strategy: "jwt",
    maxAge: 10 * 60 * 60, // um expediente
  },
  providers: [
    CredentialsProvider({
      name: "Mariana Thomaz Carmona",
      credentials: {
        username: { label: "Usuário", type: "text" },
        password: { label: "Senha", type: "password" },
      },
      async authorize(credentials) {
        try {
          return await authorizeUser(normalize(credentials?.username), normalize(credentials?.password));
        } catch (error) {
          console.error("Falha no login:", error);
          return null;
        }
      },
    }),
  ],
  pages: {
    signIn: "/login",
    error: "/login",
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.uid = user.id;
        token.role = (user as { role?: UserRole }).role ?? "COMERCIAL";
        token.name = user.name;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.uid;
        session.user.role = token.role;
        session.user.name = token.name ?? session.user.name;
      }
      return session;
    },
  },
};
