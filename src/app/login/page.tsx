"use client";

import { signIn } from "next-auth/react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { brand } from "@/lib/brand";

function todayLabel() {
  const label = new Date().toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "America/Sao_Paulo",
  });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export default function LoginPage() {
  const [user, setUser] = useState("");
  const [pass, setPass] = useState("");
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(false);
  const [today, setToday] = useState("");
  const router = useRouter();

  useEffect(() => {
    const savedUser = window.localStorage.getItem("mariana-login-user");
    if (savedUser) setUser(savedUser);
    setToday(todayLabel());
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(false);

    if (remember) window.localStorage.setItem("mariana-login-user", user);
    else window.localStorage.removeItem("mariana-login-user");

    const res = await signIn("credentials", {
      username: user.trim(),
      password: pass,
      redirect: false,
    });

    if (res?.error) {
      setError(true);
      setLoading(false);
    } else {
      router.push("/dashboard");
    }
  };

  return (
    <div className="grid min-h-screen w-full grid-cols-1 grid-rows-[auto_1fr] bg-brand-background text-brand-text lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:grid-rows-1">
      {/* Painel da marca: só a logo champagne sobre o vinho. */}
      <aside className="flex items-center justify-center bg-brand-primary-dark px-8 py-10 lg:min-h-screen lg:px-14">
        <img
          src={brand.logoOffWhite}
          alt="Mariana Carmona"
          className="h-auto w-[180px] object-contain sm:w-[220px] lg:w-[min(62%,340px)]"
        />
      </aside>

      <main className="flex min-w-0 items-start justify-center px-6 py-12 sm:px-12 sm:py-16 lg:items-center">
        <div className="w-full max-w-[400px]">
          <h1 className="font-serif text-[36px] leading-none text-brand-strong sm:text-[40px]">Entrar no sistema</h1>
          <p className="mt-3 text-[13px] text-brand-text/80">{today || "\u00a0"}</p>

          <form onSubmit={handleSubmit} className="mt-10 space-y-5" noValidate>
            <div>
              <label htmlFor="login-user">Usuário</label>
              <input
                id="login-user"
                type="text"
                required
                value={user}
                placeholder="ex.: vanessa"
                className="h-12 w-full border px-4 text-[14px]"
                onChange={(e) => {
                  setUser(e.target.value);
                  setError(false);
                }}
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
              />
            </div>

            <div>
              <label htmlFor="login-pass">Senha</label>
              <div className="relative">
                <input
                  id="login-pass"
                  type={showPassword ? "text" : "password"}
                  required
                  value={pass}
                  className="h-12 w-full border px-4 pr-12 text-[14px]"
                  onChange={(e) => {
                    setPass(e.target.value);
                    setError(false);
                  }}
                  autoComplete="current-password"
                  aria-invalid={error}
                  aria-describedby={error ? "login-error" : undefined}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-2 text-brand-taupe transition-colors hover:text-brand-primary"
                  aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                >
                  {showPassword ? <EyeOff size={17} strokeWidth={1.6} /> : <Eye size={17} strokeWidth={1.6} />}
                </button>
              </div>
            </div>

            <label className="!mb-0 flex w-fit cursor-pointer items-center gap-2.5 pt-1 text-[13px] font-normal text-brand-text">
              <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="h-4 w-4" />
              Lembrar meu usuário neste computador
            </label>

            {error && (
              <p id="login-error" role="alert" className="border-l-2 border-brand-ruby bg-brand-ruby/5 px-4 py-3 text-[13px] text-brand-ruby">
                Usuário ou senha incorretos. Confira e tente de novo.
              </p>
            )}

            <button type="submit" disabled={loading} className="btn-primary !mt-8 h-12 w-full disabled:cursor-wait disabled:opacity-70">
              {loading ? <Loader2 size={16} className="animate-spin" /> : null}
              {loading ? "Entrando…" : "Entrar"}
            </button>
          </form>

          <p className="mt-10 border-t border-brand-champagne/60 pt-5 text-[13px] text-brand-text/80">
            Sem acesso? Peça seu login à Dra. Mariana.
          </p>
        </div>
      </main>

    </div>
  );
}
