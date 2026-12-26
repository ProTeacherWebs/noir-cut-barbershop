import type { Metadata } from "next";
import { BarbersDirectory } from "@/components/site/BarbersDirectory";
import { siteConfig } from "@/config/site";
import { getPublicBarbers } from "@/lib/public-data";

export const revalidate = 60;

export const metadata: Metadata = {
  title: `Мастера — ${siteConfig.name}`,
  description:
    "Команда из 8 барберов NOIR CUT в Ташкенте: портфолио, рейтинг, стаж, специализации и ближайшие свободные окна.",
};

export default async function BarbersPage() {
  const barbers = await getPublicBarbers();

  return (
    <div className="bg-canvas pb-24 pt-32 sm:pb-32 sm:pt-40">
      <div className="mx-auto w-full max-w-[1440px] px-5 sm:px-8 lg:px-12">
        <div className="flex flex-col justify-between gap-8 pb-12 lg:flex-row lg:items-end">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-brass">
              02 / Команда · {String(barbers.length).padStart(2, "0")} мастеров
            </p>
            <h1 className="mt-4 font-display text-5xl font-normal leading-[0.94] tracking-[-0.025em] text-ivory sm:text-6xl lg:text-7xl">
              Наши <span className="italic text-brass">мастера</span>
            </h1>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-ash sm:text-base">
            Каждый барбер — отдельный почерк, школа и специализация. Откройте
            профиль, чтобы посмотреть портфолио, подход к работе и свободные
            слоты.
          </p>
        </div>

        <BarbersDirectory barbers={barbers} />
      </div>
    </div>
  );
}
