import type { Metadata, Viewport } from "next";
// Tipografia do manual: Cormorant Garamond (títulos e destaques) + Montserrat (corpo, legendas, CTA).
// Arquivos locais (@fontsource): o build não depende de internet.
import "@fontsource/cormorant-garamond/latin-400.css";
import "@fontsource/cormorant-garamond/latin-500.css";
import "@fontsource/cormorant-garamond/latin-500-italic.css";
import "@fontsource/cormorant-garamond/latin-600.css";
import "@fontsource-variable/montserrat/index.css";
import "./globals.css";
import { Providers } from "@/components/Providers";
import AppShell from "@/components/layout/AppShell";
import { brand } from "@/lib/brand";

export const metadata: Metadata = {
  title: {
    default: brand.name,
    template: `%s | ${brand.name}`,
  },
  description: "Sistema privado de gestão clínica, financeiro, prontuário e relacionamento da Dra. Mariana Thomaz Carmona.",
  applicationName: brand.name,
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon-32.png", type: "image/png", sizes: "32x32" },
      { url: "/favicon-64.png", type: "image/png", sizes: "64x64" },
      { url: "/favicon-512.png", type: "image/png", sizes: "512x512" },
    ],
    apple: [{ url: "/favicon-180.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  themeColor: brand.colors.primary,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className="bg-brand-background font-sans text-brand-text antialiased">
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  );
}
