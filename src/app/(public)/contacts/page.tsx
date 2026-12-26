import {
  ArrowUpRight,
  Clock,
  Mail,
  MapPin,
  Phone,
  Send,
  Smartphone,
} from "lucide-react";
import type { Metadata } from "next";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: `Контакты — ${siteConfig.name}`,
  description:
    "Адрес, режим работы, телефон, карта проезда и ссылки на Telegram-бота и Mini App барбершопа NOIR CUT.",
};

export default function ContactsPage() {
  return (
    <div className="bg-canvas pb-24 pt-32 sm:pb-32 sm:pt-40">
      <div className="mx-auto w-full max-w-[1440px] px-5 sm:px-8 lg:px-12">
        <div className="mb-12 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-brass">
              05 / Контакты
            </p>
            <h1 className="mt-4 font-display text-5xl font-normal leading-[0.94] tracking-[-0.025em] text-ivory sm:text-6xl lg:text-7xl">
              Как нас <span className="italic text-brass">найти</span>
            </h1>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-ash sm:text-base">
            Мы находимся в тихом квартале Мирабадского района. Для гостей
            доступна удобная парковка прямо у входа в клуб.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="flex flex-col gap-6 lg:col-span-5">
            <div className="border border-white/[0.09] bg-surface p-8">
              <div className="space-y-6 text-sm">
                <div className="flex items-start gap-4">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brass" />
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-ash">
                      Адрес
                    </p>
                    <p className="mt-1 text-base text-ivory">
                      {siteConfig.address}
                    </p>
                    <p className="mt-1 text-xs text-ash">
                      {siteConfig.district} · {siteConfig.coordinates}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-4 border-t border-white/[0.08] pt-6">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-brass" />
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-ash">
                      Режим работы
                    </p>
                    <p className="mt-1 text-base text-ivory">
                      {siteConfig.workingHoursLabel}
                    </p>
                    <p className="mt-1 text-xs text-ash">
                      Без выходных и перерывов
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-4 border-t border-white/[0.08] pt-6">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-brass" />
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-ash">
                      Телефон
                    </p>
                    <a
                      href={siteConfig.phoneHref}
                      className="mt-1 block font-mono text-base text-ivory transition hover:text-brass"
                    >
                      {siteConfig.phone}
                    </a>
                  </div>
                </div>

                <div className="flex items-start gap-4 border-t border-white/[0.08] pt-6">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-brass" />
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-ash">
                      Почта
                    </p>
                    <a
                      href={`mailto:${siteConfig.email}`}
                      className="mt-1 block text-base text-ivory transition hover:text-brass"
                    >
                      {siteConfig.email}
                    </a>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <a
                href={siteConfig.telegramBotUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex flex-col justify-between border border-brass/50 bg-brass/10 p-5 transition hover:bg-brass hover:text-[#080808]"
              >
                <div className="flex items-center justify-between">
                  <Send className="h-4 w-4 text-brass group-hover:text-[#080808]" />
                  <ArrowUpRight className="h-4 w-4" />
                </div>
                <div className="mt-6">
                  <p className="text-sm font-semibold">Telegram-бот</p>
                  <p className="mt-1 text-xs opacity-80">
                    ИИ-запись, оплата Paycom и напоминания
                  </p>
                </div>
              </a>

              <a
                href={siteConfig.telegramMiniAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex flex-col justify-between border border-white/[0.12] bg-surface p-5 transition hover:border-brass"
              >
                <div className="flex items-center justify-between">
                  <Smartphone className="h-4 w-4 text-brass" />
                  <ArrowUpRight className="h-4 w-4 text-ash group-hover:text-brass" />
                </div>
                <div className="mt-6">
                  <p className="text-sm font-semibold text-ivory">Mini App</p>
                  <p className="mt-1 text-xs text-ash">
                    Мобильная запись и «Мои записи»
                  </p>
                </div>
              </a>
            </div>
          </div>

          <div className="flex flex-col gap-4 lg:col-span-7">
            <div className="relative min-h-[460px] flex-1 overflow-hidden border border-white/[0.09] bg-elevated">
              <iframe
                title={`Карта — ${siteConfig.name}, ${siteConfig.address}`}
                src={siteConfig.mapEmbedUrl}
                className="map-dark-filter h-full min-h-[460px] w-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
              <div className="pointer-events-none absolute left-5 top-5 border border-white/[0.15] bg-[#080808]/88 px-4 py-3 backdrop-blur-md">
                <p className="font-display text-xl leading-none text-ivory">
                  {siteConfig.name}
                </p>
                <p className="mt-1 font-mono text-[10px] tracking-[0.14em] text-brass">
                  {siteConfig.coordinates}
                </p>
              </div>
            </div>

            <a
              href={siteConfig.mapRouteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex items-center justify-between border border-white/[0.12] bg-surface px-6 py-4 font-mono text-xs uppercase tracking-[0.2em] text-ivory transition hover:border-brass hover:text-brass"
            >
              <span>Построить маршрут в Google Maps</span>
              <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
