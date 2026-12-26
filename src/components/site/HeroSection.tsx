"use client";

import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Clock, Send, Star } from "lucide-react";
import Link from "next/link";
import { MagneticButton } from "@/components/motion/MagneticButton";
import { formatPriceUzs, siteConfig } from "@/config/site";
import type { BarberItem, ServiceItem } from "@/data/mock-barbershop";

interface HeroSectionProps {
  nextSlot: {
    barber: BarberItem;
    service: ServiceItem;
    dateLabel: string;
    time: string;
  };
}

export function HeroSection({ nextSlot }: HeroSectionProps) {
  const prefersReducedMotion = useReducedMotion();

  const lineVariants = {
    hidden: prefersReducedMotion
      ? { opacity: 1, y: 0 }
      : { opacity: 0, y: 42 },
    visible: (index: number) => ({
      opacity: 1,
      y: 0,
      transition: {
        duration: 0.9,
        delay: 0.08 + index * 0.11,
        ease: [0.22, 1, 0.36, 1] as const,
      },
    }),
  };

  return (
    <section className="relative overflow-hidden bg-canvas pb-16 pt-28 sm:pb-24 sm:pt-36 lg:flex lg:min-h-screen lg:items-end lg:pb-20 lg:pt-36">
      {/* Полноэкранное фоновое видео без звука и на автоповторе */}
      <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
        <video
          src="/videos/hero-bg.mp4"
          poster="/images/hero-craft.jpg"
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          aria-hidden="true"
          className="h-full w-full object-cover brightness-[0.72] contrast-[1.06] saturate-[0.82]"
        />
        {/* Кинематографическая виньетка для чистого контраста типографики */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#080808]/92 via-[#080808]/62 to-[#080808]/28"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#080808] via-[#080808]/18 to-[#080808]/65"
        />
        <div
          aria-hidden="true"
          className="absolute -top-24 right-1/4 h-[520px] w-[520px] rounded-full bg-brass/[0.08] blur-[140px]"
        />
      </div>

      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-0 z-10 h-px w-full bg-gradient-to-r from-transparent via-white/[0.12] to-transparent"
      />

      <div className="relative z-10 mx-auto grid w-full max-w-[1440px] grid-cols-1 items-end gap-12 px-5 sm:px-8 lg:grid-cols-12 lg:gap-10 lg:px-12">
        {/* Левая колонка: редакционная типографика и CTA */}
        <div className="flex flex-col justify-between lg:col-span-7 lg:pb-2">
          <div>
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
              className="mb-8 inline-flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.22em] text-stone"
            >
              <span className="text-brass">00</span>
              <span className="h-px w-8 bg-brass/60" aria-hidden="true" />
              <span>Барбершоп премиум-класса · {siteConfig.city}</span>
            </motion.div>

            <h1 className="font-display text-[clamp(3.3rem,8.4vw,7.4rem)] font-normal leading-[0.88] tracking-[-0.025em] text-ivory drop-shadow-[0_12px_36px_rgba(0,0,0,0.45)]">
              <span className="block overflow-hidden pb-1">
                <motion.span
                  className="block"
                  custom={0}
                  initial="hidden"
                  animate="visible"
                  variants={lineVariants}
                >
                  АРХИТЕКТУРА
                </motion.span>
              </span>
              <span className="block overflow-hidden pb-1">
                <motion.span
                  className="block italic text-brass"
                  custom={1}
                  initial="hidden"
                  animate="visible"
                  variants={lineVariants}
                >
                  МУЖСКОГО
                </motion.span>
              </span>
              <span className="block overflow-hidden pb-2">
                <motion.span
                  className="block"
                  custom={2}
                  initial="hidden"
                  animate="visible"
                  variants={lineVariants}
                >
                  СТИЛЯ.
                </motion.span>
              </span>
            </h1>

            <motion.p
              initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.8,
                delay: 0.38,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="mt-8 max-w-xl text-base font-light leading-relaxed text-ivory/85 sm:text-lg"
            >
              Камерное пространство в центре Ташкента, где форма стрижки
              строится под анатомию лица, опасная бритва работает без спешки, а
              тишина и свет становятся частью ритуала.
            </motion.p>

            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.8,
                delay: 0.5,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="mt-10 flex flex-wrap items-center gap-4"
            >
              <MagneticButton
                href="/booking"
                className="group rounded-full bg-brass px-7 py-4 text-xs font-semibold uppercase tracking-[0.18em] text-[#080808] hover:bg-brass-hover"
              >
                <span>Записаться онлайн</span>
                <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </MagneticButton>

              <MagneticButton
                href={siteConfig.telegramBotUrl}
                external
                className="group rounded-full border border-white/[0.2] bg-black/35 px-6 py-4 text-xs font-medium uppercase tracking-[0.18em] text-ivory backdrop-blur-md hover:border-brass/70 hover:text-brass"
              >
                <Send className="h-3.5 w-3.5 text-brass" />
                <span>Запись в Telegram</span>
              </MagneticButton>
            </motion.div>
          </div>

          {/* 3 сдержанных редакционных показателя */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.75,
              delay: 0.62,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="mt-14 grid grid-cols-3 gap-6 border-t border-white/[0.14] pt-8 sm:max-w-lg lg:mt-16"
          >
            <div>
              <p className="flex items-center gap-1.5 font-mono text-2xl font-normal text-ivory font-tabular sm:text-3xl">
                {siteConfig.stats.rating}
                <Star className="h-4 w-4 fill-brass text-brass" />
              </p>
              <p className="mt-1 text-[11px] uppercase tracking-[0.16em] text-stone">
                Рейтинг гостей
              </p>
            </div>
            <div>
              <p className="font-mono text-2xl font-normal text-ivory font-tabular sm:text-3xl">
                0{siteConfig.stats.mastersCount}
              </p>
              <p className="mt-1 text-[11px] uppercase tracking-[0.16em] text-stone">
                Топ-мастера
              </p>
            </div>
            <div>
              <p className="font-mono text-2xl font-normal text-ivory font-tabular sm:text-3xl">
                12.4k+
              </p>
              <p className="mt-1 text-[11px] uppercase tracking-[0.16em] text-stone">
                Визитов
              </p>
            </div>
          </motion.div>
        </div>

        {/* Правая колонка: открытый вид на видео + стеклянная карточка ближайшего слота */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: 0.9,
            delay: 0.35,
            ease: [0.22, 1, 0.36, 1],
          }}
          className="flex flex-col items-stretch justify-end gap-4 lg:col-span-5 lg:items-end lg:pb-2"
        >
          <div className="flex items-center justify-between gap-4 font-mono text-[10px] uppercase tracking-[0.22em] text-ivory/75 lg:w-full lg:max-w-[440px]">
            <span>{siteConfig.cityCode} / EST. 2021</span>
            <span>{siteConfig.coordinates.split(",")[0]}</span>
          </div>

          <Link
            href={`/booking?barber=${nextSlot.barber.slug}&service=${nextSlot.service.slug}&time=${encodeURIComponent(nextSlot.time)}`}
            className="group block w-full border border-white/[0.16] bg-[#0B0B0D]/72 p-5 backdrop-blur-xl transition duration-300 hover:border-brass/70 hover:bg-[#0B0B0D]/86 lg:max-w-[440px]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-brass">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                Ближайший свободный слот
              </span>
              <ArrowUpRight className="h-4 w-4 text-stone transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-brass" />
            </div>

            <div className="mt-3 flex items-end justify-between gap-4">
              <div>
                <p className="font-mono text-2xl font-normal text-ivory font-tabular">
                  {nextSlot.dateLabel} · {nextSlot.time}
                </p>
                <p className="mt-1 text-sm text-stone">
                  {nextSlot.barber.name} ·{" "}
                  <span className="text-ash">{nextSlot.barber.grade}</span>
                </p>
              </div>
              <div className="hidden text-right sm:block">
                <p className="inline-flex items-center gap-1 font-mono text-[11px] text-ash font-tabular">
                  <Clock className="h-3 w-3 text-brass" />
                  {nextSlot.service.durationMinutes} мин
                </p>
                <p className="mt-1 font-mono text-xs text-ivory font-tabular">
                  {formatPriceUzs(nextSlot.service.priceUzs)}
                </p>
              </div>
            </div>
          </Link>
        </motion.div>
      </div>
    </section>
  );
}
