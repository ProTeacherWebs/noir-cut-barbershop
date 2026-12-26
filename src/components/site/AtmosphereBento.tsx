"use client";

import { Coffee, Flame, ShieldCheck, Sparkles } from "lucide-react";
import Image from "next/image";
import { ParallaxFrame } from "@/components/motion/ParallaxFrame";
import { Reveal } from "@/components/motion/Reveal";

const PILLARS = [
  {
    icon: ShieldCheck,
    title: "Медицинская стерилизация",
    text: "Полный цикл обработки инструментов в сухожаре после каждого гостя и одноразовые лезвия.",
  },
  {
    icon: Sparkles,
    title: "Премиальная косметика",
    text: "Матовые текстуры, японские масла и безаммиачные уходы без резкого запаха.",
  },
  {
    icon: Flame,
    title: "Ритуал горячего полотенца",
    text: "Эвкалиптовый пар и правильная температура раскрывают поры перед бритьём и окантовкой.",
  },
  {
    icon: Coffee,
    title: "Эспрессо и выдержанный бар",
    text: "Свежесваренный спешелти-кофе, холодный тоник или бокал односолодового к вашему визиту.",
  },
];

export function AtmosphereBento() {
  return (
    <section
      id="atmosphere"
      className="relative border-b border-white/[0.08] bg-canvas py-24 sm:py-32"
    >
      <div className="mx-auto w-full max-w-[1440px] px-5 sm:px-8 lg:px-12">
        <Reveal className="flex flex-col justify-between gap-6 border-b border-white/[0.09] pb-10 lg:flex-row lg:items-end">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-brass">
              03 / Атмосфера и детали
            </p>
            <h2 className="mt-3 font-display text-4xl font-normal tracking-[-0.02em] text-ivory sm:text-5xl lg:text-6xl">
              Пространство <span className="italic text-brass">тишины</span> и
              ремесла
            </h2>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-ash">
            Никакой потоковой спешки и громкой рекламы. Тёплый направленный
            свет, натуральный камень, винил и уважение к вашему личному времени.
          </p>
        </Reveal>

        <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Крупный архитектурный кадр интерьера */}
          <Reveal className="lg:col-span-7">
            <div className="relative h-full border border-white/[0.09] bg-surface p-2.5">
              <ParallaxFrame
                offset={28}
                className="aspect-[4/3] h-full min-h-[340px] w-full bg-elevated lg:aspect-auto lg:min-h-[540px]"
              >
                <Image
                  src="/images/atmosphere-interior.jpg"
                  alt="Атмосфера и свет зала барбершопа NOIR CUT"
                  fill
                  sizes="(max-width: 1024px) 100vw, 58vw"
                  className="object-cover grayscale-[28%] contrast-[1.08] brightness-[0.84]"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#080808]/88 via-transparent to-transparent"
                />
              </ParallaxFrame>
              <div className="pointer-events-none absolute bottom-8 left-8 right-8 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
                <p className="font-display text-2xl italic text-ivory sm:text-3xl">
                  «Мужской клуб, куда приходят выдохнуть»
                </p>
                <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-brass">
                  MAIN HALL · 4 CHAIRS
                </span>
              </div>
            </div>
          </Reveal>

          {/* Правый стек: макро инструментов + 4 стандарта */}
          <div className="flex flex-col gap-6 lg:col-span-5">
            <Reveal delay={0.08}>
              <div className="relative border border-white/[0.09] bg-surface p-2.5">
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-elevated">
                  <Image
                    src="/images/atmosphere-tools.jpg"
                    alt="Профессиональные инструменты барбера"
                    fill
                    sizes="(max-width: 1024px) 100vw, 40vw"
                    className="object-cover grayscale-[20%] contrast-[1.08] brightness-[0.82]"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#080808]/80 via-transparent to-transparent"
                  />
                  <span className="absolute bottom-4 left-4 font-mono text-[10px] uppercase tracking-[0.22em] text-ivory/90">
                    Японская сталь и ручная заточка
                  </span>
                </div>
              </div>
            </Reveal>

            <Reveal delay={0.14} className="flex-1">
              <div className="grid h-full grid-cols-1 gap-px border border-white/[0.09] bg-white/[0.08] sm:grid-cols-2">
                {PILLARS.map((pillar) => {
                  const Icon = pillar.icon;
                  return (
                    <div
                      key={pillar.title}
                      className="flex flex-col justify-between bg-surface p-6 transition-colors duration-300 hover:bg-elevated"
                    >
                      <Icon className="h-5 w-5 text-brass" strokeWidth={1.5} />
                      <div className="mt-6">
                        <h3 className="text-sm font-semibold text-ivory">
                          {pillar.title}
                        </h3>
                        <p className="mt-2 text-xs leading-relaxed text-ash">
                          {pillar.text}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
}
