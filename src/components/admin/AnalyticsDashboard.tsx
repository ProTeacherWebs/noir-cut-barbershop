"use client";

import {
  Activity,
  AlertTriangle,
  CalendarDays,
  Loader2,
  Repeat,
  RefreshCw,
  TrendingUp,
  UserX,
  Wallet,
} from "lucide-react";
import { useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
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

type PeriodPreset = "day" | "week" | "month" | "custom";

interface BarberOption {
  id: string;
  name: string;
  grade: string;
  isActive: boolean;
}

function getPresetRange(preset: Exclude<PeriodPreset, "custom">): {
  from: string;
  to: string;
} {
  const today = getSalonDateString();
  if (preset === "day") {
    return { from: today, to: today };
  }
  if (preset === "week") {
    return { from: addDaysToDateIso(today, -6), to: today };
  }
  return { from: addDaysToDateIso(today, -29), to: today };
}

function heatmapCellColor(intensity: number, count: number): string {
  if (count === 0) return "rgba(255, 255, 255, 0.03)";
  const alpha = 0.18 + Math.min(1, intensity) * 0.72;
  return `rgba(201, 164, 108, ${alpha.toFixed(2)})`;
}

export function AnalyticsDashboard() {
  const initialRange = getPresetRange("month");
  const [preset, setPreset] = useState<PeriodPreset>("month");
  const [fromDate, setFromDate] = useState(initialRange.from);
  const [toDate, setToDate] = useState(initialRange.to);
  const [barberId, setBarberId] = useState("all");
  const [analytics, setAnalytics] = useState<AdminAnalyticsResult | null>(null);
  const [barbers, setBarbers] = useState<BarberOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let active = true;
    async function run() {
      try {
        const params = new URLSearchParams({ from: fromDate, to: toDate });
        if (barberId !== "all") params.set("barberId", barberId);

        const res = await fetch(`/api/admin/analytics?${params.toString()}`);
        const data = (await res.json()) as {
          analytics?: AdminAnalyticsResult;
          barbers?: BarberOption[];
          error?: string;
        };

        if (!active) return;

        if (!res.ok || !data.analytics) {
          setError(data.error ?? "Не удалось загрузить аналитику");
          return;
        }

        setAnalytics(data.analytics);
        setBarbers(data.barbers ?? []);
        setError(null);
      } catch {
        if (active) setError("Ошибка соединения при загрузке аналитики");
      } finally {
        if (active) setLoading(false);
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, [fromDate, toDate, barberId, reloadTick]);

  function handlePresetChange(next: PeriodPreset) {
    setPreset(next);
    if (next !== "custom") {
      const range = getPresetRange(next);
      setLoading(true);
      setFromDate(range.from);
      setToDate(range.to);
    }
  }

  function handleRefresh() {
    setLoading(true);
    setReloadTick((t) => t + 1);
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-white/[0.08] pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-brass">
            Обзор салона
          </p>
          <h1 className="mt-1.5 font-display text-4xl font-normal text-ivory">
            Аналитика и показатели
          </h1>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          className="inline-flex w-fit items-center gap-2 rounded-full border border-white/[0.12] px-4 py-2 text-xs text-stone transition hover:border-brass hover:text-ivory"
        >
          <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
          <span>Обновить</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-4 rounded-2xl border border-white/[0.08] bg-surface p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: "day", label: "День" },
              { id: "week", label: "Неделя" },
              { id: "month", label: "Месяц" },
              { id: "custom", label: "Произвольный" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handlePresetChange(item.id)}
              className={cn(
                "rounded-full px-4 py-1.5 text-xs font-medium transition",
                preset === item.id
                  ? "bg-brass text-[#080808]"
                  : "border border-white/[0.1] text-stone hover:border-brass/50 hover:text-ivory",
              )}
            >
              {item.label}
            </button>
          ))}

          <div className="ml-0 flex flex-wrap items-center gap-2 sm:ml-2">
            <input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setPreset("custom");
                setLoading(true);
                setFromDate(e.target.value);
              }}
              aria-label="Дата начала периода"
              className="rounded-lg border border-white/[0.1] bg-elevated px-3 py-1.5 font-mono text-xs text-ivory focus:border-brass focus:outline-none"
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
              aria-label="Дата окончания периода"
              className="rounded-lg border border-white/[0.1] bg-elevated px-3 py-1.5 font-mono text-xs text-ivory focus:border-brass focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <CalendarDays className="h-4 w-4 shrink-0 text-brass" />
          <select
            value={barberId}
            onChange={(e) => {
              setLoading(true);
              setBarberId(e.target.value);
            }}
            aria-label="Фильтр по мастеру"
            className="w-full rounded-lg border border-white/[0.1] bg-elevated px-3 py-1.5 text-xs text-ivory focus:border-brass focus:outline-none sm:w-56"
          >
            <option value="all">Все мастера</option>
            {barbers.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} {!b.isActive ? "(архив)" : ""}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error ? (
        <div className="rounded-2xl border border-[#b4534e]/40 bg-[#b4534e]/10 p-5 text-sm text-[#e6a4a0]">
          {error}
        </div>
      ) : null}

      {loading && !analytics ? (
        <div className="flex min-h-[320px] items-center justify-center rounded-2xl border border-white/[0.08] bg-surface">
          <div className="flex items-center gap-3 text-sm text-ash">
            <Loader2 className="h-5 w-5 animate-spin text-brass" />
            <span>Считаем показатели за период…</span>
          </div>
        </div>
      ) : analytics ? (
        <>
          {/* KPI Row */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <div className="rounded-2xl border border-white/[0.08] bg-surface p-5">
              <div className="flex items-center justify-between text-ash">
                <span className="font-mono text-[10px] uppercase tracking-[0.18em]">
                  Всего записей
                </span>
                <CalendarDays className="h-4 w-4 text-brass" />
              </div>
              <p className="mt-3 font-mono text-3xl font-medium text-ivory font-tabular">
                {analytics.bookingsSummary.total}
              </p>
              <p className="mt-2 font-mono text-[11px] text-ash font-tabular">
                Зав: {analytics.bookingsSummary.completed} · Подтв:{" "}
                {analytics.bookingsSummary.confirmed} · Ожид:{" "}
                {analytics.bookingsSummary.pending}
              </p>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-surface p-5">
              <div className="flex items-center justify-between text-ash">
                <span className="font-mono text-[10px] uppercase tracking-[0.18em]">
                  Фактическая выручка
                </span>
                <Wallet className="h-4 w-4 text-[#8ccba9]" />
              </div>
              <p className="mt-3 font-mono text-2xl font-medium text-ivory font-tabular">
                {formatPriceUzs(analytics.revenue.actualUzs)}
              </p>
              <p className="mt-2 font-mono text-[11px] text-brass font-tabular">
                Прогноз: {formatPriceUzs(analytics.revenue.projectedUzs)}
              </p>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-surface p-5">
              <div className="flex items-center justify-between text-ash">
                <span className="font-mono text-[10px] uppercase tracking-[0.18em]">
                  Загрузка мастеров
                </span>
                <Activity className="h-4 w-4 text-brass" />
              </div>
              <p className="mt-3 font-mono text-3xl font-medium text-ivory font-tabular">
                {analytics.overallUtilizationPct}%
              </p>
              <p className="mt-2 font-mono text-[11px] text-ash font-tabular">
                Ср. чек: {formatPriceUzs(analytics.revenue.averageCheckUzs)}
              </p>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-surface p-5">
              <div className="flex items-center justify-between text-ash">
                <span className="font-mono text-[10px] uppercase tracking-[0.18em]">
                  Возвращаемость
                </span>
                <Repeat className="h-4 w-4 text-[#8ccba9]" />
              </div>
              <p className="mt-3 font-mono text-3xl font-medium text-ivory font-tabular">
                {analytics.retention.ratePct}%
              </p>
              <p className="mt-2 font-mono text-[11px] text-ash font-tabular">
                {analytics.retention.returningClients} из{" "}
                {analytics.retention.totalClients} клиентов (≥2 визита)
              </p>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-surface p-5">
              <div className="flex items-center justify-between text-ash">
                <span className="font-mono text-[10px] uppercase tracking-[0.18em]">
                  Отмены / Неявки
                </span>
                <AlertTriangle className="h-4 w-4 text-[#e6ba83]" />
              </div>
              <div className="mt-3 flex items-baseline gap-3 font-mono font-tabular">
                <span className="text-2xl font-medium text-ivory">
                  {analytics.cancellations.ratePct}%
                </span>
                <span className="text-ash">/</span>
                <span className="text-2xl font-medium text-[#e69e9a]">
                  {analytics.noShows.ratePct}%
                </span>
              </div>
              <p className="mt-2 flex items-center gap-3 font-mono text-[11px] text-ash font-tabular">
                <span>Отм: {analytics.cancellations.count}</span>
                <span className="inline-flex items-center gap-1 text-[#e69e9a]">
                  <UserX className="h-3 w-3" />
                  {analytics.noShows.count}
                </span>
              </p>
            </div>
          </div>

          {/* Revenue Chart */}
          <div className="rounded-2xl border border-white/[0.08] bg-surface p-5 sm:p-6">
            <div className="mb-5 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
              <div>
                <h2 className="font-display text-2xl font-normal text-ivory">
                  Динамика выручки
                </h2>
                <p className="text-xs text-ash">
                  Фактическая (COMPLETED) и прогнозируемая (CONFIRMED) по дням
                </p>
              </div>
              <div className="flex items-center gap-4 font-mono text-[11px]">
                <span className="inline-flex items-center gap-1.5 text-[#8ccba9]">
                  <span className="h-2 w-2 rounded-full bg-[#4e8a6e]" />
                  Факт
                </span>
                <span className="inline-flex items-center gap-1.5 text-brass">
                  <span className="h-2 w-2 rounded-full bg-brass" />
                  Прогноз
                </span>
              </div>
            </div>

            <div className="h-[290px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <AreaChart
                  data={analytics.revenue.byDay}
                  margin={{ top: 10, right: 12, left: 4, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="actualFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4e8a6e" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#4e8a6e" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="projFill" x1="0" y1="0" x2="0" y2="1">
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
                      name === "actualUzs" ? "Фактическая" : "Прогнозируемая",
                    ]}
                  />
                  <Area
                    type="monotone"
                    dataKey="actualUzs"
                    stroke="#4e8a6e"
                    strokeWidth={2}
                    fill="url(#actualFill)"
                  />
                  <Area
                    type="monotone"
                    dataKey="projectedUzs"
                    stroke="#c9a46c"
                    strokeWidth={2}
                    strokeDasharray="4 4"
                    fill="url(#projFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Services & Utilization */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            {/* Popular Services */}
            <div className="rounded-2xl border border-white/[0.08] bg-surface p-5 sm:p-6">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <h2 className="font-display text-2xl font-normal text-ivory">
                    Популярные услуги
                  </h2>
                  <p className="text-xs text-ash">Топ по количеству записей и выручке</p>
                </div>
                <TrendingUp className="h-4 w-4 text-brass" />
              </div>

              {analytics.popularServices.length === 0 ? (
                <p className="py-10 text-center text-sm text-ash">
                  Нет записей за выбранный период
                </p>
              ) : (
                <>
                  <div className="h-[240px] w-full min-w-0">
                    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                      <BarChart
                        data={analytics.popularServices.slice(0, 6)}
                        layout="vertical"
                        margin={{ top: 0, right: 16, left: 0, bottom: 0 }}
                      >
                        <CartesianGrid
                          stroke="rgba(255,255,255,0.06)"
                          horizontal={false}
                        />
                        <XAxis
                          type="number"
                          tick={{ fill: "#9a958c", fontSize: 11 }}
                          axisLine={false}
                          tickLine={false}
                          allowDecimals={false}
                        />
                        <YAxis
                          type="category"
                          dataKey="serviceName"
                          width={135}
                          tick={{ fill: "#c9c3b8", fontSize: 11 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "#151517",
                            border: "1px solid rgba(255,255,255,0.14)",
                            borderRadius: "12px",
                            color: "#f4f1ea",
                            fontSize: "12px",
                          }}
                          formatter={(value) => [`${String(value ?? 0)} записей`, "Количество"]}
                        />
                        <Bar dataKey="count" fill="#c9a46c" radius={[0, 6, 6, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="mt-4 divide-y divide-white/[0.06] border-t border-white/[0.06]">
                    {analytics.popularServices.map((srv, idx) => (
                      <div
                        key={srv.serviceId}
                        className="flex items-center justify-between gap-3 py-2.5 text-xs"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="font-mono text-brass">
                            {String(idx + 1).padStart(2, "0")}
                          </span>
                          <span className="truncate text-ivory">{srv.serviceName}</span>
                        </div>
                        <div className="flex shrink-0 items-center gap-4 font-mono font-tabular">
                          <span className="text-ash">{srv.count} шт</span>
                          <span className="text-stone">
                            {formatPriceUzs(srv.revenueUzs)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* Barber Utilization */}
            <div className="rounded-2xl border border-white/[0.08] bg-surface p-5 sm:p-6">
              <div className="mb-5">
                <h2 className="font-display text-2xl font-normal text-ivory">
                  Загрузка мастеров
                </h2>
                <p className="text-xs text-ash">
                  % занятого времени от реально доступного (с учётом обеда и исключений)
                </p>
              </div>

              {analytics.barberUtilization.length === 0 ? (
                <p className="py-10 text-center text-sm text-ash">
                  Нет данных по мастерам
                </p>
              ) : (
                <div className="space-y-4">
                  {analytics.barberUtilization.map((b) => (
                    <div
                      key={b.barberId}
                      className="rounded-xl border border-white/[0.06] bg-elevated/60 p-4"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-ivory">
                            {b.barberName}
                          </p>
                          <p className="font-mono text-[11px] text-ash">{b.grade}</p>
                        </div>
                        <div className="text-right font-mono font-tabular">
                          <p className="text-lg font-medium text-brass">
                            {b.utilizationPct}%
                          </p>
                          <p className="text-[11px] text-ash">
                            {(b.occupiedMinutes / 60).toFixed(1)} ч /{" "}
                            {(b.availableMinutes / 60).toFixed(1)} ч
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/[0.06]">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#8f6e3f] to-brass transition-all duration-500"
                          style={{ width: `${Math.min(100, b.utilizationPct)}%` }}
                        />
                      </div>

                      <div className="mt-2.5 flex items-center justify-between font-mono text-[11px] text-ash font-tabular">
                        <span>Записей: {b.bookingsCount}</span>
                        <span>Факт: {formatPriceUzs(b.revenueUzs)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Heatmap */}
          <div className="rounded-2xl border border-white/[0.08] bg-surface p-5 sm:p-6">
            <div className="mb-5 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
              <div>
                <h2 className="font-display text-2xl font-normal text-ivory">
                  Тепловая карта загрузки
                </h2>
                <p className="text-xs text-ash">
                  Интенсивность записей по дням недели и часам работы (10:00–20:00)
                </p>
              </div>
              <div className="flex items-center gap-2 font-mono text-[11px] text-ash">
                <span>Меньше</span>
                {[0, 0.25, 0.5, 0.75, 1].map((level) => (
                  <span
                    key={level}
                    className="h-3.5 w-3.5 rounded-sm border border-white/[0.06]"
                    style={{
                      backgroundColor: heatmapCellColor(level, level === 0 ? 0 : 1),
                    }}
                  />
                ))}
                <span>Больше</span>
              </div>
            </div>

            <div className="overflow-x-auto pb-2">
              <div className="min-w-[680px]">
                <div className="grid grid-cols-[52px_repeat(11,minmax(0,1fr))] gap-1.5 pb-2">
                  <div />
                  {analytics.heatmap.hours.map((hour) => (
                    <div
                      key={hour}
                      className="text-center font-mono text-[11px] text-ash font-tabular"
                    >
                      {hour}:00
                    </div>
                  ))}
                </div>

                <div className="space-y-1.5">
                  {analytics.heatmap.days.map((day) => (
                    <div
                      key={day.dayOfWeek}
                      className="grid grid-cols-[52px_repeat(11,minmax(0,1fr))] items-center gap-1.5"
                    >
                      <span className="font-mono text-xs text-stone">
                        {day.label}
                      </span>
                      {analytics.heatmap.hours.map((hour) => {
                        const cell = analytics.heatmap.cells.find(
                          (c) => c.dayOfWeek === day.dayOfWeek && c.hour === hour,
                        );
                        const count = cell?.count ?? 0;
                        const intensity = cell?.intensity ?? 0;
                        return (
                          <div
                            key={`${day.dayOfWeek}-${hour}`}
                            title={`${day.label}, ${hour}:00 — ${count} зап.`}
                            className="flex h-10 items-center justify-center rounded-lg border border-white/[0.05] font-mono text-xs transition hover:border-brass/70 font-tabular"
                            style={{
                              backgroundColor: heatmapCellColor(intensity, count),
                              color:
                                intensity > 0.55
                                  ? "#080808"
                                  : count > 0
                                    ? "#f4f1ea"
                                    : "#6c675e",
                            }}
                          >
                            {count > 0 ? count : "·"}
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
