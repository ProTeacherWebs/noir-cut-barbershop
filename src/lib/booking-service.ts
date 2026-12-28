import crypto from "node:crypto";
import {
  BookingSource,
  BookingStatus,
  PaymentMethod,
  PaymentStatus,
} from "@prisma/client";
import {
  notifyBookingCancelled,
  notifyBookingCreated,
  notifyBookingRescheduled,
} from "@/bot/notifications";
import { prisma } from "@/lib/prisma";
import {
  findAlternativeOptions,
  getBarberDaySlots,
  resolveBarberAndService,
  type AlternativeOptions,
  type DaySlotsResult,
} from "@/lib/slots";
import { normalizePhone, salonDateTimeToUtc } from "@/lib/time";

export const PAYMENT_HOLD_MINUTES = 15;

export class BookingValidationError extends Error {
  readonly statusCode = 400;
  constructor(message: string) {
    super(message);
    this.name = "BookingValidationError";
  }
}

export class BookingNotFoundError extends Error {
  readonly statusCode = 404;
  constructor(message: string) {
    super(message);
    this.name = "BookingNotFoundError";
  }
}

export class BookingConflictError extends Error {
  readonly statusCode = 409;
  readonly reason: string;
  readonly freshSlots: DaySlotsResult | null;
  readonly alternatives: AlternativeOptions | null;

  constructor(
    message: string,
    options?: {
      reason?: string;
      freshSlots?: DaySlotsResult | null;
      alternatives?: AlternativeOptions | null;
    },
  ) {
    super(message);
    this.name = "BookingConflictError";
    this.reason = options?.reason ?? "SLOT_TAKEN";
    this.freshSlots = options?.freshSlots ?? null;
    this.alternatives = options?.alternatives ?? null;
  }
}

export function isExclusionViolationError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as {
    code?: string;
    message?: string;
    meta?: { code?: string; message?: string };
  };

  if (err.code === "23P01" || err.meta?.code === "23P01") return true;

  const msg = `${err.message ?? ""} ${err.meta?.message ?? ""}`.toLowerCase();
  return (
    msg.includes("booking_no_overlap_active") ||
    msg.includes("exclusion constraint") ||
    msg.includes("23p01")
  );
}

function generatePublicCode(): string {
  const num = crypto.randomInt(1000, 9999);
  const suffix = crypto.randomBytes(1).toString("hex").toUpperCase();
  return `NC-${num}${suffix}`;
}

function generateLinkToken(): string {
  return crypto.randomBytes(12).toString("hex");
}

export async function expireStalePendingBookings(barberId?: string): Promise<number> {
  const now = new Date();
  const result = await prisma.booking.updateMany({
    where: {
      ...(barberId ? { barberId } : {}),
      status: BookingStatus.PENDING,
      paymentExpiresAt: { lt: now },
    },
    data: {
      status: BookingStatus.CANCELLED,
      paymentStatus: PaymentStatus.EXPIRED,
      cancelledAt: now,
      cancelReason: "Истекло время ожидания оплаты",
    },
  });
  return result.count;
}

export interface CreateBookingInput {
  barberId?: string;
  barberSlug?: string;
  serviceId?: string;
  serviceSlug?: string;
  date: string;
  time: string;
  clientName: string;
  clientPhone: string;
  comment?: string;
  paymentMethod?: PaymentMethod;
  source?: BookingSource;
  telegramUserId?: string;
  telegramChatId?: string;
  telegramUsername?: string;
}

