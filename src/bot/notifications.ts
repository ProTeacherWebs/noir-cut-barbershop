import { NotificationType } from "@prisma/client";
import { Api, type InlineKeyboard } from "grammy";
import {
  buildBookingCancelKeyboard,
  buildReminder24hKeyboard,
  buildReviewRatingKeyboard,
} from "@/bot/keyboards";
import { formatPriceUzs, siteConfig } from "@/config/site";
import { prisma } from "@/lib/prisma";
import { formatSalonDateRu, utcToSalonDateAndTime } from "@/lib/time";

export interface NotifiableBooking {
  id: string;
  publicCode: string;
  startsAt: Date;
  durationMinutes: number;
  priceUzs: number;
  cancelReason?: string | null;
  barber: {
    name: string;
    telegramChatId?: string | null;
  };
  service: {
    name: string;
  };
  client: {
    name: string;
    phone: string;
    telegramChatId?: string | null;
  };
}

let cachedToken = "";
let cachedApi: Api | null = null;

export function getTelegramApi(): Api | null {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim() ?? "";
  if (!token) return null;
  if (!cachedApi || cachedToken !== token) {
    cachedToken = token;
    cachedApi = new Api(token);
  }
  return cachedApi;
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatVisitLine(startsAt: Date): string {
  const { dateIso, time } = utcToSalonDateAndTime(startsAt);
  return `${formatSalonDateRu(dateIso)} в <b>${time}</b>`;
}

async function sendLoggedNotification(params: {
  bookingId: string;
  type: NotificationType;
  chatId: string | null | undefined;
  text: string;
  replyMarkup?: InlineKeyboard;
  allowResend?: boolean;
}): Promise<boolean> {
  if (!params.chatId) return false;
  const api = getTelegramApi();
  if (!api) return false;

  if (!params.allowResend) {
    const existing = await prisma.notificationLog.findUnique({
      where: {
        bookingId_type: {
          bookingId: params.bookingId,
          type: params.type,
        },
      },
      select: { status: true },
    });
    if (existing?.status === "SENT") {
      return false;
    }
  }

  try {
    await api.sendMessage(params.chatId, params.text, {
      parse_mode: "HTML",
      ...(params.replyMarkup ? { reply_markup: params.replyMarkup } : {}),
    });

    await prisma.notificationLog.upsert({
      where: {
        bookingId_type: {
          bookingId: params.bookingId,
          type: params.type,
        },
      },
      update: { status: "SENT", error: null, sentAt: new Date() },
      create: {
        bookingId: params.bookingId,
        type: params.type,
        channel: "TELEGRAM",
        status: "SENT",
      },
    });
    return true;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`[notification] ${params.type} failed:`, message);
    await prisma.notificationLog.upsert({
      where: {
        bookingId_type: {
          bookingId: params.bookingId,
          type: params.type,
        },
      },
      update: {
        status: "FAILED",
        error: message.slice(0, 500),
        sentAt: new Date(),
      },
      create: {
        bookingId: params.bookingId,
        type: params.type,
        channel: "TELEGRAM",
        status: "FAILED",
        error: message.slice(0, 500),
      },
    });
    return false;
  }
}

export async function notifyBookingCreated(booking: NotifiableBooking): Promise<void> {
  const visitLine = formatVisitLine(booking.startsAt);
  const priceLine = formatPriceUzs(booking.priceUzs);

  const clientText = [
    `✅ <b>Запись подтверждена · ${escapeHtml(booking.publicCode)}</b>`,
    ``,
    `✂️ Услуга: <b>${escapeHtml(booking.service.name)}</b>`,
    `👤 Мастер: <b>${escapeHtml(booking.barber.name)}</b>`,
    `📅 Когда: ${visitLine} (${booking.durationMinutes} мин)`,
    `💳 Стоимость: <b>${escapeHtml(priceLine)}</b>`,
    `📍 Адрес: ${escapeHtml(siteConfig.address)}`,
  ].join("\n");

  const barberText = [
    `🆕 <b>Новая запись · ${escapeHtml(booking.publicCode)}</b>`,
    ``,
    `👤 Клиент: <b>${escapeHtml(booking.client.name)}</b> (${escapeHtml(booking.client.phone)})`,
    `✂️ Услуга: <b>${escapeHtml(booking.service.name)}</b>`,
    `📅 Когда: ${visitLine}`,
    `💳 Сумма: ${escapeHtml(priceLine)}`,
  ].join("\n");

  await Promise.all([
    sendLoggedNotification({
      bookingId: booking.id,
      type: NotificationType.BOOKING_CREATED,
      chatId: booking.client.telegramChatId,
      text: clientText,
      replyMarkup: buildBookingCancelKeyboard(booking.id),
    }),
    sendLoggedNotification({
      bookingId: booking.id,
      type: NotificationType.BARBER_NEW_BOOKING,
      chatId: booking.barber.telegramChatId,
      text: barberText,
    }),
  ]);
}

