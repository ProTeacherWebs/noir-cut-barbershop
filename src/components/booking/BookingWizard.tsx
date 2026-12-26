"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  Calendar,
  Check,
  Clock,
  CreditCard,
  Loader2,
  Send,
  Star,
  User,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { z } from "zod";
import { formatPriceUzs, siteConfig } from "@/config/site";
import {
  getMockUpcomingDays,
  type BarberItem,
  type ServiceCategoryItem,
  type ServiceItem,
} from "@/data/mock-barbershop";
import { cn } from "@/lib/cn";

const clientFormSchema = z.object({
  name: z.string().trim().min(2, "Укажите имя (минимум 2 символа)"),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9\s()-]{9,18}$/, "Введите корректный номер телефона"),
  comment: z.string().max(300, "Комментарий не длиннее 300 символов").optional(),
});

const STEPS = [
  { id: 1, label: "Услуга" },
  { id: 2, label: "Мастер" },
  { id: 3, label: "Дата и время" },
  { id: 4, label: "Контакты" },
  { id: 5, label: "Готово" },
] as const;

type PaymentPreference = "ON_SITE" | "PAYCOM_TG";

interface ApiSlot {
  time: string;
  available: boolean;
  period: "morning" | "day" | "evening";
}

interface SlotsPayload {
  isWorkingDay: boolean;
  closedLabel: string | null;
  durationMinutes: number;
  priceUzs: number;
  slots: ApiSlot[];
  availableTimes: string[];
}

interface BookingWizardProps {
  categories: ServiceCategoryItem[];
  services: ServiceItem[];
  barbers: BarberItem[];
}

