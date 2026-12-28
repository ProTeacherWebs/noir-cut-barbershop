"use client";

import { ArrowRight, Eye, EyeOff, Loader2, Lock, Mail } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { siteConfig } from "@/config/site";

interface LoginFormProps {
  nextPath?: string | null;
}

function getSafeRedirect(
  role: "ADMIN" | "BARBER",
  nextPath?: string | null,
): string {
  const defaultTarget = role === "ADMIN" ? "/admin" : "/barber";
  if (!nextPath || !nextPath.startsWith("/") || nextPath.startsWith("//")) {
    return defaultTarget;
  }
  if (role === "ADMIN" && nextPath.startsWith("/admin")) {
    return nextPath;
  }
  if (role === "BARBER" && nextPath.startsWith("/barber")) {
    return nextPath;
  }
  return defaultTarget;
}

export function LoginForm({ nextPath }: LoginFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });

      const data = (await res.json()) as {
        error?: string;
        user?: { role: "ADMIN" | "BARBER" };
      };

      if (!res.ok || !data.user) {
        setError(data.error ?? "Не удалось войти в систему");
        return;
      }

      const target = getSafeRedirect(data.user.role, nextPath);
      router.push(target);
      router.refresh();
    } catch {
      setError("Ошибка соединения с сервером. Попробуйте ещё раз.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-canvas px-5 py-12">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/2 h-[520px] w-[720px] -translate-x-1/2 rounded-full bg-brass/[0.06] blur-[120px]"
      />

      <div className="relative z-10 w-full max-w-[440px]">
        <div className="mb-8 text-center">
          <Link
            href="/"
            className="inline-flex items-baseline gap-2.5 transition-opacity hover:opacity-80"
          >
            <span className="font-display text-3xl font-medium tracking-[0.14em] text-ivory">
              {siteConfig.name}
            </span>
            <span className="font-mono text-[10px] tracking-[0.22em] text-brass">
              {siteConfig.cityCode}
            </span>
          </Link>
          <p className="mt-3 font-mono text-[11px] uppercase tracking-[0.24em] text-ash">
            Портал команды и администратора
          </p>
        </div>

        <div className="rounded-2xl border border-white/[0.09] bg-surface/90 p-7 shadow-2xl backdrop-blur-xl sm:p-8">
          <h1 className="font-display text-3xl font-normal text-ivory">
            Вход в кабинет
          </h1>
          <p className="mt-1.5 text-sm text-ash">
            Используйте корпоративный email и пароль для доступа к панели.
          </p>

          <form onSubmit={handleSubmit} className="mt-7 space-y-5">
            <div>
              <label
                htmlFor="login-email"
                className="mb-2 block font-mono text-[11px] uppercase tracking-[0.18em] text-stone"
              >
                Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ash" />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@noircut.uz"
                  className="w-full rounded-xl border border-white/[0.1] bg-elevated py-3 pl-10 pr-4 text-sm text-ivory placeholder:text-ash/60 transition focus:border-brass/70 focus:outline-none focus:ring-1 focus:ring-brass/40"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="mb-2 block font-mono text-[11px] uppercase tracking-[0.18em] text-stone"
              >
                Пароль
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ash" />
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-white/[0.1] bg-elevated py-3 pl-10 pr-11 text-sm text-ivory placeholder:text-ash/60 transition focus:border-brass/70 focus:outline-none focus:ring-1 focus:ring-brass/40"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-ash transition hover:text-ivory"
                  aria-label={showPassword ? "Скрыть пароль" : "Показать пароль"}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {error ? (
              <div
                role="alert"
                className="rounded-xl border border-[#b4534e]/40 bg-[#b4534e]/10 px-4 py-3 text-sm text-[#e6a4a0]"
              >
                {error}
              </div>
            ) : null}

            <button
              type="submit"
              disabled={submitting}
              className="group inline-flex w-full items-center justify-center gap-2 rounded-full bg-brass px-6 py-3.5 text-xs font-semibold uppercase tracking-[0.18em] text-[#080808] transition hover:bg-brass-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Выполняем вход…</span>
                </>
              ) : (
                <>
                  <span>Войти</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </>
              )}
            </button>
          </form>

          <div className="mt-7 border-t border-white/[0.08] pt-5">
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-ash">
              Демо-доступы (после seed)
            </p>
            <div className="mt-2.5 space-y-1.5 font-mono text-[11px] text-stone/80">
              <div className="flex items-center justify-between gap-2 rounded-lg bg-white/[0.02] px-3 py-1.5">
                <span className="text-brass">ADMIN</span>
                <span className="truncate">admin@noircut.uz / Admin123!</span>
              </div>
              <div className="flex items-center justify-between gap-2 rounded-lg bg-white/[0.02] px-3 py-1.5">
                <span className="text-ash">BARBER</span>
                <span className="truncate">timur@noircut.uz / Barber123!</span>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-6 text-center">
          <Link
            href="/"
            className="font-mono text-[11px] uppercase tracking-[0.2em] text-ash transition hover:text-brass"
          >
            ← Вернуться на сайт
          </Link>
        </div>
      </div>
    </div>
  );
}
