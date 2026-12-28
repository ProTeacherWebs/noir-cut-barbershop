import { BookingStatus, PaymentMethod, PaymentStatus, type Prisma } from "@prisma/client";
import type { Api } from "grammy";
import {
  escapeHtml,
  getTelegramApi,
  notifyPaymentConfirmed,
} from "@/bot/notifications";
import { formatPriceUzs, siteConfig } from "@/config/site";
import { PAYMENT_HOLD_MINUTES } from "@/lib/booking-service";
import { prisma } from "@/lib/prisma";
import { formatSalonDateRu, utcToSalonDateAndTime } from "@/lib/time";

export function isPaycomConfigured(): boolean {
  return Boolean(process.env.PAYCOM_PROVIDER_TOKEN?.trim());
}

export function uzsToTiyin(priceUzs: number): number {
  return Math.max(0, Math.round(priceUzs * 100));
}

export function buildInvoicePayload(bookingId: string): string {
  return `booking:${bookingId}`;
}

export function parseBookingIdFromPayload(payload: string): string | null {
  if (!payload || !payload.startsWith("booking:")) return null;
  const id = payload.slice("booking:".length).trim();
  return id || null;
}

export function validatePreCheckoutBooking(
  booking: {
    status: BookingStatus;
    paymentStatus: PaymentStatus;
    paymentExpiresAt: Date | null;
  } | null,
  now: Date = new Date(),
): { ok: true } | { ok: false; errorMessage: string } {
  if (!booking) {
    return { ok: false, errorMessage: "Запись не найдена или была удалена." };
  }
  if (booking.status === BookingStatus.CANCELLED) {
    return { ok: false, errorMessage: "Эта запись уже отменена. Выберите новый слот." };
  }
  if (booking.status === BookingStatus.COMPLETED) {
    return { ok: false, errorMessage: "Этот визит уже завершён." };
  }
  if (booking.paymentStatus === PaymentStatus.PAID) {
    return { ok: false, errorMessage: "Эта запись уже оплачена." };
  }
  if (
    booking.paymentStatus === PaymentStatus.EXPIRED ||
    (booking.status === BookingStatus.PENDING &&
      booking.paymentExpiresAt &&
      booking.paymentExpiresAt.getTime() <= now.getTime())
  ) {
    return {
      ok: false,
      errorMessage: "Время резерва слота истекло (15 мин). Создайте новую запись.",
    };
  }
  return { ok: true };
}

export function buildBookingSummaryHtml(params: {
  publicCode: string;
  serviceName: string;
  barberName: string;
  date: string;
  time: string;
  durationMinutes: number;
  priceUzs: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  holdMinutes?: number;
}): string {
  const paymentLabel =
    params.paymentStatus === PaymentStatus.PAID
      ? "Оплачено через Paycom ✅"
      : params.paymentMethod === PaymentMethod.PAYCOM_TG
        ? `Ожидает оплаты Paycom (резерв ${params.holdMinutes ?? PAYMENT_HOLD_MINUTES} мин)`
        : "Оплата на месте в салоне";

  const title =
    params.paymentStatus === PaymentStatus.PAID
      ? `✅ <b>Запись оплачена и подтверждена · ${escapeHtml(params.publicCode)}</b>`
      : params.paymentMethod === PaymentMethod.PAYCOM_TG
        ? `🕒 <b>Слот забронирован · ${escapeHtml(params.publicCode)}</b>`
        : `✅ <b>Запись подтверждена · ${escapeHtml(params.publicCode)}</b>`;

  return [
    title,
    ``,
    `✂️ Услуга: <b>${escapeHtml(params.serviceName)}</b>`,
    `👤 Мастер: <b>${escapeHtml(params.barberName)}</b>`,
    `📅 Когда: ${formatSalonDateRu(params.date)} в <b>${escapeHtml(params.time)}</b> (${params.durationMinutes} мин)`,
    `💰 Стоимость: <b>${escapeHtml(formatPriceUzs(params.priceUzs))}</b>`,
    `💳 Оплата: ${escapeHtml(paymentLabel)}`,
    `📍 Адрес: ${escapeHtml(siteConfig.address)}`,
  ].join("\n");
}

function buildInvoiceCopy(booking: {
  publicCode: string;
  startsAt: Date;
  durationMinutes: number;
  service: { name: string };
  barber: { name: string };
}) {
  const { dateIso, time } = utcToSalonDateAndTime(booking.startsAt);
  const title = `${siteConfig.name} · ${booking.publicCode}`.slice(0, 32);
  const description = `${booking.service.name} у мастера ${booking.barber.name}, ${formatSalonDateRu(dateIso)} в ${time} (${booking.durationMinutes} мин)`.slice(0, 255);
  return { title, description };
}

export async function sendPaycomInvoice(
  api: Api,
  chatId: string | number,
  bookingId: string,
): Promise<{ amountTiyin: number; currency: "UZS" }> {
  const providerToken = process.env.PAYCOM_PROVIDER_TOKEN?.trim();
  if (!providerToken) {
    throw new Error("Оплата Paycom ещё не настроена (PAYCOM_PROVIDER_TOKEN)");
  }

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      service: { select: { name: true } },
      barber: { select: { name: true } },
    },
  });

  const check = validatePreCheckoutBooking(booking);
  if (!check.ok) {
    throw new Error(check.errorMessage);
  }
  if (!booking) {
    throw new Error("Запись не найдена");
  }

  const amountTiyin = uzsToTiyin(booking.priceUzs);
  const payload = buildInvoicePayload(booking.id);
  const { title, description } = buildInvoiceCopy(booking);

  await prisma.payment.upsert({
    where: { invoicePayload: payload },
    update: {
      amountTiyin,
      currency: "UZS",
      provider: "PAYCOM",
      status: PaymentStatus.PENDING,
    },
    create: {
      bookingId: booking.id,
      provider: "PAYCOM",
      amountTiyin,
      currency: "UZS",
      status: PaymentStatus.PENDING,
      invoicePayload: payload,
    },
  });

  await api.sendInvoice(
    chatId,
    title,
    description,
    payload,
    "UZS",
    [
      {
        label: booking.service.name.slice(0, 64),
        amount: amountTiyin,
      },
    ],
    {
      provider_token: providerToken,
      start_parameter: `pay_${booking.id}`,
    },
  );

  return { amountTiyin, currency: "UZS" };
}

