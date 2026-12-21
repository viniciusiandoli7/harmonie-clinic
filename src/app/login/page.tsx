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
    <div className="grid min-h-screen w-full bg-brand-background text-brand-text lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      {/* Painel da marca: vinho escuro, arco fino da capa do manual e a logo. */}
      <aside className="relative hidden overflow-hidden bg-brand-primary-dark px-14 py-14 text-brand-background lg:flex lg:items-center lg:justify-center">
        <svg
          aria-hidden
          className="login-arc pointer-events-none absolute -right-40 top-24 h-[620px] w-[620px]"
          viewBox="0 0 620 620"
          fill="none"
        >
          <circle cx="310" cy="310" r="300" stroke="#D8C4AD" strokeOpacity="0.55" strokeWidth="1" />
        </svg>

        <img src={brand.logoOffWhite} alt="Mariana Carmona" className="relative m-auto h-auto w-[62%] max-w-[340px] object-contain" />
      </aside>

      <main className="flex items-center justify-center px-6 py-12 sm:px-12">
        <div className="w-full max-w-[400px]">
          <img src={brand.logo} alt="Mariana Carmona" className="mx-auto h-24 w-auto object-contain lg:hidden" />

          <h1 className="mt-10 font-serif text-[40px] leading-none text-brand-strong lg:mt-0">Entrar no sistema</h1>
          <p className="mt-3 text-[13px] text-brand-text/80">{today || "\u00a0"}</p>

          <form onSubmit={handleSubmit} className="mt-10 space-y-6" noValidate>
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

            <label className="mb-0 flex w-fit cursor-pointer items-center gap-2.5 text-[13px] font-normal normal-case tracking-normal text-brand-text">
              <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="h-4 w-4" />
              Lembrar meu usuário neste computador
            </label>

            {error && (
              <p id="login-error" role="alert" className="border-l-2 border-brand-ruby bg-brand-ruby/5 px-4 py-3 text-[13px] text-brand-ruby">
                Usuário ou senha incorretos. Confira e tente de novo.
              </p>
            )}

            <button type="submit" disabled={loading} className="btn-primary h-12 w-full disabled:cursor-wait disabled:opacity-70">
              {loading ? <Loader2 size={16} className="animate-spin" /> : null}
              {loading ? "Entrando..." : "Entrar"}
            </button>
          </form>

          <p className="mt-10 border-t border-brand-champagne/60 pt-6 text-[13px] leading-6 text-brand-text/80">
            Ainda não tem acesso? Cada pessoa da equipe tem o próprio login, criado pela Dra. Mariana na área{" "}
            <span className="font-medium text-brand-primary">Equipe</span>. No primeiro acesso, troque a senha em{" "}
            <span className="font-medium text-brand-primary">Trocar senha</span>.
          </p>
        </div>
      </main>

      <style jsx>{`
        .login-arc {
          animation: arcIn 1400ms cubic-bezier(0.2, 0.7, 0.2, 1) both;
        }
        .login-quote {
          animation: quoteIn 900ms 200ms cubic-bezier(0.2, 0.7, 0.2, 1) both;
        }
        @keyframes arcIn {
          from {
            opacity: 0;
            transform: rotate(-18deg) scale(0.96);
          }
          to {
            opacity: 1;
            transform: rotate(0) scale(1);
          }
        }
        @keyframes quoteIn {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </div>
  );
}
