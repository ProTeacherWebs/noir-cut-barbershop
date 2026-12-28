"use client";

import {
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Lock,
  RefreshCw,
  UserRound,
  UserX,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { BOOKING_STATUS_META } from "@/components/admin/admin-types";
import { ClientCardDrawer } from "@/components/barber/ClientCardDrawer";
import { formatPriceUzs } from "@/config/site";
import { cn } from "@/lib/cn";
import {
  addDaysToDateIso,
  formatSalonDateRu,
  getSalonDateString,
} from "@/lib/time";

type ViewMode = "today" | "week" | "calendar";

interface BarberBookingItem {
  id: string;
  publicCode: string;
  status: string;
  source: string;
  paymentStatus: string;
  date: string;
  time: string;
  endTime: string;
  durationMinutes: number;
  priceUzs: number;
  comment: string | null;
  service: { id: string; name: string; slug: string };
  client: {
    id: string;
    name: string;
    phone: string;
    telegramUsername: string | null;
  };
  hasPrivateNote: boolean;
  privateNote: string | null;
}

interface BookingCounts {
  total: number;
  pending: number;
  confirmed: number;
  completed: number;
  cancelled: number;
  noShow: number;
  todayCount: number;
}

export function BarberBookingsView() {
  const today = getSalonDateString();
  const [mode, setMode] = useState<ViewMode>("week");
  const [anchorDate, setAnchorDate] = useState(today);
  const [customFrom, setCustomFrom] = useState(today);
  const [customTo, setCustomTo] = useState(addDaysToDateIso(today, 13));
  const [statusFilter, setStatusFilter] = useState("all");
  const [bookings, setBookings] = useState<BarberBookingItem[]>([]);
  const [counts, setCounts] = useState<BookingCounts>({
    total: 0,
    pending: 0,
    confirmed: 0,
    completed: 0,
    cancelled: 0,
    noShow: 0,
    todayCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [activeClientId, setActiveClientId] = useState<string | null>(null);

  const range = useMemo(() => {
    if (mode === "today") return { from: anchorDate, to: anchorDate };
    if (mode === "week") return { from: anchorDate, to: addDaysToDateIso(anchorDate, 6) };
    return { from: customFrom, to: customTo };
  }, [mode, anchorDate, customFrom, customTo]);

  useEffect(() => {
    let active = true;
    async function run() {
      try {
        const params = new URLSearchParams({ from: range.from, to: range.to });
        if (statusFilter !== "all") params.set("status", statusFilter);

        const res = await fetch(`/api/barber/bookings?${params.toString()}`);
        const data = (await res.json()) as {
          bookings?: BarberBookingItem[];
          counts?: BookingCounts;
          error?: string;
        };
        if (!active) return;
        if (!res.ok) {
          setError(data.error ?? "Не удалось загрузить ваши записи");
          return;
        }
        setBookings(data.bookings ?? []);
        if (data.counts) setCounts(data.counts);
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
  }, [range.from, range.to, statusFilter, reloadTick]);

  const groupedByDate = useMemo(() => {
    const map = new Map<string, BarberBookingItem[]>();
    for (const bk of bookings) {
      const list = map.get(bk.date) ?? [];
      list.push(bk);
      map.set(bk.date, list);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [bookings]);

  function showNotice(text: string) {
    setNotice(text);
    window.setTimeout(() => setNotice(null), 3500);
  }

  function shiftRange(direction: -1 | 1) {
    const step = mode === "today" ? 1 : 7;
    setLoading(true);
    setAnchorDate((prev) => addDaysToDateIso(prev, direction * step));
  }

  async function handleStatusChange(
    booking: BarberBookingItem,
    status: "COMPLETED" | "NO_SHOW",
  ) {
    const res = await fetch(`/api/barber/bookings/${booking.id}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(data.error ?? "Не удалось изменить статус");
      return;
    }
    showNotice(
      status === "COMPLETED"
        ? `Визит ${booking.publicCode} отмечен завершённым`
        : `Для записи ${booking.publicCode} отмечена неявка`,
    );
    setReloadTick((t) => t + 1);
  }

  function handleNoteSaved(clientId: string, note: string) {
    setBookings((prev) =>
      prev.map((bk) =>
        bk.client.id === clientId
          ? { ...bk, hasPrivateNote: Boolean(note), privateNote: note || null }
          : bk,
      ),
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-white/[0.08] pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-brass">
            Рабочее расписание
          </p>
          <h1 className="mt-1.5 font-display text-4xl font-normal text-ivory">
            Мои записи
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-full border border-white/[0.1] bg-surface p-1">
            {(
              [
                { id: "today", label: "Сегодня" },
                { id: "week", label: "Неделя" },
                { id: "calendar", label: "Календарь" },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setLoading(true);
                  setMode(item.id);
                  if (item.id !== "calendar") setAnchorDate(today);
                }}
                className={cn(
                  "rounded-full px-4 py-1.5 text-xs transition",
                  mode === item.id
                    ? "bg-brass font-medium text-[#080808]"
                    : "text-ash hover:text-ivory",
                )}
              >
                {item.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setReloadTick((t) => t + 1);
            }}
            className="inline-flex items-center justify-center rounded-full border border-white/[0.12] p-2 text-stone hover:border-brass hover:text-ivory"
            aria-label="Обновить записи"
          >
            <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
          </button>
        </div>
      </div>

      {/* Date navigation & status filter */}
      <div className="flex flex-col gap-3 rounded-2xl border border-white/[0.08] bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
        {mode === "calendar" ? (
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={customFrom}
              onChange={(e) => {
                setLoading(true);
                setCustomFrom(e.target.value);
              }}
              className="rounded-lg border border-white/[0.1] bg-elevated px-3 py-1.5 font-mono text-xs text-ivory focus:border-brass focus:outline-none"
            />
            <span className="text-ash">—</span>
            <input
              type="date"
              value={customTo}
              onChange={(e) => {
                setLoading(true);
                setCustomTo(e.target.value);
              }}
              className="rounded-lg border border-white/[0.1] bg-elevated px-3 py-1.5 font-mono text-xs text-ivory focus:border-brass focus:outline-none"
            />
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => shiftRange(-1)}
              className="rounded-lg border border-white/[0.1] bg-elevated p-1.5 text-stone hover:border-brass hover:text-ivory"
              aria-label="Предыдущий период"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[180px] text-center font-mono text-xs text-ivory font-tabular">
              {mode === "today"
                ? formatSalonDateRu(range.from)
                : `${formatSalonDateRu(range.from)} — ${formatSalonDateRu(range.to)}`}
            </span>
            <button
              type="button"
              onClick={() => shiftRange(1)}
              className="rounded-lg border border-white/[0.1] bg-elevated p-1.5 text-stone hover:border-brass hover:text-ivory"
              aria-label="Следующий период"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}

        <select
          value={statusFilter}
          onChange={(e) => {
            setLoading(true);
            setStatusFilter(e.target.value);
          }}
          className="rounded-lg border border-white/[0.1] bg-elevated px-3 py-1.5 text-xs text-ivory focus:border-brass focus:outline-none"
        >
          <option value="all">Все статусы ({counts.total})</option>
          <option value="CONFIRMED">Подтверждена ({counts.confirmed})</option>
          <option value="COMPLETED">Завершена ({counts.completed})</option>
          <option value="NO_SHOW">Неявка ({counts.noShow})</option>
          <option value="CANCELLED">Отменена ({counts.cancelled})</option>
        </select>
      </div>

      {/* Summary strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-white/[0.08] bg-surface px-4 py-3">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-ash">
            Всего за период
          </p>
          <p className="mt-1 font-mono text-2xl text-ivory font-tabular">
            {counts.total}
          </p>
        </div>
        <div className="rounded-xl border border-white/[0.08] bg-surface px-4 py-3">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-ash">
            Подтверждено
          </p>
          <p className="mt-1 font-mono text-2xl text-brass font-tabular">
            {counts.confirmed}
          </p>
        </div>
        <div className="rounded-xl border border-white/[0.08] bg-surface px-4 py-3">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-ash">
            Завершено
          </p>
          <p className="mt-1 font-mono text-2xl text-[#8ccba9] font-tabular">
            {counts.completed}
          </p>
        </div>
        <div className="rounded-xl border border-white/[0.08] bg-surface px-4 py-3">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-ash">
            Неявки
          </p>
          <p className="mt-1 font-mono text-2xl text-[#e69e9a] font-tabular">
            {counts.noShow}
          </p>
        </div>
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

      {/* Bookings list grouped by day */}
      {loading ? (
        <div className="flex min-h-[240px] items-center justify-center rounded-2xl border border-white/[0.08] bg-surface">
          <Loader2 className="h-5 w-5 animate-spin text-brass" />
        </div>
      ) : groupedByDate.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.08] bg-surface py-16 text-center text-sm text-ash">
          За выбранный период записей пока нет
        </div>
      ) : (
        <div className="space-y-6">
          {groupedByDate.map(([dateIso, items]) => (
            <section
              key={dateIso}
              className="rounded-2xl border border-white/[0.08] bg-surface p-5"
            >
              <div className="mb-4 flex items-center justify-between border-b border-white/[0.06] pb-3">
                <h2 className="font-display text-2xl font-normal text-ivory">
                  {formatSalonDateRu(dateIso)}
                  {dateIso === today ? (
                    <span className="ml-2.5 rounded-full border border-brass/35 bg-brass/10 px-2.5 py-0.5 align-middle font-mono text-[10px] uppercase tracking-[0.14em] text-brass">
                      Сегодня
                    </span>
                  ) : null}
                </h2>
                <span className="font-mono text-xs text-ash font-tabular">
                  {items.length} зап.
                </span>
              </div>

              <div className="space-y-3">
                {items.map((bk) => {
                  const stMeta =
                    BOOKING_STATUS_META[bk.status] ?? BOOKING_STATUS_META.CONFIRMED;
                  const canUpdateStatus =
                    bk.status === "CONFIRMED" || bk.status === "PENDING";

                  return (
                    <div
                      key={bk.id}
                      className="flex flex-col justify-between gap-4 rounded-xl border border-white/[0.07] bg-elevated/60 p-4 md:flex-row md:items-center"
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
                        <div className="w-[104px] shrink-0 font-mono font-tabular">
                          <p className="text-base font-medium text-brass">
                            {bk.time}–{bk.endTime}
                          </p>
                          <p className="text-[11px] text-ash">{bk.durationMinutes} мин</p>
                        </div>

                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setActiveClientId(bk.client.id)}
                              className="inline-flex items-center gap-1.5 text-sm font-medium text-ivory transition hover:text-brass"
                            >
                              <UserRound className="h-3.5 w-3.5 text-brass" />
                              <span>{bk.client.name}</span>
                            </button>
                            <span
                              className={cn(
                                "rounded-full border px-2 py-0.5 font-mono text-[10px]",
                                stMeta.className,
                              )}
                            >
                              {stMeta.label}
                            </span>
                            {bk.hasPrivateNote ? (
                              <span
                                title={bk.privateNote ?? "Есть приватная заметка"}
                                className="inline-flex items-center gap-1 rounded-full border border-brass/30 bg-brass/10 px-2 py-0.5 font-mono text-[10px] text-brass"
                              >
                                <Lock className="h-2.5 w-2.5" />
                                заметка
                              </span>
                            ) : null}
                          </div>

                          <p className="text-xs text-stone">
                            {bk.service.name} ·{" "}
                            <span className="font-mono text-ivory font-tabular">
                              {formatPriceUzs(bk.priceUzs)}
                            </span>
                          </p>
                          <p className="font-mono text-[11px] text-ash">
                            {bk.client.phone} · {bk.publicCode}
                            {bk.comment ? ` · «${bk.comment}»` : ""}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setActiveClientId(bk.client.id)}
                          className="rounded-lg border border-white/[0.12] px-3 py-1.5 text-xs text-stone transition hover:border-brass hover:text-ivory"
                        >
                          Карточка
                        </button>

                        {canUpdateStatus ? (
                          <>
                            <button
                              type="button"
                              onClick={() => void handleStatusChange(bk, "COMPLETED")}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#4e8a6e]/40 bg-[#4e8a6e]/15 px-3 py-1.5 text-xs text-[#8ccba9] transition hover:bg-[#4e8a6e]/25"
                            >
                              <Check className="h-3.5 w-3.5" />
                              Завершить
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleStatusChange(bk, "NO_SHOW")}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#b4534e]/35 bg-[#b4534e]/12 px-3 py-1.5 text-xs text-[#e69e9a] transition hover:bg-[#b4534e]/25"
                            >
                              <UserX className="h-3.5 w-3.5" />
                              Неявка
                            </button>
                          </>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      <ClientCardDrawer
        clientId={activeClientId}
        onClose={() => setActiveClientId(null)}
        onNoteSaved={handleNoteSaved}
      />
    </div>
  );
}