export async function notifyBookingRescheduled(
  booking: NotifiableBooking,
): Promise<void> {
  const visitLine = formatVisitLine(booking.startsAt);

  const clientText = [
    `🔄 <b>Запись перенесена · ${escapeHtml(booking.publicCode)}</b>`,
    ``,
    `✂️ Услуга: <b>${escapeHtml(booking.service.name)}</b>`,
    `👤 Мастер: <b>${escapeHtml(booking.barber.name)}</b>`,
    `📅 Новое время: ${visitLine}`,
  ].join("\n");

  const barberText = [
    `🔄 <b>Перенос записи · ${escapeHtml(booking.publicCode)}</b>`,
    ``,
    `👤 Клиент: <b>${escapeHtml(booking.client.name)}</b>`,
    `✂️ Услуга: ${escapeHtml(booking.service.name)}`,
    `📅 Новое время: ${visitLine}`,
  ].join("\n");

  await Promise.all([
    sendLoggedNotification({
      bookingId: booking.id,
      type: NotificationType.BOOKING_RESCHEDULED,
      chatId: booking.client.telegramChatId,
      text: clientText,
      replyMarkup: buildBookingCancelKeyboard(booking.id),
      allowResend: true,
    }),
    sendLoggedNotification({
      bookingId: booking.id,
      type: NotificationType.BARBER_RESCHEDULED,
      chatId: booking.barber.telegramChatId,
      text: barberText,
      allowResend: true,
    }),
  ]);
}

export async function notifyBookingCancelled(
  booking: NotifiableBooking,
  reason?: string | null,
): Promise<void> {
  const visitLine = formatVisitLine(booking.startsAt);
  const cancelReason = reason || booking.cancelReason || "Отменено";

  const clientText = [
    `❌ <b>Запись отменена · ${escapeHtml(booking.publicCode)}</b>`,
    ``,
    `✂️ ${escapeHtml(booking.service.name)} · ${escapeHtml(booking.barber.name)}`,
    `📅 Было запланировано: ${visitLine}`,
    `Причина: ${escapeHtml(cancelReason)}`,
  ].join("\n");

  const barberText = [
    `❌ <b>Отмена записи · ${escapeHtml(booking.publicCode)}</b>`,
    ``,
    `👤 Клиент: <b>${escapeHtml(booking.client.name)}</b>`,
    `📅 Слот освобождён: ${visitLine}`,
    `Причина: ${escapeHtml(cancelReason)}`,
  ].join("\n");

  await Promise.all([
    sendLoggedNotification({
      bookingId: booking.id,
      type: NotificationType.BOOKING_CANCELLED,
      chatId: booking.client.telegramChatId,
      text: clientText,
    }),
    sendLoggedNotification({
      bookingId: booking.id,
      type: NotificationType.BARBER_CANCELLED,
      chatId: booking.barber.telegramChatId,
      text: barberText,
    }),
  ]);
}

