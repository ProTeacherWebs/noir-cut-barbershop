import {
  ArrowLeft,
  ArrowUpRight,
  CalendarClock,
  Clock,
  Quote,
  Star,
} from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BarberPortfolioSlider } from "@/components/site/BarberPortfolioSlider";
import { formatPriceUzs, siteConfig } from "@/config/site";
import { getPublicBarberBySlug, getPublicBarbers } from "@/lib/public-data";

export const revalidate = 60;

export async function generateStaticParams() {
  const barbers = await getPublicBarbers();
  return barbers.map((barber) => ({ slug: barber.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { barber } = await getPublicBarberBySlug(slug);
  if (!barber) {
    return { title: `Мастер не найден — ${siteConfig.name}` };
  }
  return {
    title: `${barber.name} — ${barber.grade} | ${siteConfig.name}`,
    description: barber.bio,
  };
}

export default async function BarberProfilePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const {
    barber,
    reviews,
    services: barberServices,
    upcomingSlotGroups: slotGroups,
  } = await getPublicBarberBySlug(slug);

  if (!barber) {
    notFound();
  }

  return (
    <div className="bg-canvas pb-24 pt-28 sm:pb-32 sm:pt-36">
      <div className="mx-auto w-full max-w-[1440px] px-5 sm:px-8 lg:px-12">
        {/* Хлебные крошки */}
        <div className="mb-10 flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.2em] text-ash">
          <Link
            href="/barbers"
            className="inline-flex items-center gap-2 transition hover:text-brass"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Все мастера</span>
          </Link>
          <span className="text-white/20">/</span>
          <span className="text-ivory">{barber.name}</span>
        </div>

        {/* Hero мастера */}
        <section className="grid grid-cols-1 gap-10 border-b border-white/[0.09] pb-16 lg:grid-cols-12 lg:items-center lg:gap-16">
          <div className="lg:col-span-5">
            <div className="relative border border-white/[0.1] bg-surface p-2.5">
              <div className="relative aspect-[3/4] w-full overflow-hidden bg-elevated">
                <Image
                  src={barber.avatarUrl}
                  alt={`${barber.name} — ${barber.grade} в NOIR CUT`}
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 40vw"
                  className="object-cover contrast-[1.06]"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#080808]/65 via-transparent to-transparent"
                />
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="flex flex-wrap items-center gap-3">
              <span className="border border-brass/50 bg-brass/10 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.2em] text-brass">
                {barber.grade}
              </span>
              <span className="inline-flex items-center gap-1.5 border border-white/[0.12] px-3 py-1 font-mono text-[10px] text-ivory font-tabular">
                <Star className="h-3 w-3 fill-brass text-brass" />
                {barber.ratingAvg.toFixed(2)} ({barber.reviewsCount} отзывов)
              </span>
              <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-ash font-tabular">
                Стаж: {barber.experienceYears} лет
              </span>
            </div>

            <h1 className="mt-6 font-display text-5xl font-normal leading-[0.94] tracking-[-0.025em] text-ivory sm:text-6xl lg:text-7xl">
              {barber.name}
            </h1>

            <p className="mt-6 max-w-2xl text-base leading-relaxed text-stone sm:text-lg">
              {barber.bio}
            </p>

            {/* Подход к работе */}
            <div className="mt-8 border-l border-brass/60 pl-5">
              <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-brass">
                Подход к работе
              </p>
              <p className="mt-2 font-display text-2xl italic leading-snug text-ivory/95">
                «{barber.approach}»
              </p>
            </div>

            {/* Теги специализаций */}
            <div className="mt-8 flex flex-wrap gap-2">
              {barber.specializations.map((spec) => (
                <span
                  key={spec}
                  className="rounded-full border border-white/[0.12] bg-surface px-4 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-stone"
                >
                  {spec}
                </span>
              ))}
            </div>

            <div className="mt-10 flex flex-wrap items-center gap-4">
              <Link
                href={`/booking?barber=${barber.slug}&service=${barber.nextSlotServiceSlug}`}
                className="group inline-flex items-center gap-2 rounded-full bg-brass px-7 py-4 text-xs font-semibold uppercase tracking-[0.18em] text-[#080808] transition hover:bg-brass-hover"
              >
                <span>Записаться к мастеру</span>
                <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </Link>
              <span className="inline-flex items-center gap-2 font-mono text-xs text-stone font-tabular">
                <CalendarClock className="h-4 w-4 text-brass" />
                Ближайшее окно: {barber.nextSlotLabel}
              </span>
            </div>
          </div>
        </section>

        {/* Галерея / слайдер портфолио */}
        <section className="border-b border-white/[0.09] py-16">
          <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-brass">
                Портфолио
              </p>
              <h2 className="mt-2 font-display text-4xl font-normal text-ivory sm:text-5xl">
                Работы <span className="italic text-brass">мастера</span>
              </h2>
            </div>
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-ash">
              Нажмите на кадр для просмотра в Lightbox
            </p>
          </div>

          <BarberPortfolioSlider
            items={barber.portfolio}
            barberName={barber.name}
          />
        </section>

        {/* Ближайшие свободные слоты */}
        <section className="border-b border-white/[0.09] py-16">
          <div className="mb-8">
            <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-brass">
              Расписание
            </p>
            <h2 className="mt-2 font-display text-4xl font-normal text-ivory sm:text-5xl">
              Ближайшие свободные <span className="italic text-brass">слоты</span>
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {slotGroups.map(({ day, isWorkingDay, closedLabel, slots }) => (
              <div
                key={day.iso}
                className="border border-white/[0.09] bg-surface p-6"
              >
                <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
                  <p className="font-display text-2xl text-ivory">{day.label}</p>
                  <span className="font-mono text-[11px] text-ash font-tabular">
                    {day.dayNumber} {day.monthShort}
                  </span>
                </div>
                {!isWorkingDay ? (
                  <p className="mt-5 text-sm text-ash">
                    {closedLabel ?? "В этот день нет рабочих часов."}
                  </p>
                ) : slots.length === 0 ? (
                  <p className="mt-5 text-sm text-ash">
                    Все окна на этот день заняты. Посмотрите другие даты на
                    странице записи.
                  </p>
                ) : (
                  <div className="mt-5 flex flex-wrap gap-2.5">
                    {slots.map((time) => (
                      <Link
                        key={`${day.iso}-${time}`}
                        href={`/booking?barber=${barber.slug}&date=${day.iso}&time=${encodeURIComponent(time)}`}
                        className="rounded-full border border-white/[0.14] bg-elevated px-4 py-2 font-mono text-xs text-ivory transition font-tabular hover:border-brass hover:bg-brass hover:text-[#080808]"
                      >
                        {time}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* Услуги и цены мастера */}
        <section className="border-b border-white/[0.09] py-16">
          <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-brass">
                Прайс
              </p>
              <h2 className="mt-2 font-display text-4xl font-normal text-ivory sm:text-5xl">
                Услуги <span className="italic text-brass">мастера</span>
              </h2>
            </div>
            <Link
              href="/services"
              className="font-mono text-xs uppercase tracking-[0.2em] text-stone transition hover:text-brass"
            >
              Весь прайс →
            </Link>
          </div>

          <ul className="divide-y divide-white/[0.08] border-y border-white/[0.08]">
            {barberServices.map((service, idx) => (
              <li
                key={service.id}
                className="flex flex-col justify-between gap-4 py-6 sm:flex-row sm:items-center"
              >
                <div className="flex items-center gap-5">
                  <span className="font-mono text-xs text-brass font-tabular">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <h3 className="font-display text-2xl text-ivory">
                      {service.name}
                    </h3>
                    <p className="mt-0.5 text-xs text-ash">{service.shortNote}</p>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-6 pl-9 sm:justify-end sm:pl-0">
                  <span className="inline-flex items-center gap-1 font-mono text-xs text-ash font-tabular">
                    <Clock className="h-3.5 w-3.5 text-brass" />
                    {service.durationMinutes} мин
                  </span>
                  <span className="font-mono text-sm text-ivory font-tabular">
                    {formatPriceUzs(service.priceUzs)}
                  </span>
                  <Link
                    href={`/booking?barber=${barber.slug}&service=${service.slug}`}
                    className="inline-flex items-center gap-1 rounded-full border border-brass/60 px-4 py-2 font-mono text-[10px] uppercase tracking-[0.16em] text-ivory transition hover:bg-brass hover:text-[#080808]"
                  >
                    <span>Выбрать</span>
                    <ArrowUpRight className="h-3 w-3" />
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* Отзывы клиентов именно об этом мастере */}
        <section className="pt-16">
          <div className="mb-8">
            <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-brass">
              Отзывы
            </p>
            <h2 className="mt-2 font-display text-4xl font-normal text-ivory sm:text-5xl">
              Впечатления <span className="italic text-brass">клиентов</span>
            </h2>
          </div>

          {reviews.length === 0 ? (
            <p className="text-sm text-ash">
              Пока нет опубликованных отзывов об этом мастере.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {reviews.map((review) => (
                <article
                  key={review.id}
                  className="flex flex-col border border-white/[0.09] bg-surface p-7"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1 text-brass">
                      {Array.from({ length: review.rating }).map((_, idx) => (
                        <Star key={idx} className="h-3.5 w-3.5 fill-brass" />
                      ))}
                    </div>
                    <Quote className="h-4 w-4 text-brass/40" />
                  </div>
                  <p className="mt-5 font-display text-2xl italic leading-snug text-ivory">
                    «{review.comment}»
                  </p>
                  <div className="mt-6 border-t border-white/[0.08] pt-4">
                    <p className="text-sm font-medium text-ivory">
                      {review.clientName}
                    </p>
                    <p className="mt-0.5 text-xs text-ash">
                      {review.serviceName} · {review.dateLabel}
                    </p>
                  </div>
                  {review.adminReply ? (
                    <div className="mt-4 border-l border-brass/50 bg-elevated/70 p-3 text-xs text-stone">
                      <span className="block font-mono text-[10px] uppercase tracking-[0.16em] text-brass">
                        Ответ администратора
                      </span>
                      <p className="mt-1">{review.adminReply}</p>
                    </div>
                  ) : null}
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
