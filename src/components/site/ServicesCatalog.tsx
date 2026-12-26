"use client";

import { motion } from "framer-motion";
import { ArrowUpRight, Clock } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { formatPriceUzs } from "@/config/site";
import type { ServiceCategoryItem, ServiceItem } from "@/data/mock-barbershop";
import { cn } from "@/lib/cn";

interface ServicesCatalogProps {
  categories: ServiceCategoryItem[];
  services: ServiceItem[];
}

export function ServicesCatalog({
  categories,
  services,
}: ServicesCatalogProps) {
  const [activeCategory, setActiveCategory] = useState<string>("all");

  const filteredServices =
    activeCategory === "all"
      ? services
      : services.filter((service) => service.categorySlug === activeCategory);

  const tabs = [
    { slug: "all", name: "Все услуги" },
    ...categories.map((cat) => ({ slug: cat.slug, name: cat.name })),
  ];

  const activeCategoryMeta = categories.find(
    (cat) => cat.slug === activeCategory,
  );

  return (
    <div>
      {/* Интерактивные фильтры категорий */}
      <div className="flex flex-wrap items-center gap-2 border-b border-white/[0.09] pb-8">
        {tabs.map((tab) => {
          const isActive = tab.slug === activeCategory;
          const count =
            tab.slug === "all"
              ? services.length
              : services.filter((s) => s.categorySlug === tab.slug).length;

          return (
            <button
              key={tab.slug}
              type="button"
              onClick={() => setActiveCategory(tab.slug)}
              className={cn(
                "relative inline-flex items-center gap-2 rounded-full border px-5 py-2.5 text-xs uppercase tracking-[0.18em] transition-colors duration-300",
                isActive
                  ? "border-brass bg-brass/10 text-ivory"
                  : "border-white/[0.12] text-stone hover:border-white/30 hover:text-ivory",
              )}
            >
              {isActive ? (
                <motion.span
                  layoutId="service-category-pill"
                  transition={{ type: "spring", stiffness: 360, damping: 32 }}
                  className="absolute inset-0 -z-10 rounded-full bg-brass/15"
                />
              ) : null}
              <span>{tab.name}</span>
              <span className="font-mono text-[10px] text-brass font-tabular">
                {String(count).padStart(2, "0")}
              </span>
            </button>
          );
        })}
      </div>

      {activeCategoryMeta ? (
        <p className="mt-6 max-w-2xl text-sm leading-relaxed text-ash">
          {activeCategoryMeta.description}
        </p>
      ) : null}

      {/* Список услуг в духе Oversight Supply */}
      <ul className="mt-8 divide-y divide-white/[0.08] border-y border-white/[0.08]">
        {filteredServices.map((service, index) => {
          const category = categories.find((c) => c.id === service.categoryId);
          return (
            <motion.li
              key={service.id}
              layout
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.32, delay: Math.min(index * 0.03, 0.2) }}
              className="group grid grid-cols-1 items-center gap-6 py-8 transition-colors duration-300 hover:bg-surface/60 sm:px-4 lg:grid-cols-12"
            >
              <div className="flex items-start gap-6 lg:col-span-7">
                <span className="mt-1 font-mono text-xs text-brass font-tabular">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-3">
                    <h2 className="font-display text-3xl font-normal text-ivory transition-colors group-hover:text-brass">
                      {service.name}
                    </h2>
                    {service.isFeatured ? (
                      <span className="border border-brass/40 bg-brass/10 px-2.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.2em] text-brass">
                        Хит
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-2 max-w-xl text-sm leading-relaxed text-ash">
                    {service.description}
                  </p>
                  {category ? (
                    <p className="mt-2.5 font-mono text-[10px] uppercase tracking-[0.18em] text-stone/70">
                      {category.name} · {service.shortNote}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pl-10 sm:pl-12 lg:col-span-5 lg:justify-end lg:gap-8 lg:pl-0">
                <div className="text-left lg:text-right">
                  <p className="inline-flex items-center gap-1.5 font-mono text-xs text-ash font-tabular">
                    <Clock className="h-3.5 w-3.5 text-brass" />
                    {service.durationMinutes} мин
                  </p>
                  <p className="mt-1 font-mono text-lg text-ivory font-tabular">
                    {formatPriceUzs(service.priceUzs)}
                  </p>
                </div>

                <Link
                  href={`/booking?service=${service.slug}`}
                  className="group/btn inline-flex items-center gap-2 rounded-full border border-brass/60 bg-transparent px-5 py-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-ivory transition hover:bg-brass hover:text-[#080808]"
                >
                  <span>Записаться</span>
                  <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover/btn:-translate-y-0.5 group-hover/btn:translate-x-0.5" />
                </Link>
              </div>
            </motion.li>
          );
        })}
      </ul>
    </div>
  );
}
