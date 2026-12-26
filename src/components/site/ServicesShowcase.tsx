"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Clock } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Reveal } from "@/components/motion/Reveal";
import { formatPriceUzs } from "@/config/site";
import type { ServiceItem } from "@/data/mock-barbershop";
import { cn } from "@/lib/cn";

interface ServicesShowcaseProps {
  services: ServiceItem[];
  totalCount: number;
}

export function ServicesShowcase({
  services,
  totalCount,
}: ServicesShowcaseProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const activeService = services[activeIndex] ?? services[0];

  return (
    <section
      id="services"
      className="relative border-b border-white/[0.08] bg-canvas py-24 sm:py-32"
    >
      <div className="mx-auto w-full max-w-[1440px] px-5 sm:px-8 lg:px-12">
        <Reveal className="flex flex-col justify-between gap-6 border-b border-white/[0.09] pb-10 md:flex-row md:items-end">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-brass">
              01 / Избранные услуги
            </p>
            <h2 className="mt-3 font-display text-4xl font-normal tracking-[-0.02em] text-ivory sm:text-5xl lg:text-6xl">
              Ритуалы <span className="italic text-brass">точности</span>
            </h2>
          </div>

          <Link
            href="/services"
            className="group inline-flex items-center gap-2 self-start font-mono text-xs uppercase tracking-[0.2em] text-stone transition hover:text-brass md:self-auto"
          >
            <span>Все услуги ({totalCount})</span>
            <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </Link>
        </Reveal>

        <div className="mt-6 grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-16">
          {/* Oversight-style нумерованный список */}
          <div className="lg:col-span-8">
            <ul className="divide-y divide-white/[0.08]">
              {services.map((service, index) => {
                const isActive = index === activeIndex;
                return (
                  <li key={service.id}>
                    <Link
                      href={`/booking?service=${service.slug}`}
                      onMouseEnter={() => setActiveIndex(index)}
                      onFocus={() => setActiveIndex(index)}
                      className={cn(
                        "group flex flex-col gap-3 py-7 transition-all duration-300 sm:flex-row sm:items-center sm:justify-between sm:py-8",
                        isActive ? "pl-3" : "pl-0",
                      )}
                    >
                      <div className="flex items-start gap-5 sm:items-center sm:gap-8">
                        <span
                          className={cn(
                            "font-mono text-xs font-tabular transition-colors duration-300",
                            isActive ? "text-brass" : "text-ash",
                          )}
                        >
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <div>
                          <h3
                            className={cn(
                              "font-display text-2xl font-normal transition-colors duration-300 sm:text-3xl",
                              isActive
                                ? "text-ivory"
                                : "text-ivory/80 group-hover:text-ivory",
                            )}
                          >
                            {service.name}
                          </h3>
                          <p className="mt-1 text-sm text-ash">
                            {service.shortNote}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-6 pl-9 sm:justify-end sm:pl-0">
                        <span className="font-mono text-xs text-ash font-tabular">
                          {service.durationMinutes} мин
                        </span>
                        <span
                          className={cn(
                            "font-mono text-sm font-tabular transition-colors duration-300 sm:text-base",
                            isActive ? "text-brass" : "text-ivory",
                          )}
                        >
                          {formatPriceUzs(service.priceUzs)}
                        </span>
                        <ArrowUpRight
                          className={cn(
                            "h-4 w-4 transition-all duration-300",
                            isActive
                              ? "-translate-y-0.5 translate-x-0.5 text-brass"
                              : "text-ash/60",
                          )}
                        />
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Правая липкая панель с интерактивным описанием */}
          <div className="hidden lg:col-span-4 lg:block">
            <div className="sticky top-32 border border-white/[0.1] bg-surface p-8">
              <AnimatePresence mode="wait">
                {activeService ? (
                  <motion.div
                    key={activeService.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.22em] text-brass">
                      <span>
                        Позиция {String(activeIndex + 1).padStart(2, "0")}
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-stone font-tabular">
                        <Clock className="h-3.5 w-3.5 text-brass" />
                        {activeService.durationMinutes} мин
                      </span>
                    </div>

                    <h3 className="mt-6 font-display text-3xl font-normal leading-tight text-ivory">
                      {activeService.name}
                    </h3>

                    <p className="mt-5 text-sm leading-relaxed text-stone">
                      {activeService.description}
                    </p>

                    <div className="mt-8 flex items-baseline justify-between border-t border-white/[0.08] pt-6">
                      <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-ash">
                        Стоимость
                      </span>
                      <span className="font-mono text-xl text-ivory font-tabular">
                        {formatPriceUzs(activeService.priceUzs)}
                      </span>
                    </div>

                    <Link
                      href={`/booking?service=${activeService.slug}`}
                      className="group mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full bg-brass px-6 py-3.5 text-xs font-semibold uppercase tracking-[0.18em] text-[#080808] transition hover:bg-brass-hover"
                    >
                      <span>Записаться на услугу</span>
                      <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                    </Link>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
