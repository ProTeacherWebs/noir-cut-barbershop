"use client";

import {
  Calendar,
  CalendarClock,
  Check,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Table2,
  UserX,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  BOOKING_SOURCE_LABELS,
  BOOKING_STATUS_META,
  PAYMENT_STATUS_META,
} from "@/components/admin/admin-types";
import { formatPriceUzs } from "@/config/site";
import { cn } from "@/lib/cn";
import { addDaysToDateIso, formatSalonDateRu, getSalonDateString } from "@/lib/time";

interface BookingItem {
  id: string;
  publicCode: string;
  status: string;
  source: string;
  paymentMethod: string;
  paymentStatus: string;
  date: string;
  time: string;
  endTime: string;
  durationMinutes: number;
  priceUzs: number;
  comment: string | null;
  cancelReason: string | null;
  barber: { id: string; name: string; slug: string; grade: string };
  service: { id: string; name: string; slug: string };
  client: {
    id: string;
    name: string;
    phone: string;
    telegramUsername: string | null;
    telegramChatId: string | null;
  };
}

interface BarberOption {
  id: string;
  name: string;
  slug: string;
  grade: string;
  isActive: boolean;
}

interface ServiceOption {
  id: string;
  name: string;
  slug: string;
  durationMinutes: number;
  priceUzs: number;
}

interface SlotApiResponse {
  isWorkingDay?: boolean;
  closedLabel?: string | null;
  availableTimes?: string[];
}

