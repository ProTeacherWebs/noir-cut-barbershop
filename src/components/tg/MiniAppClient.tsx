"use client";

import {
  CalendarCheck2,
  CalendarClock,
  CheckCircle2,
  Clock,
  Loader2,
  Scissors,
  Send,
  Star,
  X,
} from "lucide-react";
import Image from "next/image";
import {
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type FormEvent,
} from "react";
import { BOOKING_STATUS_META } from "@/components/admin/admin-types";
import { formatPriceUzs, siteConfig } from "@/config/site";
import type {
  BarberItem,
  ServiceCategoryItem,
  ServiceItem,
} from "@/data/mock-barbershop";
import { cn } from "@/lib/cn";
import { formatSalonDateRu, getUpcomingSalonDays } from "@/lib/time";

interface TelegramWebAppTheme {
  bg_color?: string;
  secondary_bg_color?: string;
  text_color?: string;
  hint_color?: string;
  button_color?: string;
  button_text_color?: string;
}

interface TelegramWebAppInstance {
  initData?: string;
  initDataUnsafe?: {
    user?: {
      id?: number;
      first_name?: string;
      last_name?: string;
      username?: string;
    };
  };
  themeParams?: TelegramWebAppTheme;
  ready?: () => void;
  expand?: () => void;
  openInvoice?: (url: string, callback?: (status: string) => void) => void;
  HapticFeedback?: {
    impactOccurred?: (style: "light" | "medium" | "heavy") => void;
    notificationOccurred?: (type: "error" | "success" | "warning") => void;
  };
}

declare global {
  interface Window {
    Telegram?: {
      WebApp?: TelegramWebAppInstance;
    };
  }
}

interface TgBookingRecord {
  id: string;
  publicCode: string;
  status: string;
  paymentStatus?: string;
  date: string;
  time: string;
  endTime: string;
  durationMinutes: number;
  priceUzs: number;
  barber: { id: string; name: string; grade: string; avatarUrl: string };
  service: { id: string; name: string };
  canReschedule: boolean;
  canCancel: boolean;
}

interface SlotApiResponse {
  isWorkingDay?: boolean;
  closedLabel?: string | null;
  availableTimes?: string[];
}

interface MiniAppClientProps {
  categories: ServiceCategoryItem[];
  services: ServiceItem[];
  barbers: BarberItem[];
}

const emptySubscribe = () => () => {};

function getTelegramSnapshot(): TelegramWebAppInstance | null {
  if (typeof window === "undefined") return null;
  return window.Telegram?.WebApp ?? null;
}

