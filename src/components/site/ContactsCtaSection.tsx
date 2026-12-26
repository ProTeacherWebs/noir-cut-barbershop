"use client";

import { ArrowUpRight, Clock, MapPin, Phone, Send } from "lucide-react";
import { MagneticButton } from "@/components/motion/MagneticButton";
import { Reveal } from "@/components/motion/Reveal";
import { siteConfig } from "@/config/site";

export function ContactsCtaSection() {
  return (
    <section id="contacts" className="relative bg-canvas py-24 sm:py-32">
      <div className="mx-auto w-full max-w-[1440px] px-5 sm:px-8 lg:px-12">
        {/* Финальный редакционный CTA */}
        <Reveal className="border border-white/[0.1] bg-surface px-6 py-16 text-center sm:px-12 sm:py-24">
          <p className="font-mono text-[11px] uppercase tracking-[0.26em] text-brass">
            05 / Онлайн-бронирование
          </p>
          <h2 className="mx-auto mt-5 max-w-3xl font-display text-5xl font-normal leading-[0.94] tracking-[-0.025em] text-ivory sm:text-6xl lg:text-7xl">
            Забронируйте <span className="italic text-brass">своё кресло</span>
          </h2>
          <p className="mx-auto mt-6 max-w-xl text-sm leading-relaxed text-stone sm:text-base">
            Выберите мастера и удобное окно онлайн или напишите нашему
            ИИ-помощнику в Telegram — он подберёт время и напомнит о визите.
          </p>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
            <MagneticButton
              href="/booking"
              className="group rounded-full bg-brass px-8 py-4 text-xs font-semibold uppercase tracking-[0.18em] text-[#080808] hover:bg-brass-hover"
            >
              <span>Выбрать время онлайн</span>
              <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </MagneticButton>
            <MagneticButton
              href={siteConfig.telegramBotUrl}
              external
              className="group rounded-full border border-white/[0.16] px-7 py-4 text-xs font-medium uppercase tracking-[0.18em] text-ivory hover:border-brass hover:text-brass"
            >
              <Send className="h-3.5 w-3.5 text-brass" />
              <span>Открыть Telegram-бота</span>
            </MagneticButton>
          </div>
        </Reveal>

        {/* Контакты и интерактивная тёмная карта */}
        <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Reveal className="flex flex-col justify-between border border-white/[0.09] bg-surface p-8 sm:p-10 lg:col-span-5">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-brass">
                Локация и контакты
              </p>
              <h3 className="mt-3 font-display text-3xl font-normal text-ivory">
                Ждём вас в центре {siteConfig.city}а
              </h3>

              <div className="mt-8 space-y-6 text-sm">
                <div className="flex items-start gap-4">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brass" />
                  <div>
                    <p className="text-ivory">{siteConfig.address}</p>
                    <p className="mt-1 text-xs text-ash">
                      {siteConfig.district} · парковка для гостей у входа
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-brass" />
                  <div>
                    <p className="text-ivory">{siteConfig.workingHoursLabel}</p>
                    <p className="mt-1 text-xs text-ash">
                      Без выходных, приём по предварительной записи
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-brass" />
                  <div>
                    <a
                      href={siteConfig.phoneHref}
                      className="font-mono text-ivory transition hover:text-brass"
                    >
                      {siteConfig.phone}
                    </a>
                    <p className="mt-1 text-xs text-ash">
                      Администратор отвечает с 10:00 до 21:00
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <a
              href={siteConfig.mapRouteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group mt-10 inline-flex w-full items-center justify-between border-t border-white/[0.09] pt-6 font-mono text-xs uppercase tracking-[0.2em] text-ivory transition hover:text-brass"
            >
              <span>Построить маршрут</span>
              <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </a>
          </Reveal>

          <Reveal delay={0.08} className="lg:col-span-7">
            <div className="relative h-full min-h-[360px] overflow-hidden border border-white/[0.09] bg-elevated">
              <iframe
                title={`Карта — ${siteConfig.name}, ${siteConfig.address}`}
                src={siteConfig.mapEmbedUrl}
                className="map-dark-filter h-full min-h-[360px] w-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
              <div className="pointer-events-none absolute left-5 top-5 border border-white/[0.15] bg-[#080808]/85 px-4 py-2.5 backdrop-blur-md">
                <p className="font-display text-lg leading-none text-ivory">
                  {siteConfig.name}
                </p>
                <p className="mt-1 font-mono text-[10px] tracking-[0.14em] text-brass">
                  {siteConfig.coordinates}
                </p>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
