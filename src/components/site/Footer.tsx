import { ArrowUpRight, Send } from "lucide-react";
import Link from "next/link";
import { siteConfig } from "@/config/site";

export function Footer() {
  return (
    <footer className="relative overflow-hidden border-t border-white/[0.08] bg-surface pt-20">
      <div className="mx-auto w-full max-w-[1440px] px-5 sm:px-8 lg:px-12">
        <div className="grid grid-cols-1 gap-12 pb-16 md:grid-cols-2 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <Link
              href="/"
              className="inline-flex items-baseline gap-2.5"
            >
              <span className="font-display text-3xl tracking-[0.12em] text-ivory">
                {siteConfig.name}
              </span>
              <span className="font-mono text-[10px] tracking-[0.22em] text-brass">
                {siteConfig.cityCode}
              </span>
            </Link>
            <p className="mt-5 max-w-xs text-sm leading-relaxed text-ash">
              {siteConfig.tagline} в центре Ташкента. Точная геометрия формы,
              спокойный свет и безупречный сервис без спешки.
            </p>
            <p className="mt-6 font-mono text-[11px] tracking-[0.14em] text-stone/70">
              {siteConfig.coordinates}
            </p>
          </div>

          <div className="lg:col-span-2">
            <h3 className="font-mono text-[11px] uppercase tracking-[0.22em] text-brass">
              Навигация
            </h3>
            <ul className="mt-5 space-y-3 text-sm text-stone">
              <li>
                <Link href="/services" className="transition hover:text-ivory">
                  Услуги и цены
                </Link>
              </li>
              <li>
                <Link href="/barbers" className="transition hover:text-ivory">
                  Команда мастеров
                </Link>
              </li>
              <li>
                <Link href="/booking" className="transition hover:text-ivory">
                  Онлайн-запись
                </Link>
              </li>
              <li>
                <Link href="/about" className="transition hover:text-ivory">
                  О клубе
                </Link>
              </li>
              <li>
                <Link href="/contacts" className="transition hover:text-ivory">
                  Контакты
                </Link>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-3">
            <h3 className="font-mono text-[11px] uppercase tracking-[0.22em] text-brass">
              Контакты и график
            </h3>
            <div className="mt-5 space-y-3 text-sm text-stone">
              <p>{siteConfig.address}</p>
              <p className="text-ash">{siteConfig.workingHoursLabel}</p>
              <a
                href={siteConfig.phoneHref}
                className="block font-mono text-ivory transition hover:text-brass"
              >
                {siteConfig.phone}
              </a>
              <a
                href={`mailto:${siteConfig.email}`}
                className="block text-ash transition hover:text-ivory"
              >
                {siteConfig.email}
              </a>
            </div>
          </div>

          <div className="lg:col-span-3">
            <h3 className="font-mono text-[11px] uppercase tracking-[0.22em] text-brass">
              Экосистема
            </h3>
            <div className="mt-5 flex flex-col gap-3">
              <a
                href={siteConfig.telegramBotUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-between rounded-full border border-white/[0.12] px-4 py-2.5 text-xs uppercase tracking-[0.16em] text-ivory transition hover:border-brass hover:text-brass"
              >
                <span className="inline-flex items-center gap-2">
                  <Send className="h-3.5 w-3.5 text-brass" />
                  Telegram-бот
                </span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
              <a
                href={siteConfig.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-between rounded-full border border-white/[0.12] px-4 py-2.5 text-xs uppercase tracking-[0.16em] text-stone transition hover:border-brass hover:text-ivory"
              >
                <span className="inline-flex items-center gap-2">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-3.5 w-3.5 text-brass"
                    aria-hidden="true"
                  >
                    <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                    <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                  </svg>
                  {siteConfig.instagramHandle}
                </span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
              <Link
                href="/login"
                className="mt-2 inline-flex items-center gap-1.5 font-mono text-[11px] text-ash transition hover:text-brass"
              >
                <span>Вход для команды и администратора</span>
                <ArrowUpRight className="h-3 w-3" />
              </Link>
            </div>
          </div>
        </div>

        <div className="flex flex-col items-start justify-between gap-3 border-t border-white/[0.08] py-6 font-mono text-[11px] text-ash sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} {siteConfig.name}. Все права защищены.</p>
          <p>Создано для точной геометрии и спокойного времени</p>
        </div>
      </div>

      <div
        aria-hidden="true"
        className="pointer-events-none select-none overflow-hidden pb-2 pt-4 text-center"
      >
        <p className="font-display text-[17vw] font-normal leading-[0.78] tracking-[0.06em] text-white/[0.03]">
          {siteConfig.name}
        </p>
      </div>
    </footer>
  );
}