export async function createPaycomInvoiceLink(
  bookingId: string,
): Promise<{ invoiceUrl: string; amountTiyin: number; currency: "UZS" }> {
  const providerToken = process.env.PAYCOM_PROVIDER_TOKEN?.trim();
  if (!providerToken) {
    throw new Error("Оплата Paycom ещё не настроена (PAYCOM_PROVIDER_TOKEN)");
  }

  const api = getTelegramApi();
  if (!api) {
    throw new Error("Telegram-бот не настроен (TELEGRAM_BOT_TOKEN)");
  }

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      service: { select: { name: true } },
      barber: { select: { name: true } },
    },
  });

  const check = validatePreCheckoutBooking(booking);
  if (!check.ok) {
    throw new Error(check.errorMessage);
  }
  if (!booking) {
    throw new Error("Запись не найдена");
  }

  const amountTiyin = uzsToTiyin(booking.priceUzs);
  const payload = buildInvoicePayload(booking.id);
  const { title, description } = buildInvoiceCopy(booking);

  await prisma.payment.upsert({
    where: { invoicePayload: payload },
    update: {
      amountTiyin,
      currency: "UZS",
      provider: "PAYCOM",
      status: PaymentStatus.PENDING,
    },
    create: {
      bookingId: booking.id,
      provider: "PAYCOM",
      amountTiyin,
      currency: "UZS",
      status: PaymentStatus.PENDING,
      invoicePayload: payload,
    },
  });

  const invoiceUrl = await api.createInvoiceLink(
    title,
    description,
    payload,
    providerToken,
    "UZS",
    [{ label: booking.service.name.slice(0, 64), amount: amountTiyin }],
  );

  return { invoiceUrl, amountTiyin, currency: "UZS" };
}

export async function handlePreCheckoutQuery(
  invoicePayload: string,
  now: Date = new Date(),
): Promise<{ ok: true } | { ok: false; errorMessage: string }> {
  const bookingId = parseBookingIdFromPayload(invoicePayload);
  if (!bookingId) {
    return { ok: false, errorMessage: "Некорректный идентификатор платежа." };
  }

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    select: {
      status: true,
      paymentStatus: true,
      paymentExpiresAt: true,
    },
  });

  return validatePreCheckoutBooking(booking, now);
}

export async function handleSuccessfulPayment(params: {
  invoicePayload: string;
  totalAmount: number;
  currency: string;
  telegramPaymentChargeId: string;
  providerPaymentChargeId: string;
  rawPayload?: unknown;
}) {
  const bookingId = parseBookingIdFromPayload(params.invoicePayload);
  if (!bookingId) {
    throw new Error("Invalid invoice payload");
  }

  const existingByCharge = await prisma.payment.findUnique({
    where: { telegramPaymentChargeId: params.telegramPaymentChargeId },
    include: {
      booking: {
        include: {
          barber: { select: { name: true, telegramChatId: true } },
          service: { select: { name: true } },
          client: { select: { name: true, phone: true, telegramChatId: true } },
        },
      },
    },
  });

  if (existingByCharge?.status === PaymentStatus.PAID) {
    return { alreadyProcessed: true, booking: existingByCharge.booking };
  }

  const paidAt = new Date();
  const updatedBooking = await prisma.$transaction(async (tx) => {
    await tx.payment.upsert({
      where: { invoicePayload: params.invoicePayload },
      update: {
        status: PaymentStatus.PAID,
        amountTiyin: params.totalAmount,
        currency: params.currency,
        telegramPaymentChargeId: params.telegramPaymentChargeId,
        providerPaymentChargeId: params.providerPaymentChargeId,
        rawPayload: (params.rawPayload ?? {}) as Prisma.InputJsonValue,
        paidAt,
      },
      create: {
        bookingId,
        provider: "PAYCOM",
        invoicePayload: params.invoicePayload,
        status: PaymentStatus.PAID,
        amountTiyin: params.totalAmount,
        currency: params.currency,
        telegramPaymentChargeId: params.telegramPaymentChargeId,
        providerPaymentChargeId: params.providerPaymentChargeId,
        rawPayload: (params.rawPayload ?? {}) as Prisma.InputJsonValue,
        paidAt,
      },
    });

    return tx.booking.update({
      where: { id: bookingId },
      data: {
        status: BookingStatus.CONFIRMED,
        paymentStatus: PaymentStatus.PAID,
        paymentExpiresAt: null,
      },
      include: {
        barber: { select: { name: true, telegramChatId: true } },
        service: { select: { name: true } },
        client: { select: { name: true, phone: true, telegramChatId: true } },
      },
    });
  });

  await notifyPaymentConfirmed(updatedBooking).catch((err) => {
    console.error("[notifyPaymentConfirmed]", err);
  });

  return { alreadyProcessed: false, booking: updatedBooking };
}
