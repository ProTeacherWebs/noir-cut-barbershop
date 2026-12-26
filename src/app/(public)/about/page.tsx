import { ArrowUpRight, Coffee, Flame, Scissors, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ParallaxFrame } from "@/components/motion/ParallaxFrame";
import { Reveal } from "@/components/motion/Reveal";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: `О нас — ${siteConfig.name}`,
  description:
    "Философия, атмосфера, стандарты стерильности и история мужского клуба NOIR CUT в Ташкенте.",
};

const VALUES = [
  {
    icon: Scissors,
    number: "01",
    title: "Геометрия вместо шаблона",
    text: "Каждый визит начинается с анализа структуры волос, посадки черепа и вашего ежедневного ритма. Мы строим форму, которая красиво отрастает.",
  },
  {
    icon: Flame,
    number: "02",
    title: "Время без спешки",
    text: "На одну стрижку мы закладываем полный час. Это позволяет не торопиться с деталями окантовки, температурой полотенца и финальной укладкой.",
  },
  {
    icon: ShieldCheck,
    number: "03",
    title: "Безупречная гигиена",
    text: "Хирургическая стерилизация в сухожаровом шкафу, крафт-пакеты и свежие одноразовые лезвия для каждого гостя без исключений.",
  },
  {
    icon: Coffee,
    number: "04",
    title: "Культура гостеприимства",
    text: "Тихий винил, тёплый направленный свет, спешелти-эспрессо или холодный тоник — чтобы визит воспринимался как полноценная перезагрузка.",
  },
];

export default function AboutPage() {
  return (
    <div className="bg-canvas pb-24 pt-32 sm:pb-32 sm:pt-40">
      <div className="mx-auto w-full max-w-[1440px] px-5 sm:px-8 lg:px-12">
        <Reveal>
          <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-brass">
            04 / Философия клуба
          </p>
          <h1 className="mt-4 max-w-4xl font-display text-5xl font-normal leading-[0.94] tracking-[-0.025em] text-ivory sm:text-6xl lg:text-7xl">
            Ремесло тишины,{" "}
            <span className="italic text-brass">точности</span> и вкуса
          </h1>
          <p className="mt-6 max-w-2xl text-base font-light leading-relaxed text-stone sm:text-lg">
            Мы открыли {siteConfig.name} в Ташкенте в 2021 году как антитезу
            шумным потоковым парикмахерским. Нам хотелось создать место с
            архитектурой, спокойным светом и мастерами, к которым возвращаются
            годами.
          </p>
        </Reveal>

        {/* Визуальная пара */}
        <div className="mt-14 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Reveal className="lg:col-span-7">
            <div className="border border-white/[0.09] bg-surface p-2.5">
              <ParallaxFrame
                offset={24}
                className="aspect-[4/3] w-full bg-elevated"
              >
                <Image
                  src="/images/atmosphere-interior.jpg"
                  alt="Интерьер мужского клуба NOIR CUT"
                  fill
                  sizes="(max-width: 1024px) 100vw, 58vw"
                  className="object-cover grayscale-[22%] contrast-[1.06]"
                />
              </ParallaxFrame>
            </div>
          </Reveal>
          <Reveal delay={0.1} className="lg:col-span-5">
            <div className="flex h-full flex-col justify-between gap-6">
              <div className="border border-white/[0.09] bg-surface p-2.5">
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-elevated">
                  <Image
                    src="/images/atmosphere-tools.jpg"
                    alt="Японские ножницы и инструменты NOIR CUT"
                    fill
                    sizes="(max-width: 1024px) 100vw, 40vw"
                    className="object-cover grayscale-[18%] contrast-[1.08]"
                  />
                </div>
              </div>
              <div className="grid flex-1 grid-cols-2 gap-px border border-white/[0.09] bg-white/[0.08]">
                <div className="flex flex-col justify-center bg-surface p-6">
                  <p className="font-mono text-3xl text-brass font-tabular">
                    {siteConfig.stats.rating}
                  </p>
                  <p className="mt-1 text-[11px] uppercase tracking-[0.16em] text-ash">
                    Средняя оценка
                  </p>
                </div>
                <div className="flex flex-col justify-center bg-surface p-6">
                  <p className="font-mono text-3xl text-ivory font-tabular">
                    0{siteConfig.stats.mastersCount}
                  </p>
                  <p className="mt-1 text-[11px] uppercase tracking-[0.16em] text-ash">
                    Мастеров в команде
                  </p>
                </div>
                <div className="flex flex-col justify-center bg-surface p-6">
                  <p className="font-mono text-3xl text-ivory font-tabular">
                    2021
                  </p>
                  <p className="mt-1 text-[11px] uppercase tracking-[0.16em] text-ash">
                    Год основания
                  </p>
                </div>
                <div className="flex flex-col justify-center bg-surface p-6">
                  <p className="font-mono text-3xl text-ivory font-tabular">
                    12.4k+
                  </p>
                  <p className="mt-1 text-[11px] uppercase tracking-[0.16em] text-ash">
                    Проведённых визитов
                  </p>
                </div>
              </div>
            </div>
          </Reveal>
        </div>

        {/* 4 принципа */}
        <section className="mt-20 border-t border-white/[0.09] pt-16">
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {VALUES.map((item, idx) => {
              const Icon = item.icon;
              return (
                <Reveal
                  key={item.number}
                  delay={idx * 0.06}
                  className="flex flex-col justify-between border border-white/[0.09] bg-surface p-7"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs text-brass">
                      {item.number}
                    </span>
                    <Icon className="h-5 w-5 text-brass" strokeWidth={1.5} />
                  </div>
                  <div className="mt-8">
                    <h2 className="font-display text-2xl text-ivory">
                      {item.title}
                    </h2>
                    <p className="mt-3 text-sm leading-relaxed text-ash">
                      {item.text}
                    </p>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </section>

        {/* CTA */}
        <div className="mt-20 flex flex-col items-start justify-between gap-6 border border-white/[0.1] bg-surface p-8 sm:p-12 lg:flex-row lg:items-center">
          <div>
            <h2 className="font-display text-3xl text-ivory sm:text-4xl">
              Познакомьтесь с <span className="italic text-brass">командой</span>
            </h2>
            <p className="mt-2 text-sm text-ash">
              Посмотрите портфолио, выберите своего мастера и забронируйте
              первый визит.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/barbers"
              className="rounded-full border border-white/[0.16] px-6 py-3.5 text-xs font-medium uppercase tracking-[0.18em] text-ivory transition hover:border-brass hover:text-brass"
            >
              Наши мастера
            </Link>
            <Link
              href="/booking"
              className="inline-flex items-center gap-2 rounded-full bg-brass px-6 py-3.5 text-xs font-semibold uppercase tracking-[0.18em] text-[#080808] transition hover:bg-brass-hover"
            >
              <span>Записаться</span>
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