export function BookingsManager() {
  const today = getSalonDateString();
  const [view, setView] = useState<"table" | "calendar">("table");
  const [fromDate, setFromDate] = useState(addDaysToDateIso(today, -3));
  const [toDate, setToDate] = useState(addDaysToDateIso(today, 7));
  const [barberFilter, setBarberFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [statusCounts, setStatusCounts] = useState<Record<string, number>>({});
  const [barbers, setBarbers] = useState<BarberOption[]>([]);
  const [services, setServices] = useState<ServiceOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  // Create modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [newServiceId, setNewServiceId] = useState("");
  const [newBarberId, setNewBarberId] = useState("");
  const [newDate, setNewDate] = useState(today);
  const [newTime, setNewTime] = useState("");
  const [newClientName, setNewClientName] = useState("");
  const [newClientPhone, setNewClientPhone] = useState("+998");
  const [newComment, setNewComment] = useState("");
  const [createSlots, setCreateSlots] = useState<string[]>([]);
  const [createSlotNotice, setCreateSlotNotice] = useState<string | null>(null);
  const [createSlotsLoading, setCreateSlotsLoading] = useState(false);
  const [createSubmitting, setCreateSubmitting] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Reschedule modal state
  const [rescheduleTarget, setRescheduleTarget] = useState<BookingItem | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState(today);
  const [rescheduleTime, setRescheduleTime] = useState("");
  const [rescheduleSlots, setRescheduleSlots] = useState<string[]>([]);
  const [rescheduleSlotNotice, setRescheduleSlotNotice] = useState<string | null>(null);
  const [rescheduleLoading, setRescheduleLoading] = useState(false);
  const [rescheduleError, setRescheduleError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function run() {
      try {
        const params = new URLSearchParams();
        if (fromDate) params.set("from", fromDate);
        if (toDate) params.set("to", toDate);
        if (barberFilter !== "all") params.set("barberId", barberFilter);
        if (statusFilter !== "all") params.set("status", statusFilter);
        if (sourceFilter !== "all") params.set("source", sourceFilter);
        if (paymentFilter !== "all") params.set("paymentStatus", paymentFilter);
        if (search.trim()) params.set("search", search.trim());

        const res = await fetch(`/api/admin/bookings?${params.toString()}`);
        const data = (await res.json()) as {
          bookings?: BookingItem[];
          statusCounts?: Record<string, number>;
          barbers?: BarberOption[];
          services?: ServiceOption[];
          error?: string;
        };

        if (!active) return;

        if (!res.ok) {
          setError(data.error ?? "Не удалось загрузить записи");
          return;
        }

        setBookings(data.bookings ?? []);
        setStatusCounts(data.statusCounts ?? {});
        const loadedBarbers = data.barbers ?? [];
        const loadedServices = data.services ?? [];
        setBarbers(loadedBarbers);
        setServices(loadedServices);
        setNewBarberId((prev) => prev || loadedBarbers.find((b) => b.isActive)?.id || "");
        setNewServiceId((prev) => prev || loadedServices[0]?.id || "");
        setError(null);
      } catch {
        if (active) setError("Ошибка сети при загрузке записей");
      } finally {
        if (active) setLoading(false);
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, [fromDate, toDate, barberFilter, statusFilter, sourceFilter, paymentFilter, search, reloadTick]);

  // Загрузка слотов для модалки создания записи
  useEffect(() => {
    if (!createOpen || !newBarberId || !newServiceId || !newDate) return;
    let active = true;
    async function run() {
      setCreateSlotsLoading(true);
      setCreateSlotNotice(null);
      try {
        const params = new URLSearchParams({
          barberId: newBarberId,
          serviceId: newServiceId,
          date: newDate,
        });
        const res = await fetch(`/api/slots?${params.toString()}`);
        const data = (await res.json()) as SlotApiResponse;
        if (!active) return;
        const times = data.availableTimes ?? [];
        setCreateSlots(times);
        setNewTime((prev) => (times.includes(prev) ? prev : times[0] ?? ""));
        if (data.isWorkingDay === false) {
          setCreateSlotNotice(data.closedLabel ?? "День закрыт для записи");
        } else if (times.length === 0) {
          setCreateSlotNotice("Нет свободных окон на выбранную дату");
        }
      } catch {
        if (active) setCreateSlotNotice("Не удалось загрузить слоты");
      } finally {
        if (active) setCreateSlotsLoading(false);
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, [createOpen, newBarberId, newServiceId, newDate]);

  // Загрузка слотов для модалки переноса
  useEffect(() => {
    if (!rescheduleTarget || !rescheduleDate) return;
    let active = true;
    async function run() {
      setRescheduleLoading(true);
      setRescheduleSlotNotice(null);
      try {
        const params = new URLSearchParams({
          barberId: rescheduleTarget!.barber.id,
          serviceId: rescheduleTarget!.service.id,
          date: rescheduleDate,
        });
        const res = await fetch(`/api/slots?${params.toString()}`);
        const data = (await res.json()) as SlotApiResponse;
        if (!active) return;
        const times = data.availableTimes ?? [];
        setRescheduleSlots(times);
        setRescheduleTime((prev) => (times.includes(prev) ? prev : times[0] ?? ""));
        if (data.isWorkingDay === false) {
          setRescheduleSlotNotice(data.closedLabel ?? "День закрыт");
        } else if (times.length === 0) {
          setRescheduleSlotNotice("Свободных слотов нет");
        }
      } catch {
        if (active) setRescheduleSlotNotice("Ошибка загрузки слотов");
      } finally {
        if (active) setRescheduleLoading(false);
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, [rescheduleTarget, rescheduleDate]);

  const calendarGroups = useMemo(() => {
    const map = new Map<string, BookingItem[]>();
    for (const b of bookings) {
      const list = map.get(b.date) ?? [];
      list.push(b);
      map.set(b.date, list);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [bookings]);

  function notify(msg: string) {
    setActionMsg(msg);
    window.setTimeout(() => setActionMsg(null), 4000);
  }

  async function handleStatusChange(
    bookingId: string,
    status: "CONFIRMED" | "COMPLETED" | "NO_SHOW",
  ) {
    const res = await fetch(`/api/admin/bookings/${bookingId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "status", status }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(data.error ?? "Не удалось изменить статус");
      return;
    }
    notify(`Статус обновлён: ${BOOKING_STATUS_META[status]?.label ?? status}`);
    setReloadTick((t) => t + 1);
  }

  async function handleCancel(booking: BookingItem) {
    const reason = window.prompt(
      `Причина отмены записи ${booking.publicCode}:`,
      "Отменено администратором",
    );
    if (reason === null) return;

    const res = await fetch(`/api/admin/bookings/${booking.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "cancel", reason }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(data.error ?? "Не удалось отменить запись");
      return;
    }
    notify(`Запись ${booking.publicCode} отменена`);
    setReloadTick((t) => t + 1);
  }

  async function handleCreateSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreateError(null);
    if (!newTime) {
      setCreateError("Выберите доступное время");
      return;
    }
    setCreateSubmitting(true);
    try {
      const res = await fetch("/api/admin/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceId: newServiceId,
          barberId: newBarberId,
          date: newDate,
          time: newTime,
          clientName: newClientName,
          clientPhone: newClientPhone,
          comment: newComment || undefined,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        freshSlots?: SlotApiResponse;
        booking?: { publicCode: string };
      };
      if (!res.ok) {
        setCreateError(data.error ?? "Не удалось создать запись");
        if (data.freshSlots?.availableTimes) {
          setCreateSlots(data.freshSlots.availableTimes);
          setNewTime(data.freshSlots.availableTimes[0] ?? "");
        }
        return;
      }

      setCreateOpen(false);
      setNewClientName("");
      setNewClientPhone("+998");
      setNewComment("");
      notify(`Создана запись ${data.booking?.publicCode ?? ""}`);
      setReloadTick((t) => t + 1);
    } finally {
      setCreateSubmitting(false);
    }
  }

  async function handleRescheduleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!rescheduleTarget || !rescheduleTime) {
      setRescheduleError("Выберите новое время");
      return;
    }
    setRescheduleError(null);
    const res = await fetch(`/api/admin/bookings/${rescheduleTarget.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "reschedule",
        date: rescheduleDate,
        time: rescheduleTime,
      }),
    });
    const data = (await res.json()) as {
      error?: string;
      freshSlots?: SlotApiResponse;
    };
    if (!res.ok) {
      setRescheduleError(data.error ?? "Не удалось перенести запись");
      if (data.freshSlots?.availableTimes) {
        setRescheduleSlots(data.freshSlots.availableTimes);
        setRescheduleTime(data.freshSlots.availableTimes[0] ?? "");
      }
      return;
    }

    notify(`Запись ${rescheduleTarget.publicCode} перенесена на ${rescheduleDate} ${rescheduleTime}`);
    setRescheduleTarget(null);
    setReloadTick((t) => t + 1);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-white/[0.08] pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-brass">
            Операции салона
          </p>
          <h1 className="mt-1.5 font-display text-4xl font-normal text-ivory">
            Управление записями
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-full border border-white/[0.1] bg-surface p-1">
            <button
              type="button"
              onClick={() => setView("table")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs transition",
                view === "table"
                  ? "bg-brass font-medium text-[#080808]"
                  : "text-ash hover:text-ivory",
              )}
            >
              <Table2 className="h-3.5 w-3.5" />
              Таблица
            </button>
            <button
              type="button"
              onClick={() => setView("calendar")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs transition",
                view === "calendar"
                  ? "bg-brass font-medium text-[#080808]"
                  : "text-ash hover:text-ivory",
              )}
            >
              <Calendar className="h-3.5 w-3.5" />
              Календарь
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setReloadTick((t) => t + 1);
            }}
            className="inline-flex items-center gap-2 rounded-full border border-white/[0.12] px-3.5 py-2 text-xs text-stone hover:border-brass hover:text-ivory"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
          </button>

          <button
            type="button"
            onClick={() => {
              setCreateError(null);
              setCreateOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-full bg-brass px-5 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#080808] transition hover:bg-brass-hover"
          >
            <Plus className="h-4 w-4" />
            <span>Создать запись</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-white/[0.08] bg-surface p-4 md:grid-cols-2 xl:grid-cols-6">
        <div className="relative xl:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ash" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Код NC-, имя или телефон…"
            className="w-full rounded-lg border border-white/[0.1] bg-elevated py-2 pl-9 pr-3 text-xs text-ivory placeholder:text-ash/60 focus:border-brass focus:outline-none"
          />
        </div>

        <input
          type="date"
          value={fromDate}
          onChange={(e) => setFromDate(e.target.value)}
          aria-label="С даты"
          className="rounded-lg border border-white/[0.1] bg-elevated px-3 py-2 font-mono text-xs text-ivory focus:border-brass focus:outline-none"
        />
        <input
          type="date"
          value={toDate}
          onChange={(e) => setToDate(e.target.value)}
          aria-label="По дату"
          className="rounded-lg border border-white/[0.1] bg-elevated px-3 py-2 font-mono text-xs text-ivory focus:border-brass focus:outline-none"
        />

        <select
          value={barberFilter}
          onChange={(e) => setBarberFilter(e.target.value)}
          className="rounded-lg border border-white/[0.1] bg-elevated px-3 py-2 text-xs text-ivory focus:border-brass focus:outline-none"
        >
          <option value="all">Все мастера</option>
          {barbers.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-white/[0.1] bg-elevated px-3 py-2 text-xs text-ivory focus:border-brass focus:outline-none"
        >
          <option value="all">Все статусы ({statusCounts.ALL ?? 0})</option>
          <option value="PENDING">Ожидает оплаты ({statusCounts.PENDING ?? 0})</option>
          <option value="CONFIRMED">Подтверждена ({statusCounts.CONFIRMED ?? 0})</option>
          <option value="COMPLETED">Завершена ({statusCounts.COMPLETED ?? 0})</option>
          <option value="CANCELLED">Отменена ({statusCounts.CANCELLED ?? 0})</option>
          <option value="NO_SHOW">Неявка ({statusCounts.NO_SHOW ?? 0})</option>
        </select>

        <select
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value)}
          className="rounded-lg border border-white/[0.1] bg-elevated px-3 py-2 text-xs text-ivory focus:border-brass focus:outline-none"
        >
          <option value="all">Любой источник</option>
          <option value="WEB">Сайт</option>
          <option value="MINI_APP">Mini App</option>
          <option value="BOT_AI">ИИ-бот</option>
          <option value="ADMIN">Админка</option>
        </select>

        <select
          value={paymentFilter}
          onChange={(e) => setPaymentFilter(e.target.value)}
          className="rounded-lg border border-white/[0.1] bg-elevated px-3 py-2 text-xs text-ivory focus:border-brass focus:outline-none"
        >
          <option value="all">Любая оплата</option>
          <option value="NOT_REQUIRED">На месте</option>
          <option value="PENDING">Ожидает оплаты</option>
          <option value="PAID">Оплачено</option>
          <option value="EXPIRED">Истекло</option>
        </select>
      </div>

      {actionMsg ? (
        <div className="rounded-xl border border-[#4e8a6e]/40 bg-[#4e8a6e]/12 px-4 py-3 text-sm text-[#8ccba9]">
          {actionMsg}
        </div>
      ) : null}
      {error ? (
        <div className="rounded-xl border border-[#b4534e]/40 bg-[#b4534e]/10 px-4 py-3 text-sm text-[#e6a4a0]">
          {error}
        </div>
      ) : null}

      {/* Content */}
      {loading ? (
        <div className="flex min-h-[260px] items-center justify-center rounded-2xl border border-white/[0.08] bg-surface">
          <Loader2 className="h-5 w-5 animate-spin text-brass" />
        </div>
      ) : bookings.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.08] bg-surface py-16 text-center text-sm text-ash">
          Записей по выбранным фильтрам не найдено
        </div>
      ) : view === "table" ? (
        <div className="overflow-x-auto rounded-2xl border border-white/[0.08] bg-surface">
          <table className="w-full min-w-[920px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-white/[0.08] font-mono text-[10px] uppercase tracking-[0.16em] text-ash">
                <th className="px-4 py-3.5">Код / Дата</th>
                <th className="px-4 py-3.5">Клиент</th>
                <th className="px-4 py-3.5">Мастер и услуга</th>
                <th className="px-4 py-3.5">Сумма</th>
                <th className="px-4 py-3.5">Источник / Оплата</th>
                <th className="px-4 py-3.5">Статус</th>
                <th className="px-4 py-3.5 text-right">Действия</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {bookings.map((b) => {
                const stMeta = BOOKING_STATUS_META[b.status] ?? BOOKING_STATUS_META.CONFIRMED;
                const payMeta =
                  PAYMENT_STATUS_META[b.paymentStatus] ?? PAYMENT_STATUS_META.NOT_REQUIRED;
                const canModify =
                  b.status !== "CANCELLED" && b.status !== "COMPLETED";

                return (
                  <tr key={b.id} className="transition hover:bg-white/[0.02]">
                    <td className="px-4 py-3.5 font-mono font-tabular">
                      <p className="text-brass">{b.publicCode}</p>
                      <p className="mt-0.5 text-ivory">
                        {formatSalonDateRu(b.date)}
                      </p>
                      <p className="text-ash">
                        {b.time} — {b.endTime}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-ivory">{b.client.name}</p>
                      <p className="mt-0.5 font-mono text-ash">{b.client.phone}</p>
                      {b.comment ? (
                        <p className="mt-1 max-w-[200px] truncate text-[11px] text-stone/80">
                          {b.comment}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-ivory">{b.barber.name}</p>
                      <p className="mt-0.5 text-stone">{b.service.name}</p>
                      <p className="font-mono text-[11px] text-ash">
                        {b.durationMinutes} мин
                      </p>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-ivory font-tabular">
                      {formatPriceUzs(b.priceUzs)}
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="text-stone">
                        {BOOKING_SOURCE_LABELS[b.source] ?? b.source}
                      </p>
                      <p className={cn("mt-0.5 font-mono text-[11px]", payMeta.className)}>
                        {payMeta.label}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={cn(
                          "inline-flex rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em]",
                          stMeta.className,
                        )}
                      >
                        {stMeta.label}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        {canModify ? (
                          <>
                            <button
                              type="button"
                              title="Отметить завершённой"
                              onClick={() => void handleStatusChange(b.id, "COMPLETED")}
                              className="rounded-lg border border-[#4e8a6e]/40 bg-[#4e8a6e]/10 p-1.5 text-[#8ccba9] hover:bg-[#4e8a6e]/25"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Неявка (NO_SHOW)"
                              onClick={() => void handleStatusChange(b.id, "NO_SHOW")}
                              className="rounded-lg border border-[#b4534e]/35 bg-[#b4534e]/10 p-1.5 text-[#e69e9a] hover:bg-[#b4534e]/25"
                            >
                              <UserX className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Перенести запись"
                              onClick={() => {
                                setRescheduleError(null);
                                setRescheduleDate(b.date);
                                setRescheduleTime(b.time);
                                setRescheduleTarget(b);
                              }}
                              className="rounded-lg border border-white/[0.12] p-1.5 text-stone hover:border-brass hover:text-brass"
                            >
                              <CalendarClock className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Отменить"
                              onClick={() => void handleCancel(b)}
                              className="rounded-lg border border-white/[0.12] p-1.5 text-ash hover:border-[#b4534e]/50 hover:text-[#e69e9a]"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </>
                        ) : (
                          <span className="font-mono text-[10px] text-ash">—</span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="space-y-6">
          {calendarGroups.map(([dateIso, items]) => (
            <div
              key={dateIso}
              className="rounded-2xl border border-white/[0.08] bg-surface p-5"
            >
              <div className="mb-4 flex items-center justify-between border-b border-white/[0.06] pb-3">
                <h2 className="font-display text-2xl font-normal text-ivory">
                  {formatSalonDateRu(dateIso)}
                </h2>
                <span className="font-mono text-xs text-ash font-tabular">
                  {dateIso} · {items.length} зап.
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                {items.map((b) => {
                  const stMeta =
                    BOOKING_STATUS_META[b.status] ?? BOOKING_STATUS_META.CONFIRMED;
                  return (
                    <div
                      key={b.id}
                      className="flex flex-col justify-between rounded-xl border border-white/[0.08] bg-elevated/70 p-4"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-sm font-medium text-brass font-tabular">
                            {b.time}–{b.endTime}
                          </span>
                          <span
                            className={cn(
                              "rounded-full border px-2 py-0.5 font-mono text-[10px]",
                              stMeta.className,
                            )}
                          >
                            {stMeta.label}
                          </span>
                        </div>
                        <p className="mt-2.5 text-sm font-medium text-ivory">
                          {b.client.name}
                        </p>
                        <p className="font-mono text-[11px] text-ash">
                          {b.client.phone}
                        </p>
                        <p className="mt-2 text-xs text-stone">
                          {b.barber.name} · {b.service.name}
                        </p>
                      </div>

                      <div className="mt-3 flex items-center justify-between border-t border-white/[0.06] pt-3">
                        <span className="font-mono text-xs text-ivory font-tabular">
                          {formatPriceUzs(b.priceUzs)}
                        </span>
                        {b.status !== "CANCELLED" && b.status !== "COMPLETED" ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleStatusChange(b.id, "COMPLETED")}
                              className="rounded-md bg-[#4e8a6e]/20 px-2 py-1 text-[11px] text-[#8ccba9] hover:bg-[#4e8a6e]/35"
                            >
                              Завершить
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRescheduleDate(b.date);
                                setRescheduleTime(b.time);
                                setRescheduleTarget(b);
                              }}
                              className="rounded-md border border-white/[0.12] px-2 py-1 text-[11px] text-stone hover:border-brass"
                            >
                              Перенести
                            </button>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Booking Modal */}
      {createOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-white/[0.12] bg-surface p-6">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
              <h2 className="font-display text-2xl font-normal text-ivory">
                Новая запись (админка)
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-lg p-1 text-ash hover:text-ivory"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.16em] text-stone">
                    Услуга
                  </label>
                  <select
                    required
                    value={newServiceId}
                    onChange={(e) => setNewServiceId(e.target.value)}
                    className="w-full rounded-lg border border-white/[0.1] bg-elevated px-3 py-2 text-xs text-ivory focus:border-brass focus:outline-none"
                  >
                    {services.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.durationMinutes} мин)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.16em] text-stone">
                    Мастер
                  </label>
                  <select
                    required
                    value={newBarberId}
                    onChange={(e) => setNewBarberId(e.target.value)}
                    className="w-full rounded-lg border border-white/[0.1] bg-elevated px-3 py-2 text-xs text-ivory focus:border-brass focus:outline-none"
                  >
                    {barbers
                      .filter((b) => b.isActive)
                      .map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.16em] text-stone">
                  Дата
                </label>
                <input
                  type="date"
                  required
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                  className="w-full rounded-lg border border-white/[0.1] bg-elevated px-3 py-2 font-mono text-xs text-ivory focus:border-brass focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.16em] text-stone">
                  Свободное время
                </label>
                {createSlotsLoading ? (
                  <p className="font-mono text-xs text-ash">Проверяем слоты…</p>
                ) : createSlots.length === 0 ? (
                  <p className="text-xs text-[#e6ba83]">
                    {createSlotNotice ?? "Свободных слотов нет"}
                  </p>
                ) : (
                  <div className="grid max-h-32 grid-cols-5 gap-1.5 overflow-y-auto pr-1">
                    {createSlots.map((slot) => (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setNewTime(slot)}
                        className={cn(
                          "rounded-lg border py-1.5 font-mono text-xs transition font-tabular",
                          newTime === slot
                            ? "border-brass bg-brass font-medium text-[#080808]"
                            : "border-white/[0.1] bg-elevated text-stone hover:border-brass/60",
                        )}
                      >
                        {slot}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.16em] text-stone">
                    Имя клиента
                  </label>
                  <input
                    required
                    value={newClientName}
                    onChange={(e) => setNewClientName(e.target.value)}
                    placeholder="Например: Рустам"
                    className="w-full rounded-lg border border-white/[0.1] bg-elevated px-3 py-2 text-xs text-ivory focus:border-brass focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.16em] text-stone">
                    Телефон
                  </label>
                  <input
                    required
                    value={newClientPhone}
                    onChange={(e) => setNewClientPhone(e.target.value)}
                    placeholder="+998901234567"
                    className="w-full rounded-lg border border-white/[0.1] bg-elevated px-3 py-2 font-mono text-xs text-ivory focus:border-brass focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.16em] text-stone">
                  Комментарий
                </label>
                <input
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  placeholder="Пожелания клиента (необязательно)"
                  className="w-full rounded-lg border border-white/[0.1] bg-elevated px-3 py-2 text-xs text-ivory focus:border-brass focus:outline-none"
                />
              </div>

              {createError ? (
                <p className="rounded-lg border border-[#b4534e]/40 bg-[#b4534e]/10 px-3 py-2 text-xs text-[#e69e9a]">
                  {createError}
                </p>
              ) : null}

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-full border border-white/[0.12] px-5 py-2 text-xs text-stone hover:text-ivory"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  disabled={createSubmitting || !newTime}
                  className="rounded-full bg-brass px-6 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#080808] hover:bg-brass-hover disabled:opacity-50"
                >
                  {createSubmitting ? "Сохраняем…" : "Записать"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Reschedule Modal */}
      {rescheduleTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-white/[0.12] bg-surface p-6">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
              <div>
                <h2 className="font-display text-2xl font-normal text-ivory">
                  Перенести запись
                </h2>
                <p className="font-mono text-xs text-brass">
                  {rescheduleTarget.publicCode} · {rescheduleTarget.client.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="rounded-lg p-1 text-ash hover:text-ivory"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleRescheduleSubmit} className="mt-5 space-y-4">
              <div>
                <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.16em] text-stone">
                  Новая дата
                </label>
                <input
                  type="date"
                  required
                  value={rescheduleDate}
                  onChange={(e) => setRescheduleDate(e.target.value)}
                  className="w-full rounded-lg border border-white/[0.1] bg-elevated px-3 py-2 font-mono text-xs text-ivory focus:border-brass focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.16em] text-stone">
                  Доступное время ({rescheduleTarget.barber.name})
                </label>
                {rescheduleLoading ? (
                  <p className="font-mono text-xs text-ash">Загрузка слотов…</p>
                ) : rescheduleSlots.length === 0 ? (
                  <p className="text-xs text-[#e6ba83]">
                    {rescheduleSlotNotice ?? "Свободных слотов нет"}
                  </p>
                ) : (
                  <div className="grid max-h-36 grid-cols-4 gap-1.5 overflow-y-auto pr-1">
                    {rescheduleSlots.map((slot) => (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setRescheduleTime(slot)}
                        className={cn(
                          "rounded-lg border py-1.5 font-mono text-xs transition font-tabular",
                          rescheduleTime === slot
                            ? "border-brass bg-brass font-medium text-[#080808]"
                            : "border-white/[0.1] bg-elevated text-stone hover:border-brass/60",
                        )}
                      >
                        {slot}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {rescheduleError ? (
                <p className="rounded-lg border border-[#b4534e]/40 bg-[#b4534e]/10 px-3 py-2 text-xs text-[#e69e9a]">
                  {rescheduleError}
                </p>
              ) : null}

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setRescheduleTarget(null)}
                  className="rounded-full border border-white/[0.12] px-5 py-2 text-xs text-stone hover:text-ivory"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  disabled={!rescheduleTime}
                  className="rounded-full bg-brass px-6 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#080808] hover:bg-brass-hover disabled:opacity-50"
                >
                  Перенести
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