export async function createBooking(input: CreateBookingInput) {
  const resolved = await resolveBarberAndService({
    barberId: input.barberId,
    barberSlug: input.barberSlug,
    serviceId: input.serviceId,
    serviceSlug: input.serviceSlug,
  });

  if (!resolved.barber) {
    throw new BookingNotFoundError("Выбранный мастер не найден или неактивен");
  }
  if (!resolved.service) {
    throw new BookingNotFoundError("Выбранная услуга не найдена или неактивна");
  }

  const { barber, service, durationMinutes, priceUzs } = resolved;

  // Освобождаем просроченные неоплаченные hold-брони перед проверкой
  await expireStalePendingBookings(barber.id);

  const daySlots = await getBarberDaySlots({
    barberId: barber.id,
    serviceId: service.id,
    dateIso: input.date,
  });

  if (!daySlots.isWorkingDay) {
    const alternatives = await findAlternativeOptions({
      barberId: barber.id,
      serviceId: service.id,
      dateIso: input.date,
      preferredTime: input.time,
    });
    throw new BookingConflictError(
      daySlots.closedLabel ?? "Мастер недоступен в выбранный день",
      {
        reason: daySlots.closedReason ?? "DAY_CLOSED",
        freshSlots: daySlots,
        alternatives,
      },
    );
  }

  if (!daySlots.availableTimes.includes(input.time)) {
    const alternatives = await findAlternativeOptions({
      barberId: barber.id,
      serviceId: service.id,
      dateIso: input.date,
      preferredTime: input.time,
    });
    throw new BookingConflictError(
      "Выбранное время уже занято или недоступно. Выберите другое окно.",
      {
        reason: "SLOT_UNAVAILABLE",
        freshSlots: daySlots,
        alternatives,
      },
    );
  }

  const normalizedPhone = normalizePhone(input.clientPhone);
  const client = await prisma.client.upsert({
    where: { phone: normalizedPhone },
    update: {
      name: input.clientName.trim(),
      ...(input.telegramUserId ? { telegramUserId: input.telegramUserId } : {}),
      ...(input.telegramChatId ? { telegramChatId: input.telegramChatId } : {}),
      ...(input.telegramUsername
        ? { telegramUsername: input.telegramUsername }
        : {}),
    },
    create: {
      name: input.clientName.trim(),
      phone: normalizedPhone,
      telegramUserId: input.telegramUserId ?? null,
      telegramChatId: input.telegramChatId ?? null,
      telegramUsername: input.telegramUsername ?? null,
    },
  });

  const startsAt = salonDateTimeToUtc(input.date, input.time);
  const endsAt = new Date(startsAt.getTime() + durationMinutes * 60_000);
  const paymentMethod = input.paymentMethod ?? PaymentMethod.ON_SITE;
  const isPaycom = paymentMethod === PaymentMethod.PAYCOM_TG;

  try {
    const booking = await prisma.booking.create({
      data: {
        publicCode: generatePublicCode(),
        linkToken: generateLinkToken(),
        barberId: barber.id,
        serviceId: service.id,
        clientId: client.id,
        startsAt,
        endsAt,
        durationMinutes,
        priceUzs,
        status: isPaycom ? BookingStatus.PENDING : BookingStatus.CONFIRMED,
        source: input.source ?? BookingSource.WEB,
        paymentMethod,
        paymentStatus: isPaycom
          ? PaymentStatus.PENDING
          : PaymentStatus.NOT_REQUIRED,
        paymentExpiresAt: isPaycom
          ? new Date(Date.now() + PAYMENT_HOLD_MINUTES * 60_000)
          : null,
        comment: input.comment?.trim() || null,
      },
      include: {
        barber: { select: { id: true, slug: true, name: true, grade: true, telegramChatId: true } },
        service: { select: { id: true, slug: true, name: true, durationMinutes: true, priceUzs: true } },
        client: { select: { id: true, name: true, phone: true, telegramChatId: true } },
      },
    });

    await notifyBookingCreated(booking).catch((err) => {
      console.error("[notifyBookingCreated]", err);
    });

    return booking;
  } catch (error) {
    if (isExclusionViolationError(error)) {
      const freshSlots = await getBarberDaySlots({
        barberId: barber.id,
        serviceId: service.id,
        dateIso: input.date,
      });
      const alternatives = await findAlternativeOptions({
        barberId: barber.id,
        serviceId: service.id,
        dateIso: input.date,
        preferredTime: input.time,
      });
      throw new BookingConflictError(
        "Этот слот только что заняли. Выберите другое свободное время.",
        {
          reason: "SLOT_TAKEN",
          freshSlots,
          alternatives,
        },
      );
    }
    throw error;
  }
}

