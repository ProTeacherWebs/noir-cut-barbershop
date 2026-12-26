"use client";

import { motion } from "framer-motion";
import { ArrowUpRight, CalendarClock, Star } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import type { BarberItem } from "@/data/mock-barbershop";
import { cn } from "@/lib/cn";

interface BarbersDirectoryProps {
  barbers: BarberItem[];
}

const FILTERS = [
  { key: "all", label: "Все мастера" },
  { key: "classic", label: "Классика и ножницы" },
  { key: "fade", label: "Skin Fade" },
  { key: "beard", label: "Борода и бритьё" },
] as const;

type FilterKey = (typeof FILTERS)[number]["key"];

function matchesFilter(barber: BarberItem, filter: FilterKey): boolean {
  if (filter === "all") return true;
  const joined = `${barber.grade} ${barber.specializations.join(" ")}`.toLowerCase();
  if (filter === "classic") {
    return (
      joined.includes("классик") ||
      joined.includes("ножниц") ||
      joined.includes("средняя длина") ||
      joined.includes("side part")
    );
  }
  if (filter === "fade") {
    return (
      joined.includes("fade") ||
      joined.includes("crop") ||
      joined.includes("taper") ||
      joined.includes("buzz")
    );
  }
  return joined.includes("бород") || joined.includes("брить") || joined.includes("лезв");
}

export function BarbersDirectory({ barbers }: BarbersDirectoryProps) {
  const [filter, setFilter] = useState<FilterKey>("all");
  const filtered = barbers.filter((barber) => matchesFilter(barber, filter));

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 border-b border-white/[0.09] pb-8">
        {FILTERS.map((item) => {
          const isActive = filter === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setFilter(item.key)}
              className={cn(
                "rounded-full border px-5 py-2.5 text-xs uppercase tracking-[0.18em] transition-colors duration-300",
                isActive
                  ? "border-brass bg-brass/15 text-ivory"
                  : "border-white/[0.12] text-stone hover:border-white/30 hover:text-ivory",
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <div className="mt-12 grid grid-cols-1 gap-7 sm:grid-cols-2 lg:grid-cols-4">
        {filtered.map((barber, index) => (
          <motion.article
            key={barber.id}
            layout
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.38, delay: Math.min(index * 0.04, 0.24) }}
            className="group flex h-full flex-col border border-white/[0.09] bg-surface transition-colors duration-500 hover:border-brass/55"
          >
            <Link
              href={`/barbers/${barber.slug}`}
              className="relative block aspect-[3/4] overflow-hidden bg-elevated"
            >
              <Image
                src={barber.avatarUrl}
                alt={`${barber.name} — ${barber.grade} в NOIR CUT`}
                fill
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                className="object-cover grayscale-[38%] contrast-[1.06] transition-all duration-700 ease-out group-hover:scale-105 group-hover:grayscale-0"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#080808]/92 via-transparent to-transparent"
              />

              <div className="absolute left-4 right-4 top-4 flex items-center justify-between gap-2">
                <span className="border border-white/15 bg-black/55 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-ivory backdrop-blur-md">
                  {barber.grade}
                </span>
                <span className="inline-flex items-center gap-1 border border-white/15 bg-black/55 px-2 py-1 font-mono text-[10px] text-brass backdrop-blur-md font-tabular">
                  <Star className="h-3 w-3 fill-brass text-brass" />
                  {barber.ratingAvg.toFixed(2)}
                </span>
              </div>

              <div className="absolute bottom-4 left-4 right-4">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#080808]/88 px-3 py-1 font-mono text-[10px] text-ivory/95 backdrop-blur-md font-tabular">
                  <CalendarClock className="h-3 w-3 text-brass" />
                  {barber.nextSlotLabel}
                </span>
              </div>
            </Link>

            <div className="flex flex-1 flex-col p-5">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-display text-2xl font-normal text-ivory transition-colors group-hover:text-brass">
                  {barber.name}
                </h2>
                <span className="shrink-0 font-mono text-[11px] text-ash font-tabular">
                  {barber.experienceYears} лет
                </span>
              </div>

              <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-ash">
                {barber.bio}
              </p>

              <div className="mt-4 flex flex-wrap gap-1.5">
                {barber.specializations.slice(0, 3).map((tag) => (
                  <span
                    key={tag}
                    className="border border-white/[0.08] bg-elevated/80 px-2 py-1 font-mono text-[9px] uppercase tracking-[0.14em] text-stone"
                  >
                    {tag}
                  </span>
                ))}
              </div>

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
          </motion.article>
        ))}
      </div>
    </div>
  );
}
