import type { Metadata } from "next";
import { Suspense } from "react";
import { BookingWizard } from "@/components/booking/BookingWizard";
import { siteConfig } from "@/config/site";
import { getPublicBookingData } from "@/lib/public-data";

export const revalidate = 60;

export const metadata: Metadata = {
  title: `Онлайн-запись — ${siteConfig.name}`,
  description:
    "Запишитесь онлайн к барберам NOIR CUT в Ташкенте: выбор услуги, мастера, удобного времени и напоминания в Telegram.",
};

function BookingSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
      <div className="h-[460px] animate-pulse border border-white/[0.08] bg-surface lg:col-span-8" />
      <div className="h-[320px] animate-pulse border border-white/[0.08] bg-surface lg:col-span-4" />
    </div>
  );
}

export default async function BookingPage() {
  const { categories, services, barbers } = await getPublicBookingData();

  return (
    <div className="bg-canvas pb-24 pt-32 sm:pb-32 sm:pt-40">
      <div className="mx-auto w-full max-w-[1440px] px-5 sm:px-8 lg:px-12">
        <div className="mb-12">
          <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-brass">
            03 / Онлайн-бронирование
          </p>
          <h1 className="mt-4 font-display text-5xl font-normal leading-[0.94] tracking-[-0.025em] text-ivory sm:text-6xl">
            Запись на <span className="italic text-brass">визит</span>
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-ash sm:text-base">
            Пять шагов до идеальной формы. После подтверждения можно привязать
            запись к Telegram-боту для напоминаний и оплаты через Paycom.
          </p>
        </div>

        <Suspense fallback={<BookingSkeleton />}>
          <BookingWizard
            categories={categories}
            services={services}
            barbers={barbers}
          />
        </Suspense>
      </div>
    </div>
  );
}
