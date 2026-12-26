"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarClock,
  Star,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AmbientBrassCanvas } from "@/components/motion/AmbientBrassCanvas";
import type { BarberItem } from "@/data/mock-barbershop";
import { cn } from "@/lib/cn";

interface MastersShowcaseProps {
  barbers: BarberItem[];
}

export function MastersShowcase({ barbers }: MastersShowcaseProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const watermarkRef = useRef<HTMLParagraphElement>(null);
  const scrollProgressRef = useRef(0);
  const activeIndexRef = useRef(0);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);

    const section = sectionRef.current;
    const viewport = viewportRef.current;
    const track = trackRef.current;

    if (!section || !viewport || !track) return;

    const mm = gsap.matchMedia();

    const ctx = gsap.context(() => {
      // Desktop: React-safe CSS sticky + GSAP ScrollTrigger без pin-spacer
      // (не мутирует родительский DOM-узел, исключает removeChild при переходах)
      mm.add(
        "(min-width: 1024px) and (prefers-reduced-motion: no-preference)",
        () => {
          const getDistance = () =>
            Math.max(0, track.scrollWidth - viewport.clientWidth);

          const syncSectionHeight = () => {
            const distance = getDistance();
            section.style.height = `${window.innerHeight + distance + 180}px`;
          };

          syncSectionHeight();
          ScrollTrigger.addEventListener("refreshInit", syncSectionHeight);

          const horizontalTween = gsap.to(track, {
            x: () => -getDistance(),
            ease: "none",
            scrollTrigger: {
              trigger: section,
              start: "top top",
              end: "bottom bottom",
              scrub: 0.9,
              invalidateOnRefresh: true,
              onUpdate: (self) => {
                scrollProgressRef.current = self.progress;

                if (progressBarRef.current) {
                  progressBarRef.current.style.transform = `scaleX(${self.progress})`;
                }

                const nextActive = Math.min(
                  barbers.length - 1,
                  Math.max(0, Math.round(self.progress * (barbers.length - 1))),
                );
                if (nextActive !== activeIndexRef.current) {
                  activeIndexRef.current = nextActive;
                  setActiveIndex(nextActive);
                }
              },
            },
          });

          // Внутренний горизонтальный параллакс портретов внутри карточек
          const images = track.querySelectorAll<HTMLElement>("[data-parallax-img]");
          images.forEach((img) => {
            gsap.fromTo(
              img,
              { xPercent: -6, scale: 1.14 },
              {
                xPercent: 6,
                scale: 1.14,
                ease: "none",
                scrollTrigger: {
                  trigger: img.closest("[data-barber-card]") ?? img,
                  containerAnimation: horizontalTween,
                  start: "left right",
                  end: "right left",
                  scrub: true,
                },
              },
            );
          });

          // Противоходный параллакс фонового watermark
          if (watermarkRef.current) {
            gsap.fromTo(
              watermarkRef.current,
              { xPercent: 8 },
              {
                xPercent: -24,
                ease: "none",
                scrollTrigger: {
                  trigger: section,
                  start: "top top",
                  end: "bottom bottom",
                  scrub: 1,
                  invalidateOnRefresh: true,
                },
              },
            );
          }

          return () => {
            ScrollTrigger.removeEventListener("refreshInit", syncSectionHeight);
            section.style.height = "";
            if (progressBarRef.current) {
              progressBarRef.current.style.transform = "scaleX(0)";
            }
            scrollProgressRef.current = 0;
          };
        },
      );

      // Mobile / Tablet: плавное stagger-появление без sticky-блокировки
      mm.add(
        "(max-width: 1023px) and (prefers-reduced-motion: no-preference)",
        () => {
          section.style.height = "";
          const cards = track.querySelectorAll<HTMLElement>("[data-barber-card]");
          gsap.fromTo(
            cards,
            { opacity: 0, y: 28 },
            {
              opacity: 1,
              y: 0,
              duration: 0.72,
              stagger: 0.08,
              ease: "power3.out",
              scrollTrigger: {
                trigger: track,
                start: "top 82%",
                once: true,
              },
            },
          );
        },
      );
    }, section);

    const refreshTimer = window.setTimeout(() => {
      ScrollTrigger.refresh();
    }, 120);

    return () => {
      window.clearTimeout(refreshTimer);
      mm.revert();
      ctx.revert();
      section.style.height = "";
    };
  }, [barbers.length]);

  const totalLabel = String(barbers.length).padStart(2, "0");
  const activeLabel = String(activeIndex + 1).padStart(2, "0");

  return (
    <section
      id="barbers"
      ref={sectionRef}
      className="relative overflow-x-clip border-b border-white/[0.08] bg-surface/50"
    >
      <div className="relative overflow-hidden py-20 lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:justify-center lg:py-16">
        {/* Деликатный 3D-слой частиц на Three.js, синхронизированный с ScrollTrigger */}
        <AmbientBrassCanvas
          progressRef={scrollProgressRef}
          className="pointer-events-none absolute inset-0 z-0 opacity-80"
        />

        {/* Крупный фоновый editorial-текст с противоходным параллаксом */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-1/2 z-0 -translate-y-1/2 select-none overflow-hidden"
        >
          <p
            ref={watermarkRef}
            className="whitespace-nowrap font-display text-[22vw] font-normal leading-none tracking-[0.04em] text-white/[0.025] will-change-transform"
          >
            {totalLabel} MASTERS · NOIR CUT ·
          </p>
        </div>

        {/* Шапка секции */}
        <div className="relative z-10 mx-auto w-full max-w-[1440px] px-5 sm:px-8 lg:px-12">
          <div className="flex flex-col justify-between gap-6 border-b border-white/[0.09] pb-8 md:flex-row md:items-end">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-brass">
                02 / Команда · {totalLabel} мастеров
              </p>
              <h2 className="mt-3 font-display text-4xl font-normal tracking-[-0.02em] text-ivory sm:text-5xl lg:text-6xl">
                Мастера <span className="italic text-brass">своего дела</span>
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-6">
              <div className="hidden items-center gap-3 font-mono text-[11px] uppercase tracking-[0.2em] text-ash lg:flex">
                <ArrowDownRight className="h-3.5 w-3.5 text-brass" />
                <span>Листайте вниз</span>
              </div>

              <Link
                href="/barbers"
                className="group inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.2em] text-stone transition hover:text-brass"
              >
                <span>Все мастера ({barbers.length})</span>
                <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </Link>
            </div>
          </div>
        </div>

        {/* Трек карточек барберов */}
        <div
          ref={viewportRef}
          className="relative z-10 mt-10 w-full overflow-x-auto pb-4 lg:mt-12 lg:overflow-visible lg:pb-0"
        >
          <div
            ref={trackRef}
            className="flex gap-6 px-5 will-change-transform sm:px-8 lg:w-max lg:gap-7 lg:px-12 xl:px-[max(3rem,calc((100vw-1440px)/2+3rem))]"
          >
            {barbers.map((barber, index) => (
              <article
                key={barber.id}
                data-barber-card
                className={cn(
                  "group flex w-[82vw] max-w-[330px] shrink-0 flex-col border border-white/[0.1] bg-[#0d0d0f]/95 backdrop-blur-sm transition-colors duration-500 hover:border-brass/60 lg:w-[325px] xl:w-[345px]",
                  index % 2 === 1 ? "lg:translate-y-6" : "lg:-translate-y-2",
                )}
              >
                <Link
                  href={`/barbers/${barber.slug}`}
                  className="relative block aspect-[3/4] overflow-hidden bg-elevated"
                >
                  <div
                    data-parallax-img
                    className="relative h-full w-full will-change-transform"
                  >
                    <Image
                      src={barber.avatarUrl}
                      alt={`${barber.name} — ${barber.grade} в NOIR CUT`}
                      fill
                      sizes="(max-width: 1024px) 82vw, 350px"
                      className="object-cover grayscale-[40%] contrast-[1.06] transition-all duration-700 ease-out group-hover:scale-105 group-hover:grayscale-0"
                    />
                  </div>
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#080808]/92 via-transparent to-transparent"
                  />

                  {/* Номер карточки + грейд + рейтинг */}
                  <div className="absolute left-4 right-4 top-4 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="border border-white/15 bg-black/65 px-2 py-1 font-mono text-[10px] text-brass backdrop-blur-md font-tabular">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <span className="border border-white/15 bg-black/55 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-ivory backdrop-blur-md">
                        {barber.grade}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 border border-white/15 bg-black/55 px-2 py-1 font-mono text-[10px] text-brass backdrop-blur-md font-tabular">
                      <Star className="h-3 w-3 fill-brass text-brass" />
                      {barber.ratingAvg.toFixed(2)}
                    </span>
                  </div>

                  {/* Ближайший свободный слот */}
                  <div className="absolute bottom-4 left-4 right-4">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#080808]/88 px-3 py-1 font-mono text-[10px] text-ivory/95 backdrop-blur-md font-tabular">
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
            ))}

            {/* Финальная карточка-призыв к просмотру всех мастеров */}
            <Link
              href="/barbers"
              className="group flex w-[78vw] max-w-[290px] shrink-0 flex-col items-center justify-center border border-dashed border-white/[0.18] bg-surface/70 p-8 text-center backdrop-blur-sm transition duration-300 hover:border-brass/70 hover:bg-elevated lg:w-[290px]"
            >
              <span className="font-mono text-[11px] uppercase tracking-[0.22em] text-brass">
                Вся команда
              </span>
              <p className="mt-4 font-display text-4xl font-normal italic text-ivory">
                Смотреть все профили
              </p>
              <p className="mt-3 text-xs leading-relaxed text-ash">
                Портфолио работ, специализации, отзывы и ближайшие свободные
                окна всех {barbers.length} барберов.
              </p>
              <span className="mt-8 inline-flex h-12 w-12 items-center justify-center rounded-full border border-brass/60 text-brass transition-transform duration-300 group-hover:scale-110 group-hover:bg-brass group-hover:text-[#080808]">
                <ArrowUpRight className="h-5 w-5" />
              </span>
            </Link>
          </div>
        </div>

        {/* Индикатор прогресса горизонтального скролла (desktop) */}
        <div className="relative z-10 mx-auto mt-10 hidden w-full max-w-[1440px] items-center justify-between gap-6 px-12 lg:flex">
          <span className="font-mono text-xs text-ivory font-tabular">
            <span className="text-brass">{activeLabel}</span>
            <span className="text-ash"> / {totalLabel}</span>
          </span>

          <div className="relative h-px flex-1 overflow-hidden bg-white/[0.12]">
            <div
              ref={progressBarRef}
              style={{ transform: "scaleX(0)" }}
              className="h-full w-full origin-left bg-brass will-change-transform"
            />
          </div>

          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-ash">
            GSAP ScrollTrigger · Three.js
          </span>
        </div>
      </div>
    </section>
  );
}
