"use client";

import { ArrowUpRight, CalendarClock, Star } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Reveal } from "@/components/motion/Reveal";
import type { BarberItem } from "@/data/mock-barbershop";
import { cn } from "@/lib/cn";

interface MastersShowcaseProps {
  barbers: BarberItem[];
}

export function MastersShowcase({ barbers }: MastersShowcaseProps) {
  return (
    <section
      id="barbers"
      className="relative border-b border-white/[0.08] bg-surface/40 py-24 sm:py-32"
    >
      <div className="mx-auto w-full max-w-[1440px] px-5 sm:px-8 lg:px-12">
        <Reveal className="flex flex-col justify-between gap-6 border-b border-white/[0.09] pb-10 md:flex-row md:items-end">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-brass">
              02 / Команда
            </p>
            <h2 className="mt-3 font-display text-4xl font-normal tracking-[-0.02em] text-ivory sm:text-5xl lg:text-6xl">
              Мастера <span className="italic text-brass">своего дела</span>
            </h2>
          </div>

          <Link
            href="/barbers"
            className="group inline-flex items-center gap-2 self-start font-mono text-xs uppercase tracking-[0.2em] text-stone transition hover:text-brass md:self-auto"
          >
            <span>Все мастера</span>
            <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </Link>
        </Reveal>

        <div className="mt-14 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
          {barbers.map((barber, index) => (
            <Reveal
              key={barber.id}
              delay={index * 0.08}
              className={cn(index % 2 === 1 ? "lg:mt-12" : "")}
            >
              <article className="group flex h-full flex-col border border-white/[0.09] bg-surface transition-colors duration-500 hover:border-brass/50">
                <Link
                  href={`/barbers/${barber.slug}`}
                  className="relative block aspect-[3/4] overflow-hidden bg-elevated"
                >
                  <Image
                    src={barber.avatarUrl}
                    alt={`${barber.name} — ${barber.grade} в NOIR CUT`}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                    className="object-cover grayscale-[42%] contrast-[1.06] transition-all duration-700 ease-out group-hover:scale-105 group-hover:grayscale-0"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#080808]/90 via-transparent to-transparent"
                  />

                  <div className="absolute left-4 right-4 top-4 flex items-center justify-between">
                    <span className="border border-white/15 bg-black/55 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.16em] text-ivory backdrop-blur-md">
                      {barber.grade}
                    </span>
                    <span className="inline-flex items-center gap-1 border border-white/15 bg-black/55 px-2 py-1 font-mono text-[10px] text-brass backdrop-blur-md font-tabular">
                      <Star className="h-3 w-3 fill-brass text-brass" />
                      {barber.ratingAvg.toFixed(2)}
                    </span>
                  </div>

                  <div className="absolute bottom-4 left-4 right-4">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#080808]/85 px-3 py-1 font-mono text-[10px] text-ivory/90 backdrop-blur-md font-tabular">
                      <CalendarClock className="h-3 w-3 text-brass" />
                      {barber.nextSlotLabel}
                    </span>
                  </div>
                </Link>

                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-display text-2xl font-normal text-ivory transition-colors group-hover:text-brass">
                      {barber.name}
                    </h3>
                    <span className="shrink-0 font-mono text-[11px] text-ash font-tabular">
                      {barber.experienceYears} лет
                    </span>
                  </div>

                  <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-ash">
                    {barber.specializations.slice(0, 3).join(" · ")}
                  </p>

                  <div className="mt-auto grid grid-cols-2 gap-2.5 pt-5">
                    <Link
                      href={`/barbers/${barber.slug}`}
                      className="inline-flex items-center justify-center rounded-full border border-white/[0.14] px-3 py-2.5 text-[10px] font-medium uppercase tracking-[0.16em] text-ivory transition hover:border-brass/70 hover:text-brass"
                    >
                      Подробнее
                    </Link>
                    <Link
                      href={`/booking?barber=${barber.slug}&service=${barber.nextSlotServiceSlug}&time=${encodeURIComponent(barber.nextSlotTime)}`}
                      className="inline-flex items-center justify-center gap-1 rounded-full bg-brass px-3 py-2.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#080808] transition hover:bg-brass-hover"
                    >
                      <span>Запись</span>
                      <ArrowUpRight className="h-3 w-3" />
                    </Link>
                  </div>
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
