"use client";

import {
  BarChart3,
  CalendarCheck2,
  CalendarClock,
  ExternalLink,
  Menu,
  MessageSquareQuote,
  Scissors,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { siteConfig } from "@/config/site";
import type { SessionUser } from "@/lib/session-token";
import { cn } from "@/lib/cn";

const NAV_ITEMS = [
  { href: "/admin", label: "Аналитика", icon: BarChart3, exact: true },
  { href: "/admin/bookings", label: "Записи", icon: CalendarCheck2, exact: false },
  { href: "/admin/barbers", label: "Мастера", icon: Users, exact: false },
  { href: "/admin/services", label: "Услуги и цены", icon: Scissors, exact: false },
  { href: "/admin/schedule", label: "Расписание", icon: CalendarClock, exact: false },
  { href: "/admin/reviews", label: "Отзывы", icon: MessageSquareQuote, exact: false },
];

interface AdminShellProps {
  user: SessionUser;
  children: ReactNode;
}

export function AdminShell({ user, children }: AdminShellProps) {
  const pathname = usePathname();
  const [drawerOpenPath, setDrawerOpenPath] = useState<string | null>(null);
  const drawerOpen = drawerOpenPath === pathname;

  function renderNavContent(onNavigate?: () => void) {
    return (
      <div className="flex h-full flex-col justify-between p-5">
        <div>
          <Link
            href="/admin"
            onClick={onNavigate}
            className="flex items-baseline justify-between border-b border-white/[0.08] pb-5"
          >
            <span className="font-display text-2xl font-medium tracking-[0.12em] text-ivory">
              {siteConfig.name}
            </span>
            <span className="rounded-full border border-brass/35 bg-brass/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.16em] text-brass">
              Admin
            </span>
          </Link>

          <nav className="mt-6 space-y-1.5" aria-label="Разделы админ-панели">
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
          <Link
            href="/"
            className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-white/[0.02] px-3.5 py-2.5 text-xs text-stone transition hover:border-brass/40 hover:text-ivory"
          >
            <span>Открыть сайт</span>
            <ExternalLink className="h-3.5 w-3.5 text-brass" />
          </Link>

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
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-[264px] shrink-0 border-r border-white/[0.08] bg-surface lg:block">
        {renderNavContent()}
      </aside>

      {/* Mobile header */}
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-white/[0.08] bg-surface/95 px-4 py-3.5 backdrop-blur-xl lg:hidden">
        <Link href="/admin" className="flex items-baseline gap-2">
          <span className="font-display text-xl tracking-[0.1em] text-ivory">
            {siteConfig.name}
          </span>
          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-brass">
            Admin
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

      {/* Mobile drawer */}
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
        <div className="mx-auto w-full max-w-[1320px]">{children}</div>
      </main>
    </div>
  );
}
