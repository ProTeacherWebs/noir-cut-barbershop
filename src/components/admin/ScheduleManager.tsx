"use client";

import { Check, Loader2, Plus, Save, Trash2, X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import {
  EXCEPTION_STATUS_META,
  EXCEPTION_TYPE_META,
  WEEKDAYS_ORDERED,
} from "@/components/admin/admin-types";
import { cn } from "@/lib/cn";
import { getSalonDateString } from "@/lib/time";

interface BarberOption {
  id: string;
  name: string;
  grade: string;
  isActive: boolean;
}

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
  barberId: string;
  type: string;
  status: string;
  startDate: string;
  endDate: string;
  startTime: string | null;
  endTime: string | null;
  reason: string | null;
  createdByRole: string;
  barber: { id: string; name: string; grade: string };
}

function defaultWeek(): WorkingHourRow[] {
  return WEEKDAYS_ORDERED.map((d) => ({
    dayOfWeek: d.dayOfWeek,
    isWorking: d.dayOfWeek !== 0,
    startTime: "10:00",
    endTime: "21:00",
    breakStart: "14:00",
    breakEnd: "15:00",
  }));
}

export function ScheduleManager() {
  const today = getSalonDateString();
  const [barbers, setBarbers] = useState<BarberOption[]>([]);
  const [selectedBarberId, setSelectedBarberId] = useState("");
  const [workingHours, setWorkingHours] = useState<WorkingHourRow[]>(defaultWeek());
  const [exceptions, setExceptions] = useState<ExceptionItem[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [exceptionFilterBarber, setExceptionFilterBarber] = useState<"selected" | "all">("all");
  const [exceptionFilterStatus, setExceptionFilterStatus] = useState("all");

  const [loading, setLoading] = useState(true);
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  // Create exception form
  const [exBarberId, setExBarberId] = useState("");
  const [exType, setExType] = useState("DAY_OFF");
  const [exStartDate, setExStartDate] = useState(today);
  const [exEndDate, setExEndDate] = useState(today);
  const [exStartTime, setExStartTime] = useState("14:00");
  const [exEndTime, setExEndTime] = useState("16:00");
  const [exReason, setExReason] = useState("");
  const [exBusy, setExBusy] = useState(false);

  useEffect(() => {
    let active = true;
    async function run() {
      try {
        const params = new URLSearchParams();
        if (selectedBarberId) params.set("barberId", selectedBarberId);
        const res = await fetch(`/api/admin/schedule?${params.toString()}`);
        const data = (await res.json()) as {
          barbers?: BarberOption[];
          barberId?: string | null;
          workingHours?: WorkingHourRow[];
          error?: string;
        };
        if (!active) return;
        if (!res.ok) {
          setError(data.error ?? "Не удалось загрузить график");
          return;
        }

        const loadedBarbers = data.barbers ?? [];
        setBarbers(loadedBarbers);
        const nextBarberId = data.barberId || loadedBarbers[0]?.id || "";
        setSelectedBarberId(nextBarberId);
        setExBarberId((prev) => prev || nextBarberId);

        const dbMap = new Map(
          (data.workingHours ?? []).map((row) => [row.dayOfWeek, row]),
        );
        setWorkingHours(
          WEEKDAYS_ORDERED.map((d) => {
            const found = dbMap.get(d.dayOfWeek);
            return (
              found ?? {
                dayOfWeek: d.dayOfWeek,
                isWorking: d.dayOfWeek !== 0,
                startTime: "10:00",
                endTime: "21:00",
                breakStart: "14:00",
                breakEnd: "15:00",
              }
            );
          }),
        );
        setError(null);
      } catch {
        if (active) setError("Ошибка сети при загрузке графика");
      } finally {
        if (active) setLoading(false);
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, [selectedBarberId, reloadTick]);

  useEffect(() => {
    let active = true;
    async function run() {
      const params = new URLSearchParams();
      if (exceptionFilterBarber === "selected" && selectedBarberId) {
        params.set("barberId", selectedBarberId);
      }
      if (exceptionFilterStatus !== "all") {
        params.set("status", exceptionFilterStatus);
      }

      try {
        const res = await fetch(`/api/admin/exceptions?${params.toString()}`);
        if (!res.ok || !active) return;
        const data = (await res.json()) as {
          exceptions?: ExceptionItem[];
          pendingCount?: number;
        };
        if (!active) return;
        setExceptions(data.exceptions ?? []);
        setPendingCount(data.pendingCount ?? 0);
      } catch {
        // Ignore transient network errors for background filter reload
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, [exceptionFilterBarber, exceptionFilterStatus, selectedBarberId, reloadTick]);

  function showNotice(text: string) {
    setNotice(text);
    window.setTimeout(() => setNotice(null), 4000);
  }

  function updateDay(dayOfWeek: number, patch: Partial<WorkingHourRow>) {
    setWorkingHours((prev) =>
      prev.map((row) =>
        row.dayOfWeek === dayOfWeek ? { ...row, ...patch } : row,
      ),
    );
  }

  async function handleSaveSchedule() {
    if (!selectedBarberId) return;
    setSavingSchedule(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/schedule", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          barberId: selectedBarberId,
          days: workingHours.map((d) => ({
            ...d,
            breakStart: d.isWorking && d.breakStart ? d.breakStart : null,
            breakEnd: d.isWorking && d.breakEnd ? d.breakEnd : null,
          })),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Не удалось сохранить график");
        return;
      }
      showNotice("Регулярный график мастера сохранён");
    } finally {
      setSavingSchedule(false);
    }
  }

  async function handleCreateException(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setExBusy(true);
    setError(null);
    try {
      const needsTime = EXCEPTION_TYPE_META[exType]?.needsTime ?? false;
      const res = await fetch("/api/admin/exceptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          barberId: exBarberId || selectedBarberId,
          type: exType,
          status: "APPROVED",
          startDate: exStartDate,
          endDate: exEndDate,
          startTime: needsTime ? exStartTime : null,
          endTime: needsTime ? exEndTime : null,
          reason: exReason.trim() || null,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Не удалось добавить исключение");
        return;
      }
      setExReason("");
      showNotice("Исключение добавлено и утверждено");
      setReloadTick((t) => t + 1);
    } finally {
      setExBusy(false);
    }
  }

  async function handleModerateException(
    id: string,
    status: "APPROVED" | "REJECTED",
  ) {
    const res = await fetch(`/api/admin/exceptions/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      showNotice(status === "APPROVED" ? "Запрос одобрен" : "Запрос отклонён");
      setReloadTick((t) => t + 1);
    }
  }

  async function handleDeleteException(id: string) {
    const res = await fetch(`/api/admin/exceptions/${id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      showNotice("Исключение удалено");
      setReloadTick((t) => t + 1);
    }
  }

  const needsTimeFields = EXCEPTION_TYPE_META[exType]?.needsTime ?? false;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 border-b border-white/[0.08] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-brass">
            Редактор смен
          </p>
          <h1 className="mt-1.5 font-display text-4xl font-normal text-ivory">
            Расписание и исключения
          </h1>
        </div>

        {pendingCount > 0 ? (
          <div className="inline-flex w-fit items-center gap-2 rounded-full border border-[#c98e4b]/45 bg-[#c98e4b]/12 px-4 py-1.5 font-mono text-xs text-[#e6ba83]">
            <span>Запросов от мастеров на проверке:</span>
            <span className="font-semibold">{pendingCount}</span>
          </div>
        ) : null}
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

      {/* Section 1: Regular weekly hours */}
      <section className="rounded-2xl border border-white/[0.08] bg-surface p-5 sm:p-6">
        <div className="flex flex-col gap-4 border-b border-white/[0.08] pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-2xl font-normal text-ivory">
              Регулярный недельный график
            </h2>
            <p className="text-xs text-ash">
              Часовой пояс салона: Asia/Tashkent (UTC+5)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={selectedBarberId}
              onChange={(e) => {
                setSelectedBarberId(e.target.value);
                setExBarberId(e.target.value);
              }}
              className="rounded-lg border border-white/[0.1] bg-elevated px-3.5 py-2 text-xs text-ivory focus:border-brass focus:outline-none"
            >
              {barbers.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.grade})
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={savingSchedule || !selectedBarberId}
              onClick={() => void handleSaveSchedule()}
              className="inline-flex items-center gap-2 rounded-full bg-brass px-5 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#080808] hover:bg-brass-hover disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{savingSchedule ? "Сохраняем…" : "Сохранить график"}</span>
            </button>
          </div>
        </div>

        {loading ? (
          <div className="flex min-h-[200px] items-center justify-center">
            <Loader2 className="h-5 w-5 animate-spin text-brass" />
          </div>
        ) : (
          <div className="mt-4 space-y-2.5">
            {WEEKDAYS_ORDERED.map((dayMeta) => {
              const row = workingHours.find((r) => r.dayOfWeek === dayMeta.dayOfWeek)!;
              return (
                <div
                  key={dayMeta.dayOfWeek}
                  className={cn(
                    "grid grid-cols-1 items-center gap-3 rounded-xl border px-4 py-3 md:grid-cols-[170px_1fr_1fr]",
                    row.isWorking
                      ? "border-white/[0.08] bg-elevated/50"
                      : "border-white/[0.04] bg-white/[0.015] opacity-70",
                  )}
                >
                  <label className="inline-flex items-center gap-2.5 text-sm text-ivory">
                    <input
                      type="checkbox"
                      checked={row.isWorking}
                      onChange={(e) =>
                        updateDay(dayMeta.dayOfWeek, {
                          isWorking: e.target.checked,
                        })
                      }
                      className="accent-[#c9a46c]"
                    />
                    <span>{dayMeta.label}</span>
                  </label>

                  <div className="flex items-center gap-2 font-mono text-xs">
                    <span className="w-16 text-ash">Смена:</span>
                    <input
                      type="time"
                      disabled={!row.isWorking}
                      value={row.startTime}
                      onChange={(e) =>
                        updateDay(dayMeta.dayOfWeek, { startTime: e.target.value })
                      }
                      className="rounded-lg border border-white/[0.1] bg-canvas px-2.5 py-1.5 text-ivory disabled:opacity-40 focus:border-brass focus:outline-none"
                    />
                    <span className="text-ash">—</span>
                    <input
                      type="time"
                      disabled={!row.isWorking}
                      value={row.endTime}
                      onChange={(e) =>
                        updateDay(dayMeta.dayOfWeek, { endTime: e.target.value })
                      }
                      className="rounded-lg border border-white/[0.1] bg-canvas px-2.5 py-1.5 text-ivory disabled:opacity-40 focus:border-brass focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center gap-2 font-mono text-xs">
                    <span className="w-16 text-ash">Обед:</span>
                    <input
                      type="time"
                      disabled={!row.isWorking}
                      value={row.breakStart ?? ""}
                      onChange={(e) =>
                        updateDay(dayMeta.dayOfWeek, {
                          breakStart: e.target.value || null,
                        })
                      }
                      className="rounded-lg border border-white/[0.1] bg-canvas px-2.5 py-1.5 text-ivory disabled:opacity-40 focus:border-brass focus:outline-none"
                    />
                    <span className="text-ash">—</span>
                    <input
                      type="time"
                      disabled={!row.isWorking}
                      value={row.breakEnd ?? ""}
                      onChange={(e) =>
                        updateDay(dayMeta.dayOfWeek, {
                          breakEnd: e.target.value || null,
                        })
                      }
                      className="rounded-lg border border-white/[0.1] bg-canvas px-2.5 py-1.5 text-ivory disabled:opacity-40 focus:border-brass focus:outline-none"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 2: Exceptions */}
      <section className="rounded-2xl border border-white/[0.08] bg-surface p-5 sm:p-6">
        <div className="flex flex-col gap-3 border-b border-white/[0.08] pb-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="font-display text-2xl font-normal text-ivory">
              Исключения и запросы мастеров
            </h2>
            <p className="text-xs text-ash">
              Выходной, отпуск, больничный, особые часы работы и доп. перерывы
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              value={exceptionFilterBarber}
              onChange={(e) =>
                setExceptionFilterBarber(e.target.value as "selected" | "all")
              }
              className="rounded-lg border border-white/[0.1] bg-elevated px-3 py-1.5 text-xs text-ivory focus:border-brass focus:outline-none"
            >
              <option value="all">Все мастера</option>
              <option value="selected">Только выбранный</option>
            </select>
            <select
              value={exceptionFilterStatus}
              onChange={(e) => setExceptionFilterStatus(e.target.value)}
              className="rounded-lg border border-white/[0.1] bg-elevated px-3 py-1.5 text-xs text-ivory focus:border-brass focus:outline-none"
            >
              <option value="all">Все статусы</option>
              <option value="PENDING">На проверке ({pendingCount})</option>
              <option value="APPROVED">Утверждённые</option>
              <option value="REJECTED">Отклонённые</option>
            </select>
          </div>
        </div>

        {/* Add exception form */}
        <form
          onSubmit={handleCreateException}
          className="mt-5 grid grid-cols-1 gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 md:grid-cols-2 xl:grid-cols-6"
        >
          <div>
            <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.14em] text-stone">
              Мастер
            </label>
            <select
              required
              value={exBarberId}
              onChange={(e) => setExBarberId(e.target.value)}
              className="w-full rounded-lg border border-white/[0.1] bg-elevated px-2.5 py-2 text-xs text-ivory focus:border-brass focus:outline-none"
            >
              {barbers.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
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
                <label className="mb-1 block font-mono text-[10px] text-stone">
                  С
                </label>
                <input
                  type="time"
                  required
                  value={exStartTime}
                  onChange={(e) => setExStartTime(e.target.value)}
                  className="w-full rounded-lg border border-white/[0.1] bg-elevated px-2 py-2 font-mono text-xs text-ivory focus:border-brass focus:outline-none"
                />
              </div>
              <div className="flex-1">
                <label className="mb-1 block font-mono text-[10px] text-stone">
                  До
                </label>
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
                placeholder="Комментарий…"
                className="w-full rounded-lg border border-white/[0.1] bg-elevated px-2.5 py-2 text-xs text-ivory focus:border-brass focus:outline-none"
              />
            </div>
          )}
          <div className="flex items-end">
            <button
              type="submit"
              disabled={exBusy || !exBarberId}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-brass px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#080808] hover:bg-brass-hover disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Добавить</span>
            </button>
          </div>
          {needsTimeFields ? (
            <div className="md:col-span-2 xl:col-span-6">
              <input
                value={exReason}
                onChange={(e) => setExReason(e.target.value)}
                placeholder="Причина / заметка к изменению часов или перерыву (необязательно)"
                className="w-full rounded-lg border border-white/[0.1] bg-elevated px-3 py-2 text-xs text-ivory focus:border-brass focus:outline-none"
              />
            </div>
          ) : null}
        </form>

        {/* Exceptions list */}
        <div className="mt-5 space-y-2.5">
          {exceptions.length === 0 ? (
            <p className="py-10 text-center text-sm text-ash">
              Исключений по выбранным фильтрам нет
            </p>
          ) : (
            exceptions.map((ex) => {
              const typeMeta = EXCEPTION_TYPE_META[ex.type] ?? EXCEPTION_TYPE_META.DAY_OFF;
              const statusMeta =
                EXCEPTION_STATUS_META[ex.status] ?? EXCEPTION_STATUS_META.APPROVED;
              return (
                <div
                  key={ex.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-white/[0.08] bg-elevated/50 px-4 py-3.5 md:flex-row md:items-center"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium text-ivory">
                        {ex.barber.name}
                      </span>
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
                      {ex.createdByRole === "BARBER" ? (
                        <span className="font-mono text-[10px] text-brass">
                          Запрос мастера
                        </span>
                      ) : null}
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

                  <div className="flex shrink-0 items-center gap-1.5">
                    {ex.status === "PENDING" ? (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleModerateException(ex.id, "APPROVED")}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#4e8a6e]/40 bg-[#4e8a6e]/15 px-3 py-1.5 text-xs text-[#8ccba9] hover:bg-[#4e8a6e]/25"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Одобрить
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleModerateException(ex.id, "REJECTED")}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#b4534e]/40 bg-[#b4534e]/12 px-3 py-1.5 text-xs text-[#e69e9a] hover:bg-[#b4534e]/25"
                        >
                          <X className="h-3.5 w-3.5" />
                          Отклонить
                        </button>
                      </>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => void handleDeleteException(ex.id)}
                      title="Удалить исключение"
                      className="rounded-lg border border-white/[0.1] p-1.5 text-ash hover:border-[#b4534e]/50 hover:text-[#e69e9a]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
