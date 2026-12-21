import { NextResponse } from "next/server";
import { withAuth } from "next-auth/middleware";

/** Áreas exclusivas da administração (Dra. Mariana): financeiro e gestão. */
const ADMIN_ONLY_PAGES = ["/finance", "/reports", "/executive", "/settings/users", "/inventory"];
const ADMIN_ONLY_APIS = [
  "/api/finance",
  "/api/financial-transactions",
  "/api/financial-installments",
  "/api/reports",
  "/api/dashboard",
  "/api/goals",
  "/api/backups",
  "/api/system",
  "/api/users",
  "/api/inventory-items",
  "/api/inventory-movements",
  // Rotas legadas sem uso nas telas que apagam registros clínicos: só administração.
  "/api/anamnesis",
  "/api/medical-records",
  "/api/patient-photos",
];

function matches(pathname: string, prefixes: string[]) {
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export default withAuth(
  function proxy(req) {
    const { pathname } = req.nextUrl;
    const role = req.nextauth.token?.role;
    if (role === "ADMIN") return NextResponse.next();

    if (matches(pathname, ADMIN_ONLY_APIS)) {
      return NextResponse.json({ error: "Acesso restrito à administração." }, { status: 403 });
    }
    if (matches(pathname, ADMIN_ONLY_PAGES)) {
      const url = req.nextUrl.clone();
      url.pathname = "/dashboard";
      url.searchParams.set("restrito", "1");
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  },
  {
    pages: {
      signIn: "/login",
    },
  },
);

export const config = {
  matcher: [
    /*
     * Protege o sistema interno e libera somente login, autenticação,
     * links públicos de assinatura e arquivos estáticos da pasta public.
     */
    "/((?!login|api/auth|api/public|api/contracts/[^/]+/sign|api/evolution-sessions/[^/]+/sign|consent|contracts|assinar|assinar-contrato|visto|autorizar-imagem|anamnese|_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|webp|svg|ico|gif|avif|css|js|txt|xml|json|woff|woff2|ttf)$).*)",
  ],
};
