"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Expand } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { Lightbox } from "@/components/ui/Lightbox";
import type { BarberPortfolioItem } from "@/data/mock-barbershop";
import { cn } from "@/lib/cn";

interface BarberPortfolioSliderProps {
  items: BarberPortfolioItem[];
  barberName: string;
}

export function BarberPortfolioSlider({
  items,
  barberName,
}: BarberPortfolioSliderProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  if (items.length === 0) return null;

  const current = items[activeIndex] ?? items[0];
  const slides = items.map((item) => ({
    imageUrl: item.imageUrl,
    caption: item.caption,
  }));

  const handlePrev = () => {
    setActiveIndex((prev) => (prev - 1 + items.length) % items.length);
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev + 1) % items.length);
  };

  return (
    <div>
      <div className="relative border border-white/[0.1] bg-surface p-2.5 sm:p-3">
        <div
          onClick={() => setLightboxIndex(activeIndex)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setLightboxIndex(activeIndex);
            }
          }}
          className="group relative aspect-[16/10] w-full cursor-zoom-in overflow-hidden bg-elevated"
          aria-label="Открыть фотографию на весь экран"
        >
          <AnimatePresence mode="wait">
            {current ? (
              <motion.div
                key={current.id}
                initial={{ opacity: 0.2, scale: 1.03 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0.2, scale: 0.99 }}
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                className="relative h-full w-full"
              >
                <Image
                  src={current.imageUrl}
                  alt={`${barberName}: ${current.caption}`}
                  fill
                  sizes="(max-width: 1024px) 100vw, 75vw"
                  className="object-cover contrast-[1.05] brightness-[0.92] transition-transform duration-700 group-hover:scale-[1.02]"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#080808]/80 via-transparent to-transparent"
                />
              </motion.div>
            ) : null}
          </AnimatePresence>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setLightboxIndex(activeIndex);
            }}
            className="absolute right-4 top-4 inline-flex items-center gap-2 rounded-full border border-white/20 bg-black/60 px-3.5 py-2 font-mono text-[10px] uppercase tracking-[0.16em] text-ivory backdrop-blur-md transition hover:border-brass hover:text-brass"
          >
            <Expand className="h-3.5 w-3.5" />
            <span>Lightbox</span>
          </button>

          <div className="pointer-events-none absolute bottom-4 left-4 right-4 flex items-end justify-between gap-4">
            <p className="max-w-lg text-sm text-ivory/90">{current?.caption}</p>
            <span className="shrink-0 font-mono text-xs text-brass font-tabular">
              {String(activeIndex + 1).padStart(2, "0")} /{" "}
              {String(items.length).padStart(2, "0")}
            </span>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2 overflow-x-auto pb-1">
            {items.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={cn(
                  "relative h-14 w-20 shrink-0 overflow-hidden border transition sm:h-16 sm:w-24",
                  idx === activeIndex
                    ? "border-brass opacity-100"
                    : "border-white/[0.1] opacity-50 hover:opacity-90",
                )}
                aria-label={`Показать работу ${idx + 1}`}
              >
                <Image
                  src={item.imageUrl}
                  alt={item.caption}
                  fill
                  sizes="96px"
                  className="object-cover"
                />
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrev}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.14] text-ivory transition hover:border-brass hover:text-brass"
              aria-label="Предыдущая работа"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.14] text-ivory transition hover:border-brass hover:text-brass"
              aria-label="Следующая работа"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      <Lightbox
        slides={slides}
        activeIndex={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onChangeIndex={setLightboxIndex}
      />
    </div>
  );
}
