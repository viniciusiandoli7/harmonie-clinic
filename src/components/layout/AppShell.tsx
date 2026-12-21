"use client";

import { usePathname } from "next/navigation";
import Sidebar from "@/components/layout/Sidebar";

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isLoginPage = pathname === "/login";
  const isPublicSignaturePage =
    pathname.startsWith("/consent/") ||
    pathname.startsWith("/contracts/") ||
    pathname.startsWith("/assinar/") ||
    pathname.startsWith("/assinar-contrato/") ||
    pathname.startsWith("/visto/") ||
    pathname.startsWith("/autorizar-imagem/") ||
    pathname.startsWith("/anamnese/");
  const isFullScreenPage = isLoginPage || isPublicSignaturePage;
  // A agenda usa a largura toda da tela (formulário + grade com rolagem própria).
  const isWidePage = pathname.startsWith("/appointments");
  const container = isFullScreenPage
    ? ""
    : isWidePage
      ? "w-full pb-16 pt-16 lg:p-0"
      : "mx-auto w-full max-w-[1440px] px-4 pb-24 pt-20 sm:px-6 sm:pt-24 lg:px-10 lg:pb-12 lg:pt-10";

  return (
    <div className="flex min-h-screen w-full">
      {!isFullScreenPage && <Sidebar />}

      <main className={`min-w-0 flex-1 ${isFullScreenPage ? "w-full" : ""}`}>
        <div className={container}>
          {children}
        </div>
      </main>
    </div>
  );
}
