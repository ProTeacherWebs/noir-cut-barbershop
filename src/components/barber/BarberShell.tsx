"use client";

import {
  BarChart3,
  CalendarCheck2,
  CalendarClock,
  ExternalLink,
  Menu,
  UserRoundPen,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { siteConfig } from "@/config/site";
import { cn } from "@/lib/cn";
import type { SessionUser } from "@/lib/session-token";

const NAV_ITEMS = [
  { href: "/barber", label: "Мои записи", icon: CalendarCheck2, exact: true },
  { href: "/barber/schedule", label: "Мой график", icon: CalendarClock, exact: false },
  { href: "/barber/profile", label: "Профиль и работы", icon: UserRoundPen, exact: false },
  { href: "/barber/stats", label: "Статистика и отзывы", icon: BarChart3, exact: false },
];

interface BarberShellProps {
  user: SessionUser;
  children: ReactNode;
}

export function BarberShell({ user, children }: BarberShellProps) {
  const pathname = usePathname();
  const [drawerOpenPath, setDrawerOpenPath] = useState<string | null>(null);
  const drawerOpen = drawerOpenPath === pathname;

  function renderNavContent(onNavigate?: () => void) {
    return (
      <div className="flex h-full flex-col justify-between p-5">
        <div>
          <Link
            href="/barber"
            onClick={onNavigate}
            className="flex items-baseline justify-between border-b border-white/[0.08] pb-5"
          >
            <span className="font-display text-2xl font-medium tracking-[0.12em] text-ivory">
              {siteConfig.name}
            </span>
            <span className="rounded-full border border-brass/35 bg-brass/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.16em] text-brass">
              Master
            </span>
          </Link>

          <nav className="mt-6 space-y-1.5" aria-label="Разделы кабинета мастера">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = item.exact
                ? pathname === item.href
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  className={cn(
                    "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm transition-colors",
                    isActive
                      ? "border border-brass/30 bg-brass/12 font-medium text-ivory"
                      : "border border-transparent text-ash hover:bg-white/[0.04] hover:text-ivory",
                  )}
                >
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0",
                      isActive ? "text-brass" : "text-ash",
                    )}
                  />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 border-t border-white/[0.08] pt-5">
          {user.barberSlug ? (
            <Link
              href={`/barbers/${user.barberSlug}`}
              className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-white/[0.02] px-3.5 py-2.5 text-xs text-stone transition hover:border-brass/40 hover:text-ivory"
            >
              <span>Страница на сайте</span>
              <ExternalLink className="h-3.5 w-3.5 text-brass" />
            </Link>
          ) : null}

          <div className="rounded-xl bg-white/[0.02] px-3.5 py-3">
            <p className="truncate text-xs font-medium text-ivory">{user.name}</p>
            <p className="mt-0.5 truncate font-mono text-[11px] text-ash">
              {user.email}
            </p>
          </div>

          <LogoutButton className="w-full justify-center py-2.5" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-canvas text-ivory lg:flex">
      <aside className="sticky top-0 hidden h-screen w-[264px] shrink-0 border-r border-white/[0.08] bg-surface lg:block">
        {renderNavContent()}
      </aside>

      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-white/[0.08] bg-surface/95 px-4 py-3.5 backdrop-blur-xl lg:hidden">
        <Link href="/barber" className="flex items-baseline gap-2">
          <span className="font-display text-xl tracking-[0.1em] text-ivory">
            {siteConfig.name}
          </span>
          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-brass">
            Master
          </span>
        </Link>
        <button
          type="button"
          onClick={() =>
            setDrawerOpenPath((prev) => (prev === pathname ? null : pathname))
          }
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.12] text-ivory"
          aria-label="Открыть меню"
        >
          {drawerOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </header>

      {drawerOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setDrawerOpenPath(null)}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-[272px] border-r border-white/[0.08] bg-surface">
            {renderNavContent(() => setDrawerOpenPath(null))}
          </aside>
        </div>
      ) : null}

      <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
        <div className="mx-auto w-full max-w-[1200px]">{children}</div>
      </main>
    </div>
  );
}