export function BookingWizard({
  categories,
  services,
  barbers,
}: BookingWizardProps) {
  const searchParams = useSearchParams();
  const upcomingDays = useMemo(() => getMockUpcomingDays(10), []);

  const findService = useCallback(
    (slug: string) => services.find((s) => s.slug === slug),
    [services],
  );
  const findBarber = useCallback(
    (slug: string) => barbers.find((b) => b.slug === slug),
    [barbers],
  );

  const initialService = findService(searchParams.get("service") ?? "");
  const initialBarber = findBarber(searchParams.get("barber") ?? "");
  const initialDateParam = searchParams.get("date");
  const initialDate =
    upcomingDays.find((d) => d.iso === initialDateParam)?.iso ??
    upcomingDays[0]?.iso ??
    "";
  const initialTime = searchParams.get("time") ?? "";

  const computeInitialStep = () => {
    if (initialService && initialBarber && initialTime) return 4;
    if (initialService && initialBarber) return 3;
    if (initialService) return 2;
    return 1;
  };

  const [step, setStep] = useState<number>(computeInitialStep);
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [selectedServiceSlug, setSelectedServiceSlug] = useState<string>(
    initialService?.slug ?? "",
  );
  const [selectedBarberSlug, setSelectedBarberSlug] = useState<string>(
    initialBarber?.slug ?? "",
  );
  const [selectedDate, setSelectedDate] = useState<string>(initialDate);
  const [selectedTime, setSelectedTime] = useState<string>(initialTime);
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentPreference>("ON_SITE");

  const [slotsData, setSlotsData] = useState<SlotsPayload | null>(null);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotsError, setSlotsError] = useState<string | null>(null);

  const [clientName, setClientName] = useState("");
  const [clientPhone, setClientPhone] = useState("+998 ");
  const [clientComment, setClientComment] = useState("");
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [confirmed, setConfirmed] = useState<{
    publicCode: string;
    linkToken: string;
    priceUzs: number;
    durationMinutes: number;
    barberName: string;
    serviceName: string;
    date: string;
    time: string;
  } | null>(null);

  const selectedService = findService(selectedServiceSlug);
  const isAnyBarber = selectedBarberSlug === "any";
  const selectedBarber = isAnyBarber
    ? barbers[0]
    : findBarber(selectedBarberSlug);
  const effectiveBarberSlug = isAnyBarber
    ? barbers[0]?.slug ?? "timur-alimov"
    : selectedBarberSlug || barbers[0]?.slug || "timur-alimov";

  const filteredServices =
    categoryFilter === "all"
      ? services
      : services.filter((s) => s.categorySlug === categoryFilter);

  const fetchSlots = useCallback(async (barberSlug: string, serviceSlug: string, date: string) => {
    if (!barberSlug || !date) return;
    setSlotsLoading(true);
    setSlotsError(null);
    try {
      const params = new URLSearchParams({
        barberSlug,
        date,
      });
      if (serviceSlug) {
        params.set("serviceSlug", serviceSlug);
      }
      const res = await fetch(`/api/slots?${params.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) {
        setSlotsError(json.error ?? "Не удалось загрузить свободные слоты");
        setSlotsData(null);
      } else {
        setSlotsData(json as SlotsPayload);
      }
    } catch {
      setSlotsError("Ошибка сети при загрузке слотов. Попробуйте снова.");
      setSlotsData(null);
    } finally {
      setSlotsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (step !== 3 || !effectiveBarberSlug || !selectedDate) return;

    const controller = new AbortController();
    const params = new URLSearchParams({
      barberSlug: effectiveBarberSlug,
      date: selectedDate,
    });
    if (selectedServiceSlug) {
      params.set("serviceSlug", selectedServiceSlug);
    }

    fetch(`/api/slots?${params.toString()}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (res) => {
        const json = await res.json();
        if (controller.signal.aborted) return;
        if (!res.ok) {
          setSlotsError(json.error ?? "Не удалось загрузить свободные слоты");
          setSlotsData(null);
        } else {
          setSlotsError(null);
          setSlotsData(json as SlotsPayload);
        }
        setSlotsLoading(false);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        if (controller.signal.aborted) return;
        setSlotsError("Ошибка сети при загрузке слотов. Попробуйте снова.");
        setSlotsData(null);
        setSlotsLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [step, effectiveBarberSlug, selectedServiceSlug, selectedDate]);

  const activeSlots = slotsData?.slots ?? [];
  const morningSlots = activeSlots.filter((s) => s.period === "morning");
  const daySlots = activeSlots.filter((s) => s.period === "day");
  const eveningSlots = activeSlots.filter((s) => s.period === "evening");

  const activeDayMeta = upcomingDays.find((d) => d.iso === selectedDate);
  const displayPriceUzs =
    slotsData?.priceUzs && slotsData.priceUzs > 0
      ? slotsData.priceUzs
      : selectedService?.priceUzs ?? 0;
  const displayDuration =
    slotsData?.durationMinutes && slotsData.durationMinutes > 0
      ? slotsData.durationMinutes
      : selectedService?.durationMinutes ?? 0;

  const handleConfirm = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitError(null);

    const parsed = clientFormSchema.safeParse({
      name: clientName,
      phone: clientPhone,
      comment: clientComment,
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        nextErrors[key] = issue.message;
      }
      setFormErrors(nextErrors);
      return;
    }

    setFormErrors({});
    setSubmitting(true);

    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          barberSlug: effectiveBarberSlug,
          serviceSlug: selectedServiceSlug,
          date: selectedDate,
          time: selectedTime,
          clientName: parsed.data.name,
          clientPhone: parsed.data.phone,
          comment: parsed.data.comment || undefined,
          paymentMethod,
          source: "WEB",
        }),
      });

      const json = await res.json();

      if (res.status === 409) {
        setSubmitError(
          json.error ?? "Этот слот только что заняли. Выберите другое время.",
        );
        if (json.freshSlots) {
          setSlotsData(json.freshSlots as SlotsPayload);
        } else {
          await fetchSlots(effectiveBarberSlug, selectedServiceSlug, selectedDate);
        }
        setSelectedTime("");
        setStep(3);
        return;
      }

      if (!res.ok) {
        setSubmitError(json.error ?? "Не удалось создать запись.");
        return;
      }

      const b = json.booking;
      setConfirmed({
        publicCode: b.publicCode,
        linkToken: b.linkToken,
        priceUzs: b.priceUzs,
        durationMinutes: b.durationMinutes,
        barberName: b.barber.name,
        serviceName: b.service.name,
        date: b.date,
        time: b.time,
      });
      setStep(5);
    } catch {
      setSubmitError("Ошибка соединения с сервером. Попробуйте ещё раз.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setConfirmed(null);
    setSelectedServiceSlug("");
    setSelectedBarberSlug("");
    setSelectedTime("");
    setSlotsData(null);
    setClientName("");
    setClientPhone("+998 ");
    setClientComment("");
    setFormErrors({});
    setSubmitError(null);
    setStep(1);
  };

  const canJumpToStep = (target: number) => {
    if (step === 5) return false;
    if (target === 1) return true;
    if (target === 2) return Boolean(selectedService);
    if (target === 3) return Boolean(selectedService && selectedBarberSlug);
    if (target === 4)
      return Boolean(selectedService && selectedBarberSlug && selectedTime);
    return false;
  };

  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
      {/* Левая колонка: шаги */}
      <div className="lg:col-span-8">
        <ol className="mb-10 flex flex-wrap items-center gap-2 border-b border-white/[0.09] pb-6 sm:gap-3">
          {STEPS.map((item) => {
            const isActive = item.id === step;
            const isDone = item.id < step;
            const clickable = canJumpToStep(item.id);
            return (
              <li key={item.id}>
                <button
                  type="button"
                  disabled={!clickable}
                  onClick={() => clickable && setStep(item.id)}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-full border px-3.5 py-2 font-mono text-[10px] uppercase tracking-[0.16em] transition",
                    isActive
                      ? "border-brass bg-brass text-[#080808] font-semibold"
                      : isDone
                        ? "border-brass/50 bg-brass/10 text-brass hover:bg-brass/20"
                        : "border-white/[0.1] text-ash",
                    clickable ? "cursor-pointer" : "cursor-default",
                  )}
                >
                  {isDone ? (
                    <Check className="h-3 w-3" />
                  ) : (
                    <span className="font-tabular">0{item.id}</span>
                  )}
                  <span className="hidden sm:inline">{item.label}</span>
                </button>
              </li>
            );
          })}
        </ol>

        {submitError && step === 3 ? (
          <div className="mb-6 flex items-start gap-3 border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <p>{submitError}</p>
          </div>
        ) : null}

        <AnimatePresence mode="wait">
          {/* Шаг 1: Выбор услуги */}
          {step === 1 ? (
            <motion.div
              key="step-1"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.28 }}
            >
              <h2 className="font-display text-3xl text-ivory sm:text-4xl">
                Выберите <span className="italic text-brass">услугу</span>
              </h2>

              <div className="mt-6 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setCategoryFilter("all")}
                  className={cn(
                    "rounded-full border px-4 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] transition",
                    categoryFilter === "all"
                      ? "border-brass bg-brass/15 text-ivory"
                      : "border-white/[0.12] text-ash hover:text-ivory",
                  )}
                >
                  Все
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryFilter(cat.slug)}
                    className={cn(
                      "rounded-full border px-4 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] transition",
                      categoryFilter === cat.slug
                        ? "border-brass bg-brass/15 text-ivory"
                        : "border-white/[0.12] text-ash hover:text-ivory",
                    )}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>

              <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {filteredServices.map((service) => {
                  const isSelected = service.slug === selectedServiceSlug;
                  return (
                    <button
                      key={service.id}
                      type="button"
                      onClick={() => {
                        setSelectedServiceSlug(service.slug);
                        setSlotsData(null);
                        setStep(2);
                      }}
                      className={cn(
                        "group flex flex-col justify-between border p-5 text-left transition duration-300",
                        isSelected
                          ? "border-brass bg-brass/10"
                          : "border-white/[0.09] bg-surface hover:border-brass/50 hover:bg-elevated",
                      )}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <h3 className="font-display text-2xl text-ivory group-hover:text-brass">
                            {service.name}
                          </h3>
                          {isSelected ? (
                            <Check className="h-4 w-4 shrink-0 text-brass" />
                          ) : null}
                        </div>
                        <p className="mt-1.5 text-xs text-ash">
                          {service.shortNote}
                        </p>
                      </div>

                      <div className="mt-5 flex items-center justify-between border-t border-white/[0.07] pt-3 font-mono text-xs font-tabular">
                        <span className="inline-flex items-center gap-1 text-ash">
                          <Clock className="h-3.5 w-3.5 text-brass" />
                          {service.durationMinutes} мин
                        </span>
                        <span className="text-ivory">
                          {formatPriceUzs(service.priceUzs)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          ) : null}

          {/* Шаг 2: Выбор мастера */}
          {step === 2 ? (
            <motion.div
              key="step-2"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.28 }}
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-3xl text-ivory sm:text-4xl">
                  Выберите <span className="italic text-brass">мастера</span>
                </h2>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.16em] text-ash transition hover:text-ivory"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Назад
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelectedBarberSlug("any");
                  setSelectedTime("");
                  setStep(3);
                }}
                className={cn(
                  "mt-6 flex w-full items-center justify-between border p-5 text-left transition",
                  isAnyBarber
                    ? "border-brass bg-brass/10"
                    : "border-dashed border-white/[0.18] bg-surface hover:border-brass/60",
                )}
              >
                <div className="flex items-center gap-4">
                  <span className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-brass/50 bg-brass/10 text-brass">
                    <User className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="font-display text-2xl text-ivory">
                      Любой свободный мастер
                    </p>
                    <p className="text-xs text-ash">
                      Подберём ближайшего доступного барбера
                    </p>
                  </div>
                </div>
                <ArrowUpRight className="h-4 w-4 text-brass" />
              </button>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {barbers.map((barber) => {
                  const isSelected = selectedBarberSlug === barber.slug;
                  return (
                    <button
                      key={barber.id}
                      type="button"
                      onClick={() => {
                        setSelectedBarberSlug(barber.slug);
                        setSelectedTime("");
                        setSubmitError(null);
                        setStep(3);
                      }}
                      className={cn(
                        "flex items-center gap-4 border p-4 text-left transition",
                        isSelected
                          ? "border-brass bg-brass/10"
                          : "border-white/[0.09] bg-surface hover:border-brass/50 hover:bg-elevated",
                      )}
                    >
                      <div className="relative h-20 w-16 shrink-0 overflow-hidden bg-elevated">
                        <Image
                          src={barber.avatarUrl}
                          alt={barber.name}
                          fill
                          sizes="64px"
                          className="object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="truncate font-display text-xl text-ivory">
                            {barber.name}
                          </h3>
                          <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[10px] text-brass font-tabular">
                            <Star className="h-3 w-3 fill-brass" />
                            {barber.ratingAvg.toFixed(2)}
                          </span>
                        </div>
                        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash">
                          {barber.grade} · {barber.experienceYears} лет
                        </p>
                        <p className="mt-2 font-mono text-[10px] text-stone font-tabular">
                          {barber.nextSlotLabel}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          ) : null}

          {/* Шаг 3: Дата и реальные свободные слоты */}
          {step === 3 ? (
            <motion.div
              key="step-3"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.28 }}
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-3xl text-ivory sm:text-4xl">
                  Дата и <span className="italic text-brass">время</span>
                </h2>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.16em] text-ash transition hover:text-ivory"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Назад
                </button>
              </div>

              <div className="mt-6 flex gap-2.5 overflow-x-auto pb-2">
                {upcomingDays.map((day) => {
                  const isActive = day.iso === selectedDate;
                  return (
                    <button
                      key={day.iso}
                      type="button"
                      onClick={() => {
                        setSelectedDate(day.iso);
                        setSelectedTime("");
                        setSubmitError(null);
                      }}
                      className={cn(
                        "flex min-w-[92px] shrink-0 flex-col items-center border px-4 py-3 transition",
                        isActive
                          ? "border-brass bg-brass text-[#080808]"
                          : "border-white/[0.1] bg-surface text-ivory hover:border-brass/60",
                      )}
                    >
                      <span
                        className={cn(
                          "font-mono text-[10px] uppercase tracking-[0.16em]",
                          isActive ? "text-[#080808]/80" : "text-ash",
                        )}
                      >
                        {day.dayName}
                      </span>
                      <span className="mt-1 font-mono text-xl font-medium font-tabular">
                        {day.dayNumber}
                      </span>
                      <span
                        className={cn(
                          "font-mono text-[10px]",
                          isActive ? "text-[#080808]/80" : "text-stone",
                        )}
                      >
                        {day.monthShort}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-8">
                {slotsLoading ? (
                  <div className="flex items-center justify-center gap-3 border border-white/[0.08] bg-surface py-16 text-sm text-ash">
                    <Loader2 className="h-4 w-4 animate-spin text-brass" />
                    <span>Рассчитываем свободные окна...</span>
                  </div>
                ) : slotsError ? (
                  <div className="border border-red-500/30 bg-red-500/10 p-6 text-sm text-red-200">
                    {slotsError}
                  </div>
                ) : slotsData && !slotsData.isWorkingDay ? (
                  <div className="border border-white/[0.1] bg-surface p-8 text-center">
                    <p className="font-display text-2xl text-ivory">
                      {slotsData.closedLabel ?? "В этот день мастер не работает"}
                    </p>
                    <p className="mt-2 text-sm text-ash">
                      Выберите другую дату выше или вернитесь и выберите другого
                      мастера.
                    </p>
                  </div>
                ) : activeSlots.length === 0 ? (
                  <div className="border border-white/[0.1] bg-surface p-8 text-center">
                    <p className="font-display text-2xl text-ivory">
                      Свободных окон не осталось
                    </p>
                    <p className="mt-2 text-sm text-ash">
                      Попробуйте выбрать соседнюю дату или другого мастера.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {[
                      { title: "Утро", items: morningSlots },
                      { title: "День", items: daySlots },
                      { title: "Вечер", items: eveningSlots },
                    ]
                      .filter((g) => g.items.length > 0)
                      .map((group) => (
                        <div key={group.title}>
                          <p className="mb-3 font-mono text-[10px] uppercase tracking-[0.2em] text-ash">
                            {group.title}
                          </p>
                          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5">
                            {group.items.map((slot) => {
                              const isSelected = selectedTime === slot.time;
                              return (
                                <button
                                  key={slot.time}
                                  type="button"
                                  disabled={!slot.available}
                                  onClick={() => {
                                    setSelectedTime(slot.time);
                                    setSubmitError(null);
                                    setStep(4);
                                  }}
                                  className={cn(
                                    "border py-3 font-mono text-xs transition font-tabular",
                                    !slot.available
                                      ? "cursor-not-allowed border-white/[0.05] bg-surface/40 text-white/25 line-through"
                                      : isSelected
                                        ? "border-brass bg-brass text-[#080808] font-semibold"
                                        : "border-white/[0.12] bg-surface text-ivory hover:border-brass hover:text-brass",
                                  )}
                                >
                                  {slot.time}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </motion.div>
          ) : null}

          {/* Шаг 4: Данные клиента и реальное создание брони */}
          {step === 4 ? (
            <motion.form
              key="step-4"
              onSubmit={handleConfirm}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.28 }}
              className="space-y-6"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-3xl text-ivory sm:text-4xl">
                  Ваши <span className="italic text-brass">данные</span>
                </h2>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.16em] text-ash transition hover:text-ivory"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Назад
                </button>
              </div>

              {submitError ? (
                <div className="flex items-start gap-3 border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-200">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                  <p>{submitError}</p>
                </div>
              ) : null}

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-2 block font-mono text-[10px] uppercase tracking-[0.2em] text-ash">
                    Имя *
                  </span>
                  <input
                    type="text"
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="Например, Александр"
                    className="w-full border border-white/[0.14] bg-surface px-4 py-3.5 text-sm text-ivory placeholder:text-ash/60 focus:border-brass focus:outline-none"
                  />
                  {formErrors.name ? (
                    <span className="mt-1.5 block text-xs text-red-400">
                      {formErrors.name}
                    </span>
                  ) : null}
                </label>

                <label className="block">
                  <span className="mb-2 block font-mono text-[10px] uppercase tracking-[0.2em] text-ash">
                    Телефон *
                  </span>
                  <input
                    type="tel"
                    value={clientPhone}
                    onChange={(e) => setClientPhone(e.target.value)}
                    placeholder="+998 90 123 45 67"
                    className="w-full border border-white/[0.14] bg-surface px-4 py-3.5 font-mono text-sm text-ivory placeholder:text-ash/60 focus:border-brass focus:outline-none"
                  />
                  {formErrors.phone ? (
                    <span className="mt-1.5 block text-xs text-red-400">
                      {formErrors.phone}
                    </span>
                  ) : null}
                </label>
              </div>

              <label className="block">
                <span className="mb-2 block font-mono text-[10px] uppercase tracking-[0.2em] text-ash">
                  Комментарий для мастера (необязательно)
                </span>
                <textarea
                  rows={3}
                  value={clientComment}
                  onChange={(e) => setClientComment(e.target.value)}
                  placeholder="Пожелания по стрижке, напитку или удобному времени"
                  className="w-full resize-none border border-white/[0.14] bg-surface px-4 py-3 text-sm text-ivory placeholder:text-ash/60 focus:border-brass focus:outline-none"
                />
                {formErrors.comment ? (
                  <span className="mt-1.5 block text-xs text-red-400">
                    {formErrors.comment}
                  </span>
                ) : null}
              </label>

              <div>
                <span className="mb-3 block font-mono text-[10px] uppercase tracking-[0.2em] text-ash">
                  Способ оплаты
                </span>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("ON_SITE")}
                    className={cn(
                      "flex items-center gap-3 border p-4 text-left transition",
                      paymentMethod === "ON_SITE"
                        ? "border-brass bg-brass/10 text-ivory"
                        : "border-white/[0.12] bg-surface text-stone hover:border-white/30",
                    )}
                  >
                    <Clock className="h-4 w-4 text-brass" />
                    <div>
                      <p className="text-sm font-medium">Оплата в салоне</p>
                      <p className="text-[11px] text-ash">Картой или наличными</p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("PAYCOM_TG")}
                    className={cn(
                      "flex items-center gap-3 border p-4 text-left transition",
                      paymentMethod === "PAYCOM_TG"
                        ? "border-brass bg-brass/10 text-ivory"
                        : "border-white/[0.12] bg-surface text-stone hover:border-white/30",
                    )}
                  >
                    <CreditCard className="h-4 w-4 text-brass" />
                    <div>
                      <p className="text-sm font-medium">Paycom в Telegram</p>
                      <p className="text-[11px] text-ash">
                        Hold слота 15 мин, счёт в боте
                      </p>
                    </div>
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="group inline-flex w-full items-center justify-center gap-2 rounded-full bg-brass px-8 py-4 text-xs font-semibold uppercase tracking-[0.18em] text-[#080808] transition hover:bg-brass-hover disabled:opacity-60 sm:w-auto"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Бронируем слот...</span>
                  </>
                ) : (
                  <>
                    <span>Подтвердить запись</span>
                    <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                  </>
                )}
              </button>
            </motion.form>
          ) : null}

          {/* Шаг 5: Экран подтверждения */}
          {step === 5 && confirmed ? (
            <motion.div
              key="step-5"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.35 }}
              className="border border-brass/50 bg-surface p-8 sm:p-12"
            >
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-emerald-400/50 bg-emerald-500/10 text-emerald-400">
                <Check className="h-6 w-6" />
              </div>

              <p className="mt-6 font-mono text-[11px] uppercase tracking-[0.24em] text-brass">
                Запись подтверждена · {confirmed.publicCode}
              </p>
              <h2 className="mt-2 font-display text-4xl text-ivory sm:text-5xl">
                Ждём вас в{" "}
                <span className="italic text-brass">{siteConfig.name}</span>
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-stone">
                Слот закреплён в базе данных с защитой от двойного бронирования.
                Нажмите кнопку ниже, чтобы получать напоминания за 24 часа и за
                1 час до визита в Telegram-боте
                {paymentMethod === "PAYCOM_TG"
                  ? " и завершить оплату через Paycom (слот удерживается 15 минут)."
                  : "."}
              </p>

              <div className="mt-8 grid grid-cols-1 gap-4 border-y border-white/[0.08] py-6 text-sm sm:grid-cols-2">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-ash">
                    Услуга
                  </span>
                  <p className="mt-1 text-ivory">{confirmed.serviceName}</p>
                </div>
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-ash">
                    Мастер
                  </span>
                  <p className="mt-1 text-ivory">{confirmed.barberName}</p>
                </div>
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-ash">
                    Дата и время
                  </span>
                  <p className="mt-1 font-mono text-ivory font-tabular">
                    {activeDayMeta?.label ?? confirmed.date} · {confirmed.time}
                  </p>
                </div>
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-ash">
                    Стоимость
                  </span>
                  <p className="mt-1 font-mono text-brass font-tabular">
                    {formatPriceUzs(confirmed.priceUzs)} ·{" "}
                    {confirmed.durationMinutes} мин
                  </p>
                </div>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <a
                  href={`https://t.me/${siteConfig.telegramBotUsername}?start=booking_${confirmed.linkToken}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-full bg-brass px-7 py-4 text-xs font-semibold uppercase tracking-[0.18em] text-[#080808] transition hover:bg-brass-hover"
                >
                  <Send className="h-4 w-4" />
                  <span>Получать напоминания в Telegram</span>
                </a>
                <button
                  type="button"
                  onClick={handleReset}
                  className="rounded-full border border-white/[0.16] px-6 py-4 text-xs font-medium uppercase tracking-[0.18em] text-ivory transition hover:border-brass hover:text-brass"
                >
                  Новая запись
                </button>
                <Link
                  href="/"
                  className="font-mono text-xs uppercase tracking-[0.18em] text-ash transition hover:text-ivory"
                >
                  На главную
                </Link>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>

      {/* Правая липкая сводка визита */}
      <aside className="lg:col-span-4">
        <div className="sticky top-28 border border-white/[0.1] bg-surface p-7">
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-brass">
            Детали визита
          </p>

          <dl className="mt-6 space-y-5 text-sm">
            <div className="border-b border-white/[0.08] pb-4">
              <dt className="font-mono text-[10px] uppercase tracking-[0.18em] text-ash">
                Услуга
              </dt>
              <dd className="mt-1.5 text-ivory">
                {selectedService ? selectedService.name : "Пока не выбрана"}
              </dd>
              {displayDuration > 0 ? (
                <p className="mt-1 font-mono text-xs text-stone font-tabular">
                  {displayDuration} мин
                </p>
              ) : null}
            </div>

            <div className="border-b border-white/[0.08] pb-4">
              <dt className="font-mono text-[10px] uppercase tracking-[0.18em] text-ash">
                Мастер
              </dt>
              <dd className="mt-1.5 text-ivory">
                {!selectedBarberSlug
                  ? "Пока не выбран"
                  : isAnyBarber
                    ? `Любой мастер (${selectedBarber?.name})`
                    : selectedBarber?.name}
              </dd>
            </div>

            <div className="border-b border-white/[0.08] pb-4">
              <dt className="font-mono text-[10px] uppercase tracking-[0.18em] text-ash">
                Дата и время
              </dt>
              <dd className="mt-1.5 inline-flex items-center gap-2 font-mono text-ivory font-tabular">
                <Calendar className="h-3.5 w-3.5 text-brass" />
                {selectedTime
                  ? `${activeDayMeta?.label ?? selectedDate} · ${selectedTime}`
                  : "Пока не выбрано"}
              </dd>
            </div>

            <div className="flex items-baseline justify-between pt-2">
              <dt className="font-mono text-[11px] uppercase tracking-[0.2em] text-ash">
                Итого
              </dt>
              <dd className="font-mono text-xl text-brass font-tabular">
                {displayPriceUzs > 0 ? formatPriceUzs(displayPriceUzs) : "—"}
              </dd>
            </div>
          </dl>

          <p className="mt-6 border-t border-white/[0.08] pt-5 text-xs leading-relaxed text-ash">
            {siteConfig.address} · бесплатная отмена или перенос минимум за 2
            часа до начала визита.
          </p>
        </div>
      </aside>
    </div>
  );
}
