"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Menu, Send, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { MagneticButton } from "@/components/motion/MagneticButton";
import { isSalonOpenNow, siteConfig } from "@/config/site";
import { cn } from "@/lib/cn";

const NAV_LINKS = [
  { href: "/services", label: "Услуги" },
  { href: "/barbers", label: "Мастера" },
  { href: "/about", label: "О нас" },
  { href: "/contacts", label: "Контакты" },
];

const SERVER_STATUS_LABEL = `Ежедневно ${siteConfig.openHour}:00–${siteConfig.closeHour}:00`;

let cachedStatusKey = "";
let cachedStatusValue: { isOpen: boolean; label: string } = {
  isOpen: true,
  label: SERVER_STATUS_LABEL,
};

function getClientStatus() {
  const next = isSalonOpenNow();
  const key = `${next.isOpen}:${next.label}`;
  if (key !== cachedStatusKey) {
    cachedStatusKey = key;
    cachedStatusValue = next;
  }
  return cachedStatusValue;
}

const SERVER_STATUS_SNAPSHOT = {
  isOpen: true,
  label: SERVER_STATUS_LABEL,
};

function subscribeToMinuteTick(callback: () => void) {
  const interval = window.setInterval(callback, 60_000);
  return () => window.clearInterval(interval);
}

export function Header() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpenPath, setMenuOpenPath] = useState<string | null>(null);
  const menuOpen = menuOpenPath === pathname;

  const status = useSyncExternalStore(
    subscribeToMinuteTick,
    getClientStatus,
    () => SERVER_STATUS_SNAPSHOT,
  );

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 36);
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  const toggleMenu = () => {
    setMenuOpenPath((prev) => (prev === pathname ? null : pathname));
  };

  const closeMenu = () => {
    setMenuOpenPath(null);
  };

  return (
    <>
      <header
        className={cn(
          "fixed inset-x-0 top-0 z-50 transition-all duration-500",
          scrolled
            ? "border-b border-white/[0.08] bg-[#080808]/85 py-3.5 backdrop-blur-xl"
            : "border-b border-transparent bg-transparent py-6",
        )}
      >
        <div className="mx-auto flex w-full max-w-[1440px] items-center justify-between px-5 sm:px-8 lg:px-12">
          <Link
            href="/"
            className="group flex items-baseline gap-2.5 whitespace-nowrap"
            aria-label={`${siteConfig.name} — На главную`}
          >
            <span className="font-display text-2xl font-medium tracking-[0.12em] text-ivory transition-colors group-hover:text-brass sm:text-[26px]">
              {siteConfig.name}
            </span>
            <span className="font-mono text-[10px] tracking-[0.2em] text-brass/90">
              {siteConfig.cityCode}
            </span>
          </Link>

          <nav
            className="hidden items-center gap-9 lg:flex"
            aria-label="Основная навигация"
          >
            {NAV_LINKS.map((link) => {
              const isActive =
                pathname === link.href || pathname.startsWith(`${link.href}/`);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    "relative text-xs font-medium uppercase tracking-[0.2em] transition-colors duration-300",
                    isActive
                      ? "text-brass"
                      : "text-ivory/75 hover:text-ivory",
                  )}
                >
                  {link.label}
                  {isActive ? (
                    <span className="absolute -bottom-1.5 left-0 h-px w-full bg-brass" />
                  ) : null}
                </Link>
              );
            })}
          </nav>

          <div className="hidden items-center gap-5 lg:flex">
            <div className="flex items-center gap-2 rounded-full border border-white/[0.09] bg-white/[0.02] px-3.5 py-1.5 text-[11px] font-mono text-stone">
              <span className="relative flex h-2 w-2">
                <span
                  className={cn(
                    "absolute inline-flex h-full w-full rounded-full opacity-75",
                    status.isOpen
                      ? "animate-ping bg-emerald-400"
                      : "bg-amber-400",
                  )}
                />
                <span
                  className={cn(
                    "relative inline-flex h-2 w-2 rounded-full",
                    status.isOpen ? "bg-emerald-500" : "bg-amber-500",
                  )}
                />
              </span>
              <span className="font-tabular">{status.label}</span>
            </div>

            <MagneticButton
              href="/booking"
              className="group rounded-full border border-brass/70 bg-brass px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#080808] hover:border-brass-hover hover:bg-brass-hover"
            >
              <span>Записаться</span>
              <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </MagneticButton>
          </div>

          <button
            type="button"
            onClick={toggleMenu}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/40 text-ivory backdrop-blur-md transition hover:border-brass hover:text-brass lg:hidden"
            aria-label={menuOpen ? "Закрыть меню" : "Открыть меню"}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </header>

      <AnimatePresence>
        {menuOpen ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="fixed inset-0 z-40 flex flex-col justify-between bg-[#080808]/98 px-6 pb-10 pt-28 backdrop-blur-xl lg:hidden"
          >
            <nav className="flex flex-col border-t border-white/[0.08]">
              {NAV_LINKS.map((link, index) => (
                <motion.div
                  key={link.href}
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    delay: 0.06 * index,
                    duration: 0.42,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                >
                  <Link
                    href={link.href}
                    onClick={closeMenu}
                    className="flex items-center justify-between border-b border-white/[0.08] py-5"
                  >
                    <span className="font-display text-4xl font-normal text-ivory">
                      {link.label}
                    </span>
                    <span className="font-mono text-xs text-brass">
                      0{index + 1}
                    </span>
                  </Link>
                </motion.div>
              ))}
            </nav>

            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs font-mono text-ash">
                <span>{status.label}</span>
                <span>{siteConfig.phone}</span>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Link
                  href="/booking"
                  onClick={closeMenu}
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-brass px-6 py-3.5 text-xs font-semibold uppercase tracking-[0.18em] text-[#080808]"
                >
                  <span>Записаться онлайн</span>
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
                <a
                  href={siteConfig.telegramBotUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-white/15 px-6 py-3.5 text-xs font-medium uppercase tracking-[0.18em] text-ivory"
                >
                  <Send className="h-3.5 w-3.5 text-brass" />
                  <span>Telegram-бот</span>
                </a>
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