export function MiniAppClient({
  categories,
  services,
  barbers,
}: MiniAppClientProps) {
  const tg = useSyncExternalStore(
    emptySubscribe,
    getTelegramSnapshot,
    () => null,
  );

  const initData = tg?.initData ?? "";
  const tgUser = tg?.initDataUnsafe?.user ?? null;
  const days = useMemo(() => getUpcomingSalonDays(7), []);

  const [tab, setTab] = useState<"book" | "my">("book");
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);

  const [categorySlug, setCategorySlug] = useState("all");
  const [selectedServiceId, setSelectedServiceId] = useState(
    services[0]?.id ?? "",
  );
  const [selectedBarberId, setSelectedBarberId] = useState(
    barbers[0]?.id ?? "",
  );
  const [selectedDate, setSelectedDate] = useState(days[0]?.iso ?? "");
  const [selectedTime, setSelectedTime] = useState("");
  const [slots, setSlots] = useState<string[]>([]);
  const [slotsNotice, setSlotsNotice] = useState<string | null>(null);
  const [slotsLoading, setSlotsLoading] = useState(false);

  const [clientName, setClientName] = useState(
    tgUser?.first_name
      ? [tgUser.first_name, tgUser.last_name].filter(Boolean).join(" ")
      : "",
  );
  const [clientPhone, setClientPhone] = useState("+998");
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [bookError, setBookError] = useState<string | null>(null);
  const [createdBooking, setCreatedBooking] = useState<{
    publicCode: string;
    linkToken: string;
    date: string;
    time: string;
    barberName: string;
    serviceName: string;
    priceUzs: number;
  } | null>(null);

  // My Bookings tab
  const [myBookings, setMyBookings] = useState<TgBookingRecord[]>([]);
  const [myLoading, setMyLoading] = useState(false);
  const [myError, setMyError] = useState<string | null>(null);
  const [myTick, setMyTick] = useState(0);

  // Reschedule modal
  const [rescheduleTarget, setRescheduleTarget] =
    useState<TgBookingRecord | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState(days[0]?.iso ?? "");
  const [rescheduleTime, setRescheduleTime] = useState("");
  const [rescheduleSlots, setRescheduleSlots] = useState<string[]>([]);
  const [rescheduleLoading, setRescheduleLoading] = useState(false);
  const [rescheduleError, setRescheduleError] = useState<string | null>(null);

  useEffect(() => {
    tg?.ready?.();
    tg?.expand?.();
  }, [tg]);

  const themeVars: CSSProperties = useMemo(() => {
    const tp = tg?.themeParams;
    return {
      ["--tg-bg" as string]: tp?.bg_color || "#080808",
      ["--tg-surface" as string]: tp?.secondary_bg_color || "#0e0e10",
      ["--tg-text" as string]: tp?.text_color || "#f4f1ea",
      ["--tg-hint" as string]: tp?.hint_color || "#9a958c",
      ["--tg-accent" as string]: "#c9a46c",
    };
  }, [tg]);

  const filteredServices = useMemo(() => {
    if (categorySlug === "all") return services;
    return services.filter((s) => s.categorySlug === categorySlug);
  }, [services, categorySlug]);

  const selectedService = services.find((s) => s.id === selectedServiceId) ?? null;
  const selectedBarber = barbers.find((b) => b.id === selectedBarberId) ?? null;

  // Загрузка доступных слотов на шаге 3
  useEffect(() => {
    if (step !== 3 || !selectedBarberId || !selectedServiceId || !selectedDate) {
      return;
    }
    let active = true;
    async function run() {
      setSlotsLoading(true);
      setSlotsNotice(null);
      try {
        const params = new URLSearchParams({
          barberId: selectedBarberId,
          serviceId: selectedServiceId,
          date: selectedDate,
        });
        const res = await fetch(`/api/slots?${params.toString()}`);
        const data = (await res.json()) as SlotApiResponse;
        if (!active) return;
        const nextTimes = data.availableTimes ?? [];
        setSlots(nextTimes);
        setSelectedTime((prev) =>
          nextTimes.includes(prev) ? prev : nextTimes[0] ?? "",
        );
        if (data.isWorkingDay === false) {
          setSlotsNotice(data.closedLabel ?? "День закрыт для записи");
        } else if (nextTimes.length === 0) {
          setSlotsNotice("Свободных окон на эту дату нет — выберите другой день");
        }
      } catch {
        if (active) setSlotsNotice("Не удалось загрузить слоты");
      } finally {
        if (active) setSlotsLoading(false);
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, [step, selectedBarberId, selectedServiceId, selectedDate]);

  // Загрузка «Мои записи»
  useEffect(() => {
    if (tab !== "my" || !initData) return;
    let active = true;
    async function run() {
      setMyLoading(true);
      setMyError(null);
      try {
        const res = await fetch("/api/tg/bookings", {
          headers: { "X-Telegram-Init-Data": initData },
        });
        const data = (await res.json()) as {
          bookings?: TgBookingRecord[];
          error?: string;
        };
        if (!active) return;
        if (!res.ok) {
          setMyError(data.error ?? "Не удалось загрузить ваши записи");
          return;
        }
        setMyBookings(data.bookings ?? []);
      } catch {
        if (active) setMyError("Ошибка соединения");
      } finally {
        if (active) setMyLoading(false);
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, [tab, initData, myTick]);

  // Слоты для модалки переноса
  useEffect(() => {
    if (!rescheduleTarget || !rescheduleDate) return;
    let active = true;
    async function run() {
      setRescheduleLoading(true);
      setRescheduleError(null);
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
        setRescheduleTime((prev) =>
          times.includes(prev) ? prev : times[0] ?? "",
        );
        if (times.length === 0) {
          setRescheduleError(data.closedLabel ?? "На эту дату свободных окон нет");
        }
      } catch {
        if (active) setRescheduleError("Ошибка загрузки слотов");
      } finally {
        if (active) setRescheduleLoading(false);
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, [rescheduleTarget, rescheduleDate]);

  async function handleSubmitBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedService || !selectedBarber || !selectedTime) return;
    setBookError(null);
    setSubmitting(true);
    try {
      const endpoint = initData ? "/api/tg/bookings" : "/api/bookings";
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (initData) headers["X-Telegram-Init-Data"] = initData;

      const res = await fetch(endpoint, {
        method: "POST",
        headers,
        body: JSON.stringify({
          serviceId: selectedService.id,
          barberId: selectedBarber.id,
          date: selectedDate,
          time: selectedTime,
          clientName: clientName.trim(),
          clientPhone: clientPhone.trim(),
          comment: comment.trim() || undefined,
          source: initData ? "MINI_APP" : "WEB",
        }),
      });

      const data = (await res.json()) as {
        error?: string;
        freshSlots?: SlotApiResponse;
        booking?: {
          publicCode: string;
          linkToken: string;
          date: string;
          time: string;
          priceUzs: number;
          barber: { name: string };
          service: { name: string };
        };
      };

      if (!res.ok || !data.booking) {
        tg?.HapticFeedback?.notificationOccurred?.("error");
        setBookError(data.error ?? "Не удалось оформить запись");
        if (res.status === 409 && data.freshSlots?.availableTimes) {
          setSlots(data.freshSlots.availableTimes);
          setSelectedTime(data.freshSlots.availableTimes[0] ?? "");
          setStep(3);
        }
        return;
      }

      tg?.HapticFeedback?.notificationOccurred?.("success");
      setCreatedBooking({
        publicCode: data.booking.publicCode,
        linkToken: data.booking.linkToken,
        date: data.booking.date,
        time: data.booking.time,
        barberName: data.booking.barber.name,
        serviceName: data.booking.service.name,
        priceUzs: data.booking.priceUzs,
      });
      setStep(5);
      setMyTick((t) => t + 1);
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePayBooking(bk: TgBookingRecord) {
    if (!initData) return;
    setMyError(null);
    const res = await fetch(`/api/tg/bookings/${bk.id}/invoice`, {
      method: "POST",
      headers: {
        "X-Telegram-Init-Data": initData,
      },
    });
    const data = (await res.json()) as { invoiceUrl?: string; error?: string };
    if (!res.ok || !data.invoiceUrl) {
      setMyError(data.error ?? "Не удалось открыть оплату Paycom");
      return;
    }
    if (tg?.openInvoice) {
      tg.openInvoice(data.invoiceUrl, (status) => {
        if (status === "paid") {
          tg.HapticFeedback?.notificationOccurred?.("success");
          setMyTick((t) => t + 1);
        }
      });
    } else {
      window.open(data.invoiceUrl, "_blank", "noopener,noreferrer");
    }
  }

  async function handleCancelMyBooking(bk: TgBookingRecord) {
    if (!initData) return;
    if (!window.confirm(`Отменить запись ${bk.publicCode}?`)) return;
    const res = await fetch(`/api/tg/bookings/${bk.id}/cancel`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Telegram-Init-Data": initData,
      },
      body: JSON.stringify({ reason: "Отменено в Telegram Mini App" }),
    });
    if (res.ok) {
      tg?.HapticFeedback?.notificationOccurred?.("success");
      setMyTick((t) => t + 1);
    } else {
      const data = (await res.json()) as { error?: string };
      setMyError(data.error ?? "Не удалось отменить запись");
    }
  }

  async function handleConfirmReschedule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!rescheduleTarget || !rescheduleTime || !initData) return;
    setRescheduleError(null);
    const res = await fetch(
      `/api/tg/bookings/${rescheduleTarget.id}/reschedule`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "X-Telegram-Init-Data": initData,
        },
        body: JSON.stringify({
          date: rescheduleDate,
          time: rescheduleTime,
        }),
      },
    );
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
    tg?.HapticFeedback?.notificationOccurred?.("success");
    setRescheduleTarget(null);
    setMyTick((t) => t + 1);
  }

  return (
    <div
      style={themeVars}
      className="mx-auto flex min-h-screen w-full max-w-md flex-col bg-[var(--tg-bg)] pb-24 text-[var(--tg-text)]"
    >
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[var(--tg-bg)]/95 px-4 py-3.5 backdrop-blur-xl">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-baseline gap-2">
            <span className="font-display text-xl font-medium tracking-[0.12em]">
              {siteConfig.name}
            </span>
            <span className="font-mono text-[10px] tracking-[0.2em] text-brass">
              MINI APP
            </span>
          </div>
          {tgUser?.first_name ? (
            <span className="truncate font-mono text-[11px] text-[var(--tg-hint)]">
              Привет, {tgUser.first_name}
            </span>
          ) : (
            <span className="rounded-full border border-white/[0.1] px-2.5 py-0.5 font-mono text-[10px] text-[var(--tg-hint)]">
              Превью
            </span>
          )}
        </div>
      </header>

      {!initData ? (
        <div className="mx-4 mt-3 rounded-xl border border-brass/25 bg-brass/[0.06] px-3.5 py-2.5 text-[11px] text-stone">
          Режим браузерного превью. Чтобы управлять разделом «Мои записи» и
          получать уведомления, откройте Mini App через{" "}
          <span className="font-mono text-brass">
            @{siteConfig.telegramBotUsername}
          </span>
          .
        </div>
      ) : null}

      <main className="flex-1 px-4 pt-4">
        {tab === "book" ? (
          <div className="space-y-4">
            {/* Step indicator */}
            {step < 5 ? (
              <div className="grid grid-cols-4 gap-1.5">
                {[
                  { id: 1, label: "Услуга" },
                  { id: 2, label: "Мастер" },
                  { id: 3, label: "Время" },
                  { id: 4, label: "Готово" },
                ].map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      if (s.id <= step) setStep(s.id as 1 | 2 | 3 | 4);
                    }}
                    className={cn(
                      "rounded-lg border py-1.5 font-mono text-[10px] uppercase tracking-[0.08em] transition",
                      step === s.id
                        ? "border-brass bg-brass/15 text-brass"
                        : s.id < step
                          ? "border-white/[0.12] bg-[var(--tg-surface)] text-[var(--tg-text)]"
                          : "border-white/[0.06] text-[var(--tg-hint)]",
                    )}
                  >
                    {s.id}. {s.label}
                  </button>
                ))}
              </div>
            ) : null}

            {/* Step 1: Service */}
            {step === 1 ? (
              <div className="space-y-3">
                <h1 className="font-display text-3xl font-normal">
                  Выберите услугу
                </h1>
                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  <button
                    type="button"
                    onClick={() => setCategorySlug("all")}
                    className={cn(
                      "shrink-0 rounded-full px-3.5 py-1.5 text-xs transition",
                      categorySlug === "all"
                        ? "bg-brass font-medium text-[#080808]"
                        : "border border-white/[0.1] bg-[var(--tg-surface)] text-[var(--tg-hint)]",
                    )}
                  >
                    Все
                  </button>
                  {categories.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setCategorySlug(c.slug)}
                      className={cn(
                        "shrink-0 rounded-full px-3.5 py-1.5 text-xs transition",
                        categorySlug === c.slug
                          ? "bg-brass font-medium text-[#080808]"
                          : "border border-white/[0.1] bg-[var(--tg-surface)] text-[var(--tg-hint)]",
                      )}
                    >
                      {c.name}
                    </button>
                  ))}
                </div>

                <div className="space-y-2">
                  {filteredServices.map((srv) => {
                    const active = srv.id === selectedServiceId;
                    return (
                      <button
                        key={srv.id}
                        type="button"
                        onClick={() => {
                          setSelectedServiceId(srv.id);
                          tg?.HapticFeedback?.impactOccurred?.("light");
                          setStep(2);
                        }}
                        className={cn(
                          "flex w-full items-center justify-between gap-3 rounded-2xl border p-4 text-left transition",
                          active
                            ? "border-brass bg-brass/10"
                            : "border-white/[0.08] bg-[var(--tg-surface)] hover:border-white/[0.18]",
                        )}
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium">{srv.name}</p>
                          <p className="mt-0.5 line-clamp-1 text-xs text-[var(--tg-hint)]">
                            {srv.shortNote || srv.description}
                          </p>
                          <p className="mt-1.5 inline-flex items-center gap-1 font-mono text-[11px] text-[var(--tg-hint)]">
                            <Clock className="h-3 w-3 text-brass" />
                            <span>{srv.durationMinutes} мин</span>
                          </p>
                        </div>
                        <span className="shrink-0 font-mono text-xs font-medium text-brass font-tabular">
                          {formatPriceUzs(srv.priceUzs)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {/* Step 2: Barber */}
            {step === 2 ? (
              <div className="space-y-3">
                <h1 className="font-display text-3xl font-normal">
                  Выберите мастера
                </h1>
                <div className="space-y-2.5">
                  {barbers.map((barber) => {
                    const active = barber.id === selectedBarberId;
                    return (
                      <button
                        key={barber.id}
                        type="button"
                        onClick={() => {
                          setSelectedBarberId(barber.id);
                          tg?.HapticFeedback?.impactOccurred?.("light");
                          setStep(3);
                        }}
                        className={cn(
                          "flex w-full items-center gap-3.5 rounded-2xl border p-3.5 text-left transition",
                          active
                            ? "border-brass bg-brass/10"
                            : "border-white/[0.08] bg-[var(--tg-surface)]",
                        )}
                      >
                        <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-white/[0.1] bg-black">
                          <Image
                            src={barber.avatarUrl}
                            alt={barber.name}
                            fill
                            unoptimized
                            className="object-cover"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">
                            {barber.name}
                          </p>
                          <p className="font-mono text-[11px] text-brass">
                            {barber.grade} · {barber.experienceYears} л.
                          </p>
                          <p className="mt-1 flex items-center gap-2 font-mono text-[11px] text-[var(--tg-hint)]">
                            <span className="inline-flex items-center gap-1">
                              <Star className="h-3 w-3 fill-brass text-brass" />
                              {barber.ratingAvg.toFixed(2)}
                            </span>
                            <span>· {barber.nextSlotLabel}</span>
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {/* Step 3: Date & Slots */}
            {step === 3 ? (
              <div className="space-y-4">
                <h1 className="font-display text-3xl font-normal">
                  Дата и время
                </h1>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {days.map((day) => {
                    const active = day.iso === selectedDate;
                    return (
                      <button
                        key={day.iso}
                        type="button"
                        onClick={() => setSelectedDate(day.iso)}
                        className={cn(
                          "flex w-[64px] shrink-0 flex-col items-center rounded-xl border py-2.5 transition",
                          active
                            ? "border-brass bg-brass text-[#080808]"
                            : "border-white/[0.08] bg-[var(--tg-surface)] text-[var(--tg-text)]",
                        )}
                      >
                        <span className="font-mono text-[10px] uppercase">
                          {day.dayName}
                        </span>
                        <span className="mt-0.5 font-mono text-lg font-medium font-tabular">
                          {day.dayNumber}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {bookError ? (
                  <div className="rounded-xl border border-[#b4534e]/40 bg-[#b4534e]/10 px-3.5 py-2.5 text-xs text-[#e69e9a]">
                    {bookError}
                  </div>
                ) : null}

                {slotsLoading ? (
                  <div className="flex min-h-[140px] items-center justify-center rounded-2xl border border-white/[0.08] bg-[var(--tg-surface)]">
                    <Loader2 className="h-5 w-5 animate-spin text-brass" />
                  </div>
                ) : slots.length === 0 ? (
                  <div className="rounded-2xl border border-white/[0.08] bg-[var(--tg-surface)] p-6 text-center text-xs text-[#e6ba83]">
                    {slotsNotice ?? "Свободных окон нет"}
                  </div>
                ) : (
                  <div className="grid grid-cols-4 gap-2">
                    {slots.map((time) => (
                      <button
                        key={time}
                        type="button"
                        onClick={() => {
                          setSelectedTime(time);
                          setBookError(null);
                          tg?.HapticFeedback?.impactOccurred?.("light");
                        }}
                        className={cn(
                          "rounded-xl border py-2.5 font-mono text-xs transition font-tabular",
                          selectedTime === time
                            ? "border-brass bg-brass font-medium text-[#080808]"
                            : "border-white/[0.1] bg-[var(--tg-surface)] text-[var(--tg-text)]",
                        )}
                      >
                        {time}
                      </button>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  disabled={!selectedTime}
                  onClick={() => setStep(4)}
                  className="w-full rounded-full bg-brass py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#080808] disabled:opacity-40"
                >
                  Продолжить · {selectedTime || "выберите время"}
                </button>
              </div>
            ) : null}

            {/* Step 4: Details & Confirm */}
            {step === 4 && selectedService && selectedBarber ? (
              <form onSubmit={handleSubmitBooking} className="space-y-4">
                <h1 className="font-display text-3xl font-normal">
                  Подтверждение
                </h1>
                <div className="space-y-1.5 rounded-2xl border border-white/[0.08] bg-[var(--tg-surface)] p-4 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[var(--tg-hint)]">Услуга</span>
                    <span className="font-medium">{selectedService.name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--tg-hint)]">Мастер</span>
                    <span className="font-medium">{selectedBarber.name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--tg-hint)]">Дата и время</span>
                    <span className="font-mono text-brass font-tabular">
                      {formatSalonDateRu(selectedDate)} · {selectedTime}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-white/[0.08] pt-2">
                    <span className="text-[var(--tg-hint)]">Стоимость</span>
                    <span className="font-mono font-medium font-tabular">
                      {formatPriceUzs(selectedService.priceUzs)}
                    </span>
                  </div>
                </div>

                <div className="space-y-3">
                  <input
                    required
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="Ваше имя"
                    className="w-full rounded-xl border border-white/[0.1] bg-[var(--tg-surface)] px-4 py-3 text-sm focus:border-brass focus:outline-none"
                  />
                  <input
                    required
                    type="tel"
                    value={clientPhone}
                    onChange={(e) => setClientPhone(e.target.value)}
                    placeholder="+998 90 123 45 67"
                    className="w-full rounded-xl border border-white/[0.1] bg-[var(--tg-surface)] px-4 py-3 font-mono text-sm focus:border-brass focus:outline-none"
                  />
                  <input
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Комментарий (необязательно)"
                    className="w-full rounded-xl border border-white/[0.1] bg-[var(--tg-surface)] px-4 py-3 text-sm focus:border-brass focus:outline-none"
                  />
                </div>

                {bookError ? (
                  <p className="rounded-xl border border-[#b4534e]/40 bg-[#b4534e]/10 px-3.5 py-2.5 text-xs text-[#e69e9a]">
                    {bookError}
                  </p>
                ) : null}

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-brass py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#080808] disabled:opacity-50"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Бронируем…</span>
                    </>
                  ) : (
                    <span>Подтвердить запись</span>
                  )}
                </button>
              </form>
            ) : null}

            {/* Step 5: Success */}
            {step === 5 && createdBooking ? (
              <div className="space-y-4 rounded-2xl border border-[#4e8a6e]/40 bg-[var(--tg-surface)] p-6 text-center">
                <CheckCircle2 className="mx-auto h-12 w-12 text-[#8ccba9]" />
                <div>
                  <p className="font-mono text-xs uppercase tracking-[0.2em] text-brass">
                    Код {createdBooking.publicCode}
                  </p>
                  <h2 className="mt-1 font-display text-3xl font-normal">
                    Вы записаны!
                  </h2>
                </div>
                <div className="space-y-1.5 rounded-xl bg-black/30 p-4 text-xs">
                  <p>{createdBooking.serviceName}</p>
                  <p className="text-[var(--tg-hint)]">
                    Мастер: {createdBooking.barberName}
                  </p>
                  <p className="font-mono text-brass font-tabular">
                    {formatSalonDateRu(createdBooking.date)} ·{" "}
                    {createdBooking.time}
                  </p>
                  <p className="font-mono font-tabular">
                    {formatPriceUzs(createdBooking.priceUzs)}
                  </p>
                </div>

                <div className="flex flex-col gap-2.5 pt-2">
                  {!initData ? (
                    <a
                      href={`https://t.me/${siteConfig.telegramBotUsername}?start=booking_${createdBooking.linkToken}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 rounded-full bg-brass py-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#080808]"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>Получать напоминания в Telegram</span>
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setTab("my")}
                      className="w-full rounded-full bg-brass py-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#080808]"
                    >
                      Перейти в «Мои записи»
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setCreatedBooking(null);
                      setStep(1);
                    }}
                    className="w-full rounded-full border border-white/[0.12] py-2.5 text-xs text-[var(--tg-hint)]"
                  >
                    Новая запись
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        ) : (
          <div className="space-y-4">
            <h1 className="font-display text-3xl font-normal">Мои записи</h1>
            {!initData ? (
              <div className="rounded-2xl border border-white/[0.08] bg-[var(--tg-surface)] p-6 text-center text-xs leading-relaxed text-[var(--tg-hint)]">
                Откройте Mini App внутри Telegram-бота{" "}
                <span className="font-mono text-brass">
                  @{siteConfig.telegramBotUsername}
                </span>
                , чтобы видеть свои записи, переносить и отменять их.
              </div>
            ) : myLoading ? (
              <div className="flex min-h-[200px] items-center justify-center rounded-2xl border border-white/[0.08] bg-[var(--tg-surface)]">
                <Loader2 className="h-5 w-5 animate-spin text-brass" />
              </div>
            ) : myError ? (
              <div className="rounded-2xl border border-[#b4534e]/40 bg-[#b4534e]/10 p-4 text-xs text-[#e69e9a]">
                {myError}
              </div>
            ) : myBookings.length === 0 ? (
              <div className="space-y-3 rounded-2xl border border-white/[0.08] bg-[var(--tg-surface)] p-8 text-center">
                <p className="text-sm text-[var(--tg-hint)]">
                  У вас пока нет записей
                </p>
                <button
                  type="button"
                  onClick={() => setTab("book")}
                  className="rounded-full bg-brass px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#080808]"
                >
                  Записаться
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {myBookings.map((bk) => {
                  const meta =
                    BOOKING_STATUS_META[bk.status] ?? BOOKING_STATUS_META.CONFIRMED;
                  return (
                    <div
                      key={bk.id}
                      className="rounded-2xl border border-white/[0.08] bg-[var(--tg-surface)] p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs text-brass">
                          {bk.publicCode}
                        </span>
                        <span
                          className={cn(
                            "rounded-full border px-2 py-0.5 font-mono text-[10px]",
                            meta.className,
                          )}
                        >
                          {meta.label}
                        </span>
                      </div>
                      <p className="mt-2 text-sm font-medium">{bk.service.name}</p>
                      <p className="text-xs text-[var(--tg-hint)]">
                        {bk.barber.name} · {bk.durationMinutes} мин
                      </p>
                      <div className="mt-2 flex items-center justify-between font-mono text-xs font-tabular">
                        <span>
                          {formatSalonDateRu(bk.date)} · {bk.time}
                        </span>
                        <span className="text-brass">
                          {formatPriceUzs(bk.priceUzs)}
                        </span>
                      </div>

                      {bk.status === "PENDING" && bk.paymentStatus !== "PAID" ? (
                        <button
                          type="button"
                          onClick={() => void handlePayBooking(bk)}
                          className="mt-3 w-full rounded-lg bg-brass py-2.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#080808]"
                        >
                          💳 Оплатить через Paycom
                        </button>
                      ) : null}

                      {bk.canReschedule || bk.canCancel ? (
                        <div className="mt-3 flex gap-2 border-t border-white/[0.06] pt-3">
                          {bk.canReschedule ? (
                            <button
                              type="button"
                              onClick={() => {
                                setRescheduleDate(bk.date);
                                setRescheduleTime(bk.time);
                                setRescheduleTarget(bk);
                              }}
                              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/[0.12] py-2 text-xs text-[var(--tg-text)]"
                            >
                              <CalendarClock className="h-3.5 w-3.5 text-brass" />
                              Перенести
                            </button>
                          ) : null}
                          {bk.canCancel ? (
                            <button
                              type="button"
                              onClick={() => void handleCancelMyBooking(bk)}
                              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#b4534e]/35 py-2 text-xs text-[#e69e9a]"
                            >
                              <X className="h-3.5 w-3.5" />
                              Отменить
                            </button>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Bottom tab bar */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-white/[0.08] bg-[var(--tg-bg)]/95 backdrop-blur-xl">
        <div className="mx-auto grid max-w-md grid-cols-2">
          <button
            type="button"
            onClick={() => setTab("book")}
            className={cn(
              "flex flex-col items-center gap-1 py-3 text-[11px] font-medium transition",
              tab === "book" ? "text-brass" : "text-[var(--tg-hint)]",
            )}
          >
            <Scissors className="h-4 w-4" />
            <span>Записаться</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("my")}
            className={cn(
              "flex flex-col items-center gap-1 py-3 text-[11px] font-medium transition",
              tab === "my" ? "text-brass" : "text-[var(--tg-hint)]",
            )}
          >
            <CalendarCheck2 className="h-4 w-4" />
            <span>Мои записи</span>
          </button>
        </div>
      </nav>

      {/* Reschedule modal */}
      {rescheduleTarget ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4">
          <form
            onSubmit={handleConfirmReschedule}
            className="w-full max-w-md space-y-4 rounded-t-3xl border border-white/[0.12] bg-[var(--tg-surface)] p-5 sm:rounded-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-normal">
                Перенести {rescheduleTarget.publicCode}
              </h2>
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="p-1 text-[var(--tg-hint)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex gap-2 overflow-x-auto pb-1">
              {days.map((d) => (
                <button
                  key={d.iso}
                  type="button"
                  onClick={() => setRescheduleDate(d.iso)}
                  className={cn(
                    "flex w-[58px] shrink-0 flex-col items-center rounded-xl border py-2 font-mono text-xs",
                    rescheduleDate === d.iso
                      ? "border-brass bg-brass text-[#080808]"
                      : "border-white/[0.1] bg-black/25",
                  )}
                >
                  <span className="text-[10px]">{d.dayName}</span>
                  <span className="text-base font-medium font-tabular">
                    {d.dayNumber}
                  </span>
                </button>
              ))}
            </div>

            {rescheduleLoading ? (
              <p className="py-4 text-center font-mono text-xs text-[var(--tg-hint)]">
                Загрузка слотов…
              </p>
            ) : (
              <div className="grid max-h-36 grid-cols-4 gap-1.5 overflow-y-auto">
                {rescheduleSlots.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setRescheduleTime(slot)}
                    className={cn(
                      "rounded-lg border py-2 font-mono text-xs font-tabular",
                      rescheduleTime === slot
                        ? "border-brass bg-brass text-[#080808]"
                        : "border-white/[0.1] bg-black/25",
                    )}
                  >
                    {slot}
                  </button>
                ))}
              </div>
            )}

            {rescheduleError ? (
              <p className="text-xs text-[#e69e9a]">{rescheduleError}</p>
            ) : null}

            <button
              type="submit"
              disabled={!rescheduleTime}
              className="w-full rounded-full bg-brass py-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#080808] disabled:opacity-40"
            >
              Подтвердить перенос
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}
