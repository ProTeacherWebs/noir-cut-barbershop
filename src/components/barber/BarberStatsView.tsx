"use client";

import {
  Activity,
  CalendarDays,
  Loader2,
  Repeat,
  Star,
  Wallet,
} from "lucide-react";
import { useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatPriceUzs } from "@/config/site";
import type { AdminAnalyticsResult } from "@/lib/analytics";
import { cn } from "@/lib/cn";
import { addDaysToDateIso, getSalonDateString } from "@/lib/time";

type PeriodPreset = "week" | "month" | "custom";

interface ReviewItem {
  id: string;
  rating: number;
  comment: string;
  adminReply: string | null;
  isPublished: boolean;
  createdAt: string;
  clientName: string;
  serviceName: string;
  bookingCode: string;
}

const DATE_FMT = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Asia/Tashkent",
});

export function BarberStatsView() {
  const today = getSalonDateString();
  const [preset, setPreset] = useState<PeriodPreset>("month");
  const [fromDate, setFromDate] = useState(addDaysToDateIso(today, -29));
  const [toDate, setToDate] = useState(today);
  const [analytics, setAnalytics] = useState<AdminAnalyticsResult | null>(null);
  const [rating, setRating] = useState({ avg: 5, count: 0 });
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function run() {
      try {
        const params = new URLSearchParams({ from: fromDate, to: toDate });
        const res = await fetch(`/api/barber/stats?${params.toString()}`);
        const data = (await res.json()) as {
          analytics?: AdminAnalyticsResult;
          rating?: { avg: number; count: number };
          reviews?: ReviewItem[];
          error?: string;
        };
        if (!active) return;
        if (!res.ok || !data.analytics) {
          setError(data.error ?? "Не удалось загрузить статистику");
          return;
        }
        setAnalytics(data.analytics);
        if (data.rating) setRating(data.rating);
        setReviews(data.reviews ?? []);
        setError(null);
      } catch {
        if (active) setError("Ошибка соединения");
      } finally {
        if (active) setLoading(false);
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, [fromDate, toDate]);

  function handlePreset(next: PeriodPreset) {
    setPreset(next);
    if (next === "week") {
      setLoading(true);
      setFromDate(addDaysToDateIso(today, -6));
      setToDate(today);
    } else if (next === "month") {
      setLoading(true);
      setFromDate(addDaysToDateIso(today, -29));
      setToDate(today);
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 border-b border-white/[0.08] pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-brass">
            Личные показатели
          </p>
          <h1 className="mt-1.5 font-display text-4xl font-normal text-ivory">
            Статистика и отзывы
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: "week", label: "Неделя" },
              { id: "month", label: "Месяц" },
              { id: "custom", label: "Произвольный" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handlePreset(item.id)}
              className={cn(
                "rounded-full px-4 py-1.5 text-xs transition",
                preset === item.id
                  ? "bg-brass font-medium text-[#080808]"
                  : "border border-white/[0.1] text-stone hover:border-brass/50 hover:text-ivory",
              )}
            >
              {item.label}
            </button>
          ))}
          <input
            type="date"
            value={fromDate}
            onChange={(e) => {
              setPreset("custom");
              setLoading(true);
              setFromDate(e.target.value);
            }}
            className="rounded-lg border border-white/[0.1] bg-surface px-2.5 py-1.5 font-mono text-xs text-ivory focus:border-brass focus:outline-none"
          />
          <span className="text-ash">—</span>
          <input
            type="date"
            value={toDate}
            onChange={(e) => {
              setPreset("custom");
              setLoading(true);
              setToDate(e.target.value);
            }}
            className="rounded-lg border border-white/[0.1] bg-surface px-2.5 py-1.5 font-mono text-xs text-ivory focus:border-brass focus:outline-none"
          />
        </div>
      </div>

      {error ? (
        <div className="rounded-xl border border-[#b4534e]/40 bg-[#b4534e]/10 p-4 text-sm text-[#e69e9a]">
          {error}
        </div>
      ) : null}

      {loading && !analytics ? (
        <div className="flex min-h-[280px] items-center justify-center rounded-2xl border border-white/[0.08] bg-surface">
          <Loader2 className="h-5 w-5 animate-spin text-brass" />
        </div>
      ) : analytics ? (
        <>
          {/* KPI Row */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <div className="rounded-2xl border border-white/[0.08] bg-surface p-5">
              <div className="flex items-center justify-between text-ash">
                <span className="font-mono text-[10px] uppercase tracking-[0.16em]">
                  Мои записи
                </span>
                <CalendarDays className="h-4 w-4 text-brass" />
              </div>
              <p className="mt-3 font-mono text-3xl text-ivory font-tabular">
                {analytics.bookingsSummary.total}
              </p>
              <p className="mt-2 font-mono text-[11px] text-ash">
                Зав: {analytics.bookingsSummary.completed} · Подтв:{" "}
                {analytics.bookingsSummary.confirmed}
              </p>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-surface p-5">
              <div className="flex items-center justify-between text-ash">
                <span className="font-mono text-[10px] uppercase tracking-[0.16em]">
                  Выручка (факт)
                </span>
                <Wallet className="h-4 w-4 text-[#8ccba9]" />
              </div>
              <p className="mt-3 font-mono text-2xl text-ivory font-tabular">
                {formatPriceUzs(analytics.revenue.actualUzs)}
              </p>
              <p className="mt-2 font-mono text-[11px] text-brass font-tabular">
                Прогноз: {formatPriceUzs(analytics.revenue.projectedUzs)}
              </p>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-surface p-5">
              <div className="flex items-center justify-between text-ash">
                <span className="font-mono text-[10px] uppercase tracking-[0.16em]">
                  Загрузка
                </span>
                <Activity className="h-4 w-4 text-brass" />
              </div>
              <p className="mt-3 font-mono text-3xl text-ivory font-tabular">
                {analytics.overallUtilizationPct}%
              </p>
              <p className="mt-2 font-mono text-[11px] text-ash font-tabular">
                Ср. чек: {formatPriceUzs(analytics.revenue.averageCheckUzs)}
              </p>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-surface p-5">
              <div className="flex items-center justify-between text-ash">
                <span className="font-mono text-[10px] uppercase tracking-[0.16em]">
                  Возвращаемость
                </span>
                <Repeat className="h-4 w-4 text-[#8ccba9]" />
              </div>
              <p className="mt-3 font-mono text-3xl text-ivory font-tabular">
                {analytics.retention.ratePct}%
              </p>
              <p className="mt-2 font-mono text-[11px] text-ash font-tabular">
                {analytics.retention.returningClients} из{" "}
                {analytics.retention.totalClients} клиентов
              </p>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-surface p-5">
              <div className="flex items-center justify-between text-ash">
                <span className="font-mono text-[10px] uppercase tracking-[0.16em]">
                  Средний рейтинг
                </span>
                <Star className="h-4 w-4 fill-brass text-brass" />
              </div>
              <p className="mt-3 font-mono text-3xl text-brass font-tabular">
                {rating.avg.toFixed(2)}
              </p>
              <p className="mt-2 font-mono text-[11px] text-ash">
                Отзывов: {rating.count}
              </p>
            </div>
          </div>

          {/* Chart & Popular services */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <div className="rounded-2xl border border-white/[0.08] bg-surface p-5 sm:p-6 xl:col-span-2">
              <h2 className="mb-4 font-display text-2xl font-normal text-ivory">
                Динамика выручки по дням
              </h2>
              <div className="h-[260px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <AreaChart
                    data={analytics.revenue.byDay}
                    margin={{ top: 10, right: 12, left: 4, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="bActual" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#4e8a6e" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#4e8a6e" stopOpacity={0.02} />
                      </linearGradient>
                      <linearGradient id="bProj" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#c9a46c" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#c9a46c" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fill: "#9a958c", fontSize: 11 }}
                      axisLine={{ stroke: "rgba(255,255,255,0.08)" }}
                      tickLine={false}
                      interval="preserveStartEnd"
                    />
                    <YAxis
                      tick={{ fill: "#9a958c", fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v: number) => `${Math.round(v / 1000)}k`}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#151517",
                        border: "1px solid rgba(255,255,255,0.14)",
                        borderRadius: "12px",
                        color: "#f4f1ea",
                        fontSize: "12px",
                      }}
                      formatter={(value, name) => [
                        formatPriceUzs(Number(value ?? 0)),
                        name === "actualUzs" ? "Факт" : "Прогноз",
                      ]}
                    />
                    <Area
                      type="monotone"
                      dataKey="actualUzs"
                      stroke="#4e8a6e"
                      strokeWidth={2}
                      fill="url(#bActual)"
                    />
                    <Area
                      type="monotone"
                      dataKey="projectedUzs"
                      stroke="#c9a46c"
                      strokeWidth={2}
                      strokeDasharray="4 4"
                      fill="url(#bProj)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-surface p-5 sm:p-6">
              <h2 className="mb-4 font-display text-2xl font-normal text-ivory">
                Мои популярные услуги
              </h2>
              {analytics.popularServices.length === 0 ? (
                <p className="py-10 text-center text-sm text-ash">
                  Нет данных за выбранный период
                </p>
              ) : (
                <div className="divide-y divide-white/[0.06]">
                  {analytics.popularServices.map((srv, idx) => (
                    <div
                      key={srv.serviceId}
                      className="flex items-center justify-between gap-2 py-2.5 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="font-mono text-brass">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <span className="truncate text-ivory">{srv.serviceName}</span>
                      </div>
                      <span className="shrink-0 font-mono text-ash font-tabular">
                        {srv.count} шт
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Reviews */}
          <section className="rounded-2xl border border-white/[0.08] bg-surface p-5 sm:p-6">
            <div className="mb-5 flex items-center justify-between border-b border-white/[0.06] pb-3">
              <h2 className="font-display text-2xl font-normal text-ivory">
                Отзывы клиентов ({reviews.length})
              </h2>
            </div>

            {reviews.length === 0 ? (
              <p className="py-10 text-center text-sm text-ash">
                Пока нет отзывов
              </p>
            ) : (
              <div className="space-y-3">
                {reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="rounded-xl border border-white/[0.07] bg-elevated/60 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="inline-flex items-center gap-0.5 text-brass">
                          {Array.from({ length: 5 }, (_, i) => (
                            <Star
                              key={i}
                              className={cn(
                                "h-3.5 w-3.5",
                                i < rev.rating
                                  ? "fill-brass text-brass"
                                  : "text-white/15",
                              )}
                            />
                          ))}
                        </span>
                        <span className="text-sm font-medium text-ivory">
                          {rev.clientName}
                        </span>
                        {!rev.isPublished ? (
                          <span className="rounded-full border border-white/15 px-2 py-0.5 font-mono text-[10px] text-ash">
                            Скрыт
                          </span>
                        ) : null}
                      </div>
                      <span className="font-mono text-[11px] text-ash">
                        {rev.serviceName} · {DATE_FMT.format(new Date(rev.createdAt))}
                      </span>
                    </div>
                    <p className="mt-2.5 text-sm leading-relaxed text-stone">
                      «{rev.comment}»
                    </p>
                    {rev.adminReply ? (
                      <p className="mt-2.5 rounded-lg border border-brass/20 bg-brass/[0.05] px-3 py-2 text-xs text-stone">
                        <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-brass">
                          Ответ клуба:{" "}
                        </span>
                        {rev.adminReply}
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}
