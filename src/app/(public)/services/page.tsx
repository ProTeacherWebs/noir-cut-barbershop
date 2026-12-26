import { ArrowUpRight, Send } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ServicesCatalog } from "@/components/site/ServicesCatalog";
import { siteConfig } from "@/config/site";
import { getPublicServicesData } from "@/lib/public-data";

export const revalidate = 60;

export const metadata: Metadata = {
  title: `Услуги и цены — ${siteConfig.name}`,
  description:
    "Полный каталог мужских стрижек, королевского бритья, моделирования бороды, комплексов и ухода в NOIR CUT.",
};

export default async function ServicesPage() {
  const { categories, services } = await getPublicServicesData();

  return (
    <div className="bg-canvas pb-24 pt-32 sm:pb-32 sm:pt-40">
      <div className="mx-auto w-full max-w-[1440px] px-5 sm:px-8 lg:px-12">
        <div className="flex flex-col justify-between gap-8 pb-12 lg:flex-row lg:items-end">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-brass">
              01 / Каталог услуг · {services.length} позиций
            </p>
            <h1 className="mt-4 font-display text-5xl font-normal leading-[0.94] tracking-[-0.025em] text-ivory sm:text-6xl lg:text-7xl">
              Услуги и <span className="italic text-brass">прайс</span>
            </h1>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-ash sm:text-base">
            В стоимость каждой стрижки входит консультация, мытьё головы,
            финишная укладка, эспрессо или холодный тоник. Выберите услугу для
            быстрой онлайн-записи.
          </p>
        </div>

        <ServicesCatalog categories={categories} services={services} />

        {/* Нижний блок быстрой записи */}
        <div className="mt-16 flex flex-col items-start justify-between gap-8 border border-white/[0.09] bg-surface p-8 sm:p-12 lg:flex-row lg:items-center">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-brass">
              Не уверены, что выбрать?
            </p>
            <h2 className="mt-3 font-display text-3xl font-normal text-ivory sm:text-4xl">
              Поможем подобрать ритуал в Telegram
            </h2>
            <p className="mt-2 max-w-xl text-sm text-ash">
              Напишите нашему ИИ-помощнику в боте — он подскажет подходящую
              услугу, найдёт свободного мастера и сразу закрепит время.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/booking"
              className="inline-flex items-center gap-2 rounded-full bg-brass px-6 py-3.5 text-xs font-semibold uppercase tracking-[0.18em] text-[#080808] transition hover:bg-brass-hover"
            >
              <span>Онлайн-запись</span>
              <ArrowUpRight className="h-4 w-4" />
            </Link>
            <a
              href={siteConfig.telegramBotUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full border border-white/[0.16] px-6 py-3.5 text-xs font-medium uppercase tracking-[0.18em] text-ivory transition hover:border-brass hover:text-brass"
            >
              <Send className="h-3.5 w-3.5 text-brass" />
              <span>Telegram-бот</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
