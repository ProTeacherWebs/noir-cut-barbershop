"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, ArrowUpRight, Star } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Reveal } from "@/components/motion/Reveal";
import { siteConfig } from "@/config/site";
import type { ReviewItem } from "@/data/mock-barbershop";

interface ReviewsSliderProps {
  reviews: ReviewItem[];
}

export function ReviewsSlider({ reviews }: ReviewsSliderProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const current = reviews[currentIndex] ?? reviews[0];

  const handlePrev = () => {
    setCurrentIndex((prev) => (prev - 1 + reviews.length) % reviews.length);
  };

  const handleNext = () => {
    setCurrentIndex((prev) => (prev + 1) % reviews.length);
  };

  return (
    <section
      id="reviews"
      className="relative border-b border-white/[0.08] bg-surface/50 py-24 sm:py-32"
    >
      <div className="mx-auto w-full max-w-[1440px] px-5 sm:px-8 lg:px-12">
        <Reveal className="flex flex-col justify-between gap-6 border-b border-white/[0.09] pb-10 sm:flex-row sm:items-end">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-brass">
              04 / Отзывы гостей
            </p>
            <h2 className="mt-3 font-display text-4xl font-normal tracking-[-0.02em] text-ivory sm:text-5xl">
              Слова тех, кто{" "}
              <span className="italic text-brass">возвращается</span>
            </h2>
          </div>

          <div className="flex items-center gap-6">
            <div className="text-right">
              <p className="flex items-center gap-1.5 font-mono text-xl text-ivory font-tabular">
                {siteConfig.stats.rating}
                <Star className="h-4 w-4 fill-brass text-brass" />
              </p>
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-ash font-tabular">
                {siteConfig.stats.reviewsCount} оценок
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrev}
                className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/[0.15] text-ivory transition hover:border-brass hover:text-brass"
                aria-label="Предыдущий отзыв"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/[0.15] text-ivory transition hover:border-brass hover:text-brass"
                aria-label="Следующий отзыв"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </Reveal>

        <div className="mt-14 grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-2">
            <p className="font-mono text-3xl font-light text-brass font-tabular sm:text-4xl">
              {String(currentIndex + 1).padStart(2, "0")}
              <span className="text-ash/60">
                {" "}
                / {String(reviews.length).padStart(2, "0")}
              </span>
            </p>
          </div>

          <div className="min-h-[240px] lg:col-span-10">
            <AnimatePresence mode="wait">
              {current ? (
                <motion.div
                  key={current.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -16 }}
                  transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
                >
                  <div className="flex items-center gap-1 text-brass">
                    {Array.from({ length: current.rating }).map((_, idx) => (
                      <Star key={idx} className="h-4 w-4 fill-brass" />
                    ))}
                  </div>

                  <blockquote className="mt-6 max-w-4xl font-display text-3xl font-normal italic leading-[1.22] text-ivory sm:text-4xl lg:text-[2.75rem]">
                    «{current.comment}»
                  </blockquote>

                  <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.08] pt-6">
                    <div>
                      <p className="text-sm font-semibold text-ivory">
                        {current.clientName}
                      </p>
                      <p className="mt-0.5 text-xs text-ash">
                        {current.serviceName} · {current.dateLabel}
                      </p>
                    </div>

                    <Link
                      href={`/barbers/${current.barberSlug}`}
                      className="group inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-[0.18em] text-brass transition hover:text-ivory"
                    >
                      <span>Мастер: {current.barberName}</span>
                      <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                    </Link>
                  </div>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}
