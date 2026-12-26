"use client";

import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Clock, Send, Star } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { MagneticButton } from "@/components/motion/MagneticButton";
import { ParallaxFrame } from "@/components/motion/ParallaxFrame";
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
    <section className="relative overflow-hidden pb-16 pt-28 sm:pb-24 sm:pt-36 lg:min-h-[96vh] lg:pb-20 lg:pt-36">
      {/* Тонкий атмосферный свет без кричащих градиентов */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 right-1/4 h-[540px] w-[540px] rounded-full bg-brass/[0.06] blur-[140px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-0 h-px w-full bg-gradient-to-r from-transparent via-white/[0.1] to-transparent"
      />

      <div className="mx-auto grid w-full max-w-[1440px] grid-cols-1 items-end gap-12 px-5 sm:px-8 lg:grid-cols-12 lg:gap-10 lg:px-12">
        {/* Левая колонка: редакционная типографика и CTA */}
        <div className="flex flex-col justify-between lg:col-span-7 lg:pb-4">
          <div>
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
              className="mb-8 inline-flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.22em] text-ash"
            >
              <span className="text-brass">00</span>
              <span className="h-px w-8 bg-brass/50" aria-hidden="true" />
              <span>Барбершоп премиум-класса · {siteConfig.city}</span>
            </motion.div>

            <h1 className="font-display text-[clamp(3.3rem,8.4vw,7.4rem)] font-normal leading-[0.88] tracking-[-0.025em] text-ivory">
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
              className="mt-8 max-w-xl text-base font-light leading-relaxed text-stone sm:text-lg"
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
                className="group rounded-full border border-white/[0.16] bg-white/[0.02] px-6 py-4 text-xs font-medium uppercase tracking-[0.18em] text-ivory hover:border-brass/70 hover:text-brass"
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
            className="mt-14 grid grid-cols-3 gap-6 border-t border-white/[0.09] pt-8 sm:max-w-lg lg:mt-20"
          >
            <div>
              <p className="flex items-center gap-1.5 font-mono text-2xl font-normal text-ivory font-tabular sm:text-3xl">
                {siteConfig.stats.rating}
                <Star className="h-4 w-4 fill-brass text-brass" />
              </p>
              <p className="mt-1 text-[11px] uppercase tracking-[0.16em] text-ash">
                Рейтинг гостей
              </p>
            </div>
            <div>
              <p className="font-mono text-2xl font-normal text-ivory font-tabular sm:text-3xl">
                0{siteConfig.stats.mastersCount}
              </p>
              <p className="mt-1 text-[11px] uppercase tracking-[0.16em] text-ash">
                Топ-мастера
              </p>
            </div>
            <div>
              <p className="font-mono text-2xl font-normal text-ivory font-tabular sm:text-3xl">
                12.4k+
              </p>
              <p className="mt-1 text-[11px] uppercase tracking-[0.16em] text-ash">
                Визитов
              </p>
            </div>
          </motion.div>
        </div>

        {/* Правая колонка: параллакс-кадр и живой виджет ближайшего слота */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{
            duration: 1.0,
            delay: 0.22,
            ease: [0.22, 1, 0.36, 1],
          }}
          className="relative lg:col-span-5"
        >
          <div className="relative border border-white/[0.1] bg-surface p-2.5 sm:p-3">
            <ParallaxFrame
              offset={30}
              className="aspect-[3/4] w-full bg-elevated"
            >
              <Image
                src="/images/hero-craft.jpg"
                alt="Интерьер премиального барбершопа NOIR CUT в Ташкенте"
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 42vw"
                className="object-cover grayscale-[22%] contrast-[1.06] brightness-[0.86]"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#080808]/90 via-[#080808]/20 to-transparent"
              />
            </ParallaxFrame>

            {/* Верхняя маркировка кадра */}
            <div className="pointer-events-none absolute left-6 right-6 top-6 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.22em] text-ivory/80">
              <span>{siteConfig.cityCode} / EST. 2021</span>
              <span>{siteConfig.coordinates.split(",")[0]}</span>
            </div>

            {/* Парящая карточка ближайшего свободного слота */}
            <Link
              href={`/booking?barber=${nextSlot.barber.slug}&service=${nextSlot.service.slug}&time=${encodeURIComponent(nextSlot.time)}`}
              className="group absolute bottom-6 left-6 right-6 block border border-white/[0.14] bg-[#0B0B0D]/88 p-5 backdrop-blur-xl transition duration-300 hover:border-brass/70"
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
          </div>
        </motion.div>
      </div>
    </section>
  );
}