export async function rescheduleBooking(params: {
  bookingId: string;
  newDate: string;
  newTime: string;
}) {
  const existing = await prisma.booking.findUnique({
    where: { id: params.bookingId },
  });

  if (!existing) {
    throw new BookingNotFoundError("Запись не найдена");
  }

  if (
    existing.status === BookingStatus.CANCELLED ||
    existing.status === BookingStatus.COMPLETED ||
    existing.status === BookingStatus.NO_SHOW
  ) {
    throw new BookingValidationError(
      "Нельзя перенести завершённую или отменённую запись",
    );
  }

  const daySlots = await getBarberDaySlots({
    barberId: existing.barberId,
    serviceId: existing.serviceId,
    dateIso: params.newDate,
    excludeBookingId: existing.id,
  });

  if (!daySlots.isWorkingDay || !daySlots.availableTimes.includes(params.newTime)) {
    throw new BookingConflictError(
      daySlots.closedLabel ?? "Новое время уже занято или недоступно.",
      {
        reason: daySlots.closedReason ?? "SLOT_UNAVAILABLE",
        freshSlots: daySlots,
      },
    );
  }

  const startsAt = salonDateTimeToUtc(params.newDate, params.newTime);
  const endsAt = new Date(startsAt.getTime() + existing.durationMinutes * 60_000);

  try {
    const updated = await prisma.booking.update({
      where: { id: existing.id },
      data: { startsAt, endsAt },
      include: {
        barber: { select: { id: true, slug: true, name: true, grade: true, telegramChatId: true } },
        service: { select: { id: true, slug: true, name: true, durationMinutes: true, priceUzs: true } },
        client: { select: { id: true, name: true, phone: true, telegramChatId: true } },
      },
    });

    await notifyBookingRescheduled(updated).catch((err) => {
      console.error("[notifyBookingRescheduled]", err);
    });

    return updated;
  } catch (error) {
    if (isExclusionViolationError(error)) {
      const freshSlots = await getBarberDaySlots({
        barberId: existing.barberId,
        serviceId: existing.serviceId,
        dateIso: params.newDate,
        excludeBookingId: existing.id,
      });
      throw new BookingConflictError(
        "Выбранное время только что заняли. Обновили список слотов.",
        { reason: "SLOT_TAKEN", freshSlots },
      );
    }
    throw error;
  }
}

export async function cancelBooking(params: {
  bookingId: string;
  reason?: string;
}) {
  const existing = await prisma.booking.findUnique({
    where: { id: params.bookingId },
  });

  if (!existing) {
    throw new BookingNotFoundError("Запись не найдена");
  }

  if (existing.status === BookingStatus.CANCELLED) {
    return prisma.booking.findUnique({
      where: { id: existing.id },
      include: {
        barber: { select: { id: true, slug: true, name: true, grade: true, telegramChatId: true } },
        service: { select: { id: true, slug: true, name: true, durationMinutes: true, priceUzs: true } },
        client: { select: { id: true, name: true, phone: true, telegramChatId: true } },
      },
    });
  }

  if (existing.status === BookingStatus.COMPLETED) {
    throw new BookingValidationError("Нельзя отменить уже завершённый визит");
  }

  const cancelled = await prisma.booking.update({
    where: { id: existing.id },
    data: {
      status: BookingStatus.CANCELLED,
      cancelledAt: new Date(),
      cancelReason: params.reason?.trim() || "Отменено клиентом",
    },
    include: {
      barber: { select: { id: true, slug: true, name: true, grade: true, telegramChatId: true } },
      service: { select: { id: true, slug: true, name: true, durationMinutes: true, priceUzs: true } },
      client: { select: { id: true, name: true, phone: true, telegramChatId: true } },
    },
  });

  await notifyBookingCancelled(cancelled, params.reason).catch((err) => {
    console.error("[notifyBookingCancelled]", err);
  });

  return cancelled;
}
