"use client";

import { Fragment } from "react";

interface MarqueeItem {
  text: string;
  italic?: boolean;
}

const DEFAULT_ITEMS: MarqueeItem[] = [
  { text: "АРХИТЕКТУРНЫЕ СТРИЖКИ" },
  { text: "Precision Craft", italic: true },
  { text: "КОРОЛЕВСКОЕ БРИТЬЁ" },
  { text: "Hot Towel Ritual", italic: true },
  { text: "МОДЕЛИРОВАНИЕ БОРОДЫ" },
  { text: "Tashkent Club", italic: true },
  { text: "ЯПОНСКАЯ СТАЛЬ" },
  { text: "No Rush · Pure Form", italic: true },
];

export function Marquee({ items = DEFAULT_ITEMS }: { items?: MarqueeItem[] }) {
  const renderSequence = (keyPrefix: string) => (
    <div className="flex shrink-0 items-center gap-10 pr-10">
      {items.map((item, idx) => (
        <Fragment key={`${keyPrefix}-${idx}`}>
          <span
            className={
              item.italic
                ? "font-display text-2xl italic tracking-wide text-brass sm:text-3xl"
                : "font-sans text-[11px] font-medium uppercase tracking-[0.26em] text-ivory/80 sm:text-xs"
            }
          >
            {item.text}
          </span>
          <span
            className="h-1 w-1 rounded-full bg-brass/70"
            aria-hidden="true"
          />
        </Fragment>
      ))}
    </div>
  );

  return (
    <div
      className="marquee-wrapper relative overflow-hidden border-y border-white/[0.08] bg-surface/60 py-5"
      aria-label="Принципы и направления NOIR CUT"
    >
      <div className="marquee-track">
        {renderSequence("a")}
        {renderSequence("b")}
      </div>
    </div>
  );
}
