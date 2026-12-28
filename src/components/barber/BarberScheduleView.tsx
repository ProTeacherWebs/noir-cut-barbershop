"use client";

import { Loader2, Plus, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import {
  EXCEPTION_STATUS_META,
  EXCEPTION_TYPE_META,
  WEEKDAYS_ORDERED,
} from "@/components/admin/admin-types";
import { cn } from "@/lib/cn";
import { getSalonDateString } from "@/lib/time";

interface WorkingHourRow {
  dayOfWeek: number;
  isWorking: boolean;
  startTime: string;
  endTime: string;
  breakStart: string | null;
  breakEnd: string | null;
}

interface ExceptionItem {
  id: string;
  type: string;
  status: string;
  startDate: string;
  endDate: string;
  startTime: string | null;
  endTime: string | null;
  reason: string | null;
  createdByRole: string;
}

export function BarberScheduleView() {
  const today = getSalonDateString();
  const [workingHours, setWorkingHours] = useState<WorkingHourRow[]>([]);
  const [exceptions, setExceptions] = useState<ExceptionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const [exType, setExType] = useState("DAY_OFF");
  const [exStartDate, setExStartDate] = useState(today);
  const [exEndDate, setExEndDate] = useState(today);
  const [exStartTime, setExStartTime] = useState("14:00");
  const [exEndTime, setExEndTime] = useState("16:00");
  const [exReason, setExReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    async function run() {
      try {
        const res = await fetch("/api/barber/schedule");
        const data = (await res.json()) as {
          workingHours?: WorkingHourRow[];
          exceptions?: ExceptionItem[];
          error?: string;
        };
        if (!active) return;
        if (!res.ok) {
          setError(data.error ?? "Не удалось загрузить график");
          return;
        }
        setWorkingHours(data.workingHours ?? []);
        setExceptions(data.exceptions ?? []);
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
  }, [reloadTick]);

  function showNotice(text: string) {
    setNotice(text);
    window.setTimeout(() => setNotice(null), 4000);
  }

  async function handleSubmitException(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const needsTime = EXCEPTION_TYPE_META[exType]?.needsTime ?? false;
      const res = await fetch("/api/barber/exceptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: exType,
          startDate: exStartDate,
          endDate: exEndDate,
          startTime: needsTime ? exStartTime : null,
          endTime: needsTime ? exEndTime : null,
          reason: exReason.trim() || null,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Не удалось отправить запрос");
        return;
      }
      setExReason("");
      showNotice("Запрос отправлен администратору на подтверждение");
      setReloadTick((t) => t + 1);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeletePending(id: string) {
    if (!window.confirm("Отменить этот запрос исключения?")) return;
    const res = await fetch(`/api/barber/exceptions/${id}`, {
      method: "DELETE",
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(data.error ?? "Не удалось отменить запрос");
      return;
    }
    showNotice("Запрос отменён");
    setReloadTick((t) => t + 1);
  }

  const needsTimeFields = EXCEPTION_TYPE_META[exType]?.needsTime ?? false;

  return (
    <div className="space-y-8">
      <div className="border-b border-white/[0.08] pb-6">
        <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-brass">
          График и отгулы
        </p>
        <h1 className="mt-1.5 font-display text-4xl font-normal text-ivory">
          Мой график работы
        </h1>
      </div>

      {notice ? (
        <div className="rounded-xl border border-[#4e8a6e]/40 bg-[#4e8a6e]/12 px-4 py-3 text-sm text-[#8ccba9]">
          {notice}
        </div>
      ) : null}
      {error ? (
        <div className="rounded-xl border border-[#b4534e]/40 bg-[#b4534e]/10 px-4 py-3 text-sm text-[#e69e9a]">
          {error}
        </div>
      ) : null}

      {/* Regular working hours */}
      <section className="rounded-2xl border border-white/[0.08] bg-surface p-5 sm:p-6">
        <div className="mb-4 flex flex-col justify-between gap-1 sm:flex-row sm:items-end">
          <div>
            <h2 className="font-display text-2xl font-normal text-ivory">
              Постоянное расписание
            </h2>
            <p className="text-xs text-ash">
              Для изменения базовых смен обратитесь к администратору или отправьте запрос ниже
            </p>
          </div>
          <span className="font-mono text-[11px] text-brass">
            Asia/Tashkent (UTC+5)
          </span>
        </div>

        {loading ? (
          <div className="flex min-h-[180px] items-center justify-center">
            <Loader2 className="h-5 w-5 animate-spin text-brass" />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {WEEKDAYS_ORDERED.map((dayMeta) => {
              const row = workingHours.find((r) => r.dayOfWeek === dayMeta.dayOfWeek);
              const isWorking = row?.isWorking ?? false;
              return (
                <div
                  key={dayMeta.dayOfWeek}
                  className={cn(
                    "rounded-xl border p-4",
                    isWorking
                      ? "border-white/[0.08] bg-elevated/60"
                      : "border-white/[0.04] bg-white/[0.015] opacity-60",
                  )}
                >
                  <p className="text-sm font-medium text-ivory">{dayMeta.label}</p>
                  {isWorking && row ? (
                    <div className="mt-2 space-y-1 font-mono text-xs font-tabular">
                      <p className="text-brass">
                        {row.startTime} — {row.endTime}
                      </p>
                      <p className="text-[11px] text-ash">
                        Обед:{" "}
                        {row.breakStart && row.breakEnd
                          ? `${row.breakStart}–${row.breakEnd}`
                          : "без обеда"}
                      </p>
                    </div>
                  ) : (
                    <p className="mt-2 font-mono text-xs text-ash">Выходной</p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Request exception */}
      <section className="rounded-2xl border border-white/[0.08] bg-surface p-5 sm:p-6">
        <div className="border-b border-white/[0.08] pb-4">
          <h2 className="font-display text-2xl font-normal text-ivory">
            Запросить изменение графика
          </h2>
          <p className="text-xs text-ash">
            Запросы попадают в админ-панель со статусом «На проверке» и активируются после одобрения
          </p>
        </div>

        <form
          onSubmit={handleSubmitException}
          className="mt-5 grid grid-cols-1 gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 md:grid-cols-2 xl:grid-cols-5"
        >
          <div>
            <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.14em] text-stone">
              Тип
            </label>
            <select
              value={exType}
              onChange={(e) => setExType(e.target.value)}
              className="w-full rounded-lg border border-white/[0.1] bg-elevated px-2.5 py-2 text-xs text-ivory focus:border-brass focus:outline-none"
            >
              {Object.entries(EXCEPTION_TYPE_META).map(([key, meta]) => (
                <option key={key} value={key}>
                  {meta.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.14em] text-stone">
              С даты
            </label>
            <input
              type="date"
              required
              value={exStartDate}
              onChange={(e) => {
                setExStartDate(e.target.value);
                if (e.target.value > exEndDate) setExEndDate(e.target.value);
              }}
              className="w-full rounded-lg border border-white/[0.1] bg-elevated px-2.5 py-2 font-mono text-xs text-ivory focus:border-brass focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.14em] text-stone">
              По дату
            </label>
            <input
              type="date"
              required
              value={exEndDate}
              onChange={(e) => setExEndDate(e.target.value)}
              className="w-full rounded-lg border border-white/[0.1] bg-elevated px-2.5 py-2 font-mono text-xs text-ivory focus:border-brass focus:outline-none"
            />
          </div>

          {needsTimeFields ? (
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <label className="mb-1 block font-mono text-[10px] text-stone">С</label>
                <input
                  type="time"
                  required
                  value={exStartTime}
                  onChange={(e) => setExStartTime(e.target.value)}
                  className="w-full rounded-lg border border-white/[0.1] bg-elevated px-2 py-2 font-mono text-xs text-ivory focus:border-brass focus:outline-none"
                />
              </div>
              <div className="flex-1">
                <label className="mb-1 block font-mono text-[10px] text-stone">До</label>
                <input
                  type="time"
                  required
                  value={exEndTime}
                  onChange={(e) => setExEndTime(e.target.value)}
                  className="w-full rounded-lg border border-white/[0.1] bg-elevated px-2 py-2 font-mono text-xs text-ivory focus:border-brass focus:outline-none"
                />
              </div>
            </div>
          ) : (
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.14em] text-stone">
                Причина
              </label>
              <input
                value={exReason}
                onChange={(e) => setExReason(e.target.value)}
                placeholder="Комментарий для администратора"
                className="w-full rounded-lg border border-white/[0.1] bg-elevated px-2.5 py-2 text-xs text-ivory focus:border-brass focus:outline-none"
              />
            </div>
          )}

          <div className="flex items-end">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-brass px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#080808] hover:bg-brass-hover disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{submitting ? "Отправка…" : "Отправить запрос"}</span>
            </button>
          </div>

          {needsTimeFields ? (
            <div className="md:col-span-2 xl:col-span-5">
              <input
                value={exReason}
                onChange={(e) => setExReason(e.target.value)}
                placeholder="Причина (например, учёба или личный визит)"
                className="w-full rounded-lg border border-white/[0.1] bg-elevated px-3 py-2 text-xs text-ivory focus:border-brass focus:outline-none"
              />
            </div>
          ) : null}
        </form>

        {/* Exceptions list */}
        <div className="mt-5 space-y-2.5">
          {exceptions.length === 0 ? (
            <p className="py-8 text-center text-sm text-ash">
              У вас пока нет исключений или отправленных запросов
            </p>
          ) : (
            exceptions.map((ex) => {
              const typeMeta = EXCEPTION_TYPE_META[ex.type] ?? EXCEPTION_TYPE_META.DAY_OFF;
              const statusMeta =
                EXCEPTION_STATUS_META[ex.status] ?? EXCEPTION_STATUS_META.APPROVED;
              return (
                <div
                  key={ex.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-white/[0.08] bg-elevated/50 px-4 py-3.5 sm:flex-row sm:items-center"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={cn(
                          "rounded-full border px-2.5 py-0.5 font-mono text-[10px]",
                          typeMeta.className,
                        )}
                      >
                        {typeMeta.label}
                      </span>
                      <span
                        className={cn(
                          "rounded-full border px-2.5 py-0.5 font-mono text-[10px]",
                          statusMeta.className,
                        )}
                      >
                        {statusMeta.label}
                      </span>
                    </div>
                    <p className="font-mono text-xs text-stone font-tabular">
                      {ex.startDate === ex.endDate
                        ? ex.startDate
                        : `${ex.startDate} — ${ex.endDate}`}
                      {ex.startTime && ex.endTime
                        ? ` · ${ex.startTime}–${ex.endTime}`
                        : ""}
                      {ex.reason ? ` · ${ex.reason}` : ""}
                    </p>
                  </div>

                  {ex.status === "PENDING" ? (
                    <button
                      type="button"
                      onClick={() => void handleDeletePending(ex.id)}
                      className="inline-flex w-fit items-center gap-1.5 rounded-lg border border-white/[0.12] px-3 py-1.5 text-xs text-ash hover:border-[#b4534e]/50 hover:text-[#e69e9a]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Отменить</span>
                    </button>
                  ) : null}
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