export async function sendReminder24hNotification(
  booking: NotifiableBooking,
): Promise<boolean> {
  const text = [
    `⏰ <b>Напоминание о визите завтра</b>`,
    ``,
    `Код: <b>${escapeHtml(booking.publicCode)}</b>`,
    `✂️ Услуга: <b>${escapeHtml(booking.service.name)}</b>`,
    `👤 Мастер: <b>${escapeHtml(booking.barber.name)}</b>`,
    `📅 Время: ${formatVisitLine(booking.startsAt)}`,
    `📍 ${escapeHtml(siteConfig.address)}`,
    ``,
    `Пожалуйста, подтвердите визит или выберите действие ниже:`,
  ].join("\n");

  return sendLoggedNotification({
    bookingId: booking.id,
    type: NotificationType.REMINDER_24H,
    chatId: booking.client.telegramChatId,
    text,
    replyMarkup: buildReminder24hKeyboard(booking.id),
  });
}

export async function sendReminder1hNotification(
  booking: NotifiableBooking,
): Promise<boolean> {
  const text = [
    `⏳ <b>Ждём вас через 1 час в ${escapeHtml(siteConfig.name)}</b>`,
    ``,
    `✂️ ${escapeHtml(booking.service.name)} · мастер ${escapeHtml(booking.barber.name)}`,
    `📅 Начало: ${formatVisitLine(booking.startsAt)}`,
    `📍 ${escapeHtml(siteConfig.address)}`,
  ].join("\n");

  return sendLoggedNotification({
    bookingId: booking.id,
    type: NotificationType.REMINDER_1H,
    chatId: booking.client.telegramChatId,
    text,
  });
}

export async function sendReviewRequestNotification(
  booking: NotifiableBooking,
): Promise<boolean> {
  const text = [
    `✨ <b>Спасибо за визит в ${escapeHtml(siteConfig.name)}!</b>`,
    ``,
    `Вы были на услуге <b>${escapeHtml(booking.service.name)}</b> у мастера <b>${escapeHtml(booking.barber.name)}</b>.`,
    `Оцените, пожалуйста, качество стрижки и сервиса от 1 до 5:`,
  ].join("\n");

  return sendLoggedNotification({
    bookingId: booking.id,
    type: NotificationType.REVIEW_REQUEST,
    chatId: booking.client.telegramChatId,
    text,
    replyMarkup: buildReviewRatingKeyboard(booking.id),
  });
}

export async function notifyPaymentConfirmed(
  booking: NotifiableBooking,
): Promise<void> {
  const visitLine = formatVisitLine(booking.startsAt);
  const priceLine = formatPriceUzs(booking.priceUzs);

  const clientText = [
    `💳 <b>Оплата через Paycom получена!</b>`,
    ``,
    `Код записи: <b>${escapeHtml(booking.publicCode)}</b>`,
    `✂️ Услуга: <b>${escapeHtml(booking.service.name)}</b>`,
    `👤 Мастер: <b>${escapeHtml(booking.barber.name)}</b>`,
    `📅 Когда: ${visitLine} (${booking.durationMinutes} мин)`,
    `💰 Оплачено: <b>${escapeHtml(priceLine)}</b>`,
    `📍 Адрес: ${escapeHtml(siteConfig.address)}`,
    ``,
    `Статус записи: <b>Подтверждена ✅</b>`,
  ].join("\n");

  const barberText = [
    `💳 <b>Оплаченная запись · ${escapeHtml(booking.publicCode)}</b>`,
    ``,
    `👤 Клиент: <b>${escapeHtml(booking.client.name)}</b> (${escapeHtml(booking.client.phone)})`,
    `✂️ Услуга: <b>${escapeHtml(booking.service.name)}</b>`,
    `📅 Когда: ${visitLine}`,
    `💰 Оплачено через Paycom: <b>${escapeHtml(priceLine)}</b>`,
  ].join("\n");

  await Promise.all([
    sendLoggedNotification({
      bookingId: booking.id,
      type: NotificationType.PAYMENT_CONFIRMED,
      chatId: booking.client.telegramChatId,
      text: clientText,
      replyMarkup: buildBookingCancelKeyboard(booking.id),
    }),
    sendLoggedNotification({
      bookingId: booking.id,
      type: NotificationType.BARBER_NEW_BOOKING,
      chatId: booking.barber.telegramChatId,
      text: barberText,
      allowResend: true,
    }),
  ]);
}
