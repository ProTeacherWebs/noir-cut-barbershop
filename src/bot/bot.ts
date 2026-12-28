import { BookingStatus } from "@prisma/client";
import { Bot, type Context } from "grammy";
import { handleAiAlternativePick, runAiBookingTurn } from "@/bot/ai-agent";
import {
  MENU_LABELS,
  buildAiAlternativesKeyboard,
  buildBookingCancelKeyboard,
  buildMainMenuKeyboard,
  buildOpenMiniAppInlineKeyboard,
  buildPaycomBookingKeyboard,
  buildSkipReviewCommentKeyboard,
} from "@/bot/keyboards";
import { escapeHtml } from "@/bot/notifications";
import {
  buildBookingSummaryHtml,
  handlePreCheckoutQuery,
  handleSuccessfulPayment,
  isPaycomConfigured,
  sendPaycomInvoice,
} from "@/bot/payments";
import { getBotSession, setBotSessionMode } from "@/bot/session-store";
import { formatPriceUzs, siteConfig } from "@/config/site";
import { cancelBooking } from "@/lib/booking-service";
import { prisma } from "@/lib/prisma";
import { formatSalonDateRu, utcToSalonDateAndTime } from "@/lib/time";

let cachedToken = "";
let cachedBot: Bot | null = null;

async function recalculateBarberRating(barberId: string) {
  const aggregate = await prisma.review.aggregate({
    where: { barberId, isPublished: true },
    _avg: { rating: true },
    _count: { id: true },
  });

  await prisma.barber.update({
    where: { id: barberId },
    data: {
      ratingAvg: aggregate._avg.rating
        ? Math.round(aggregate._avg.rating * 100) / 100
        : 5.0,
      reviewsCount: aggregate._count.id,
    },
  });
}

async function linkTelegramToClient(params: {
  clientId: string;
  telegramChatId: string;
  telegramUserId: string;
  telegramUsername: string | null;
}) {
  await prisma.$transaction(async (tx) => {
    await tx.client.updateMany({
      where: {
        id: { not: params.clientId },
        OR: [
          { telegramChatId: params.telegramChatId },
          { telegramUserId: params.telegramUserId },
        ],
      },
      data: {
        telegramChatId: null,
        telegramUserId: null,
      },
    });

    await tx.client.update({
      where: { id: params.clientId },
      data: {
        telegramChatId: params.telegramChatId,
        telegramUserId: params.telegramUserId,
        ...(params.telegramUsername
          ? { telegramUsername: params.telegramUsername }
          : {}),
      },
    });
  });
}

async function sendAiResult(ctx: Context, result: Awaited<ReturnType<typeof runAiBookingTurn>>) {
  if (result.createdBooking) {
    const bk = result.createdBooking;
    const isPaycomHold = bk.paymentMethod === "PAYCOM_TG" && isPaycomConfigured();
    await ctx.reply(result.replyText, {
      parse_mode: "HTML",
      reply_markup: isPaycomHold
        ? buildPaycomBookingKeyboard(bk.id)
        : buildBookingCancelKeyboard(bk.id),
    });

    if (isPaycomHold && ctx.chat) {
      await sendPaycomInvoice(ctx.api, ctx.chat.id, bk.id).catch((err) => {
        console.error("[sendPaycomInvoice]", err);
      });
    }
    return;
  }

  if (result.missingConfig) {
    await ctx.reply(result.replyText, {
      reply_markup: buildOpenMiniAppInlineKeyboard("💈 Выбрать слот в Mini App"),
    });
    return;
  }

  if (result.alternatives && result.alternatives.length > 0) {
    await ctx.reply(result.replyText, {
      ...(result.parseMode ? { parse_mode: result.parseMode } : {}),
      reply_markup: buildAiAlternativesKeyboard(result.alternatives),
    });
    return;
  }

  await ctx.reply(result.replyText, {
    ...(result.parseMode ? { parse_mode: result.parseMode } : {}),
  });
}

async function sendMyBookingsList(ctx: Context) {
  if (!ctx.chat) return;
  const chatId = String(ctx.chat.id);
  const tgUserId = String(ctx.from?.id ?? ctx.chat.id);

  const client = await prisma.client.findFirst({
    where: {
      OR: [{ telegramChatId: chatId }, { telegramUserId: tgUserId }],
    },
    select: { id: true },
  });

  if (!client) {
    await ctx.reply(
      "У вас пока нет привязанных записей. Запишитесь через Mini App или ИИ-помощника:",
      { reply_markup: buildOpenMiniAppInlineKeyboard() },
    );
    return;
  }

  const bookings = await prisma.booking.findMany({
    where: {
      clientId: client.id,
      status: { in: [BookingStatus.PENDING, BookingStatus.CONFIRMED] },
      startsAt: { gte: new Date(Date.now() - 3_600_000) },
    },
    include: {
      barber: { select: { name: true } },
      service: { select: { name: true } },
    },
    orderBy: { startsAt: "asc" },
    take: 5,
  });

  if (bookings.length === 0) {
    await ctx.reply(
      "Активных предстоящих записей нет. Будем рады видеть вас снова!",
      { reply_markup: buildOpenMiniAppInlineKeyboard() },
    );
    return;
  }

  for (const bk of bookings) {
    const { dateIso, time } = utcToSalonDateAndTime(bk.startsAt);
    const statusLabel =
      bk.status === BookingStatus.PENDING ? "Ожидает оплаты" : "Подтверждена";
    const markup =
      bk.status === BookingStatus.PENDING && isPaycomConfigured()
        ? buildPaycomBookingKeyboard(bk.id)
        : buildBookingCancelKeyboard(bk.id);

    await ctx.reply(
      [
        `📅 <b>${escapeHtml(bk.publicCode)}</b> · ${statusLabel}`,
        `✂️ <b>${escapeHtml(bk.service.name)}</b>`,
        `👤 Мастер: ${escapeHtml(bk.barber.name)}`,
        `🕒 ${formatSalonDateRu(dateIso)} в <b>${time}</b>`,
        `💳 ${escapeHtml(formatPriceUzs(bk.priceUzs))}`,
      ].join("\n"),
      {
        parse_mode: "HTML",
        reply_markup: markup,
      },
    );
  }
}

function registerBotHandlers(bot: Bot) {
  bot.command("start", async (ctx) => {
    const chatId = String(ctx.chat.id);
    const tgUserId = String(ctx.from?.id ?? ctx.chat.id);
    const tgUsername = ctx.from?.username ?? null;
    const payload = ctx.match?.trim() ?? "";

    await setBotSessionMode(chatId, "IDLE", { clearHistory: true });

    if (payload.startsWith("pay_")) {
      const bookingId = payload.slice("pay_".length).trim();
      if (bookingId && isPaycomConfigured()) {
        try {
          await sendPaycomInvoice(ctx.api, ctx.chat.id, bookingId);
          return;
        } catch (err) {
          await ctx.reply(
            err instanceof Error ? err.message : "Не удалось открыть счёт Paycom.",
            { reply_markup: buildMainMenuKeyboard() },
          );
          return;
        }
      }
    }

    if (payload.startsWith("booking_")) {
      const linkToken = payload.slice("booking_".length).trim();
      const booking = await prisma.booking.findUnique({
        where: { linkToken },
        include: {
          barber: { select: { name: true } },
          service: { select: { name: true } },
          client: { select: { id: true, name: true } },
        },
      });

      if (booking) {
        await linkTelegramToClient({
          clientId: booking.client.id,
          telegramChatId: chatId,
          telegramUserId: tgUserId,
          telegramUsername: tgUsername,
        });

        const { dateIso, time } = utcToSalonDateAndTime(booking.startsAt);
        await ctx.reply(
          [
            `✅ <b>Запись ${escapeHtml(booking.publicCode)} привязана к Telegram!</b>`,
            ``,
            `✂️ Услуга: <b>${escapeHtml(booking.service.name)}</b>`,
            `👤 Мастер: <b>${escapeHtml(booking.barber.name)}</b>`,
            `📅 Когда: ${formatSalonDateRu(dateIso)} в <b>${time}</b>`,
            `💳 Стоимость: <b>${escapeHtml(formatPriceUzs(booking.priceUzs))}</b>`,
            ``,
            `Мы напомним о визите за 24 часа и за 1 час.`,
          ].join("\n"),
          {
            parse_mode: "HTML",
            reply_markup: buildMainMenuKeyboard(),
          },
        );
        return;
      }

      await ctx.reply(
        "Не удалось найти запись по этой ссылке. Возможно, она устарела.",
        { reply_markup: buildMainMenuKeyboard() },
      );
      return;
    }

    await ctx.reply(
      [
        `Добро пожаловать в <b>${escapeHtml(siteConfig.name)}</b> — ${escapeHtml(siteConfig.tagline.toLowerCase())} в Ташкенте.`,
        ``,
        `Выберите действие в меню ниже:`,
        `• <b>Записаться</b> — открыть Mini App с живыми слотами`,
        `• <b>ИИ-помощник записи</b> — записаться в свободной форме`,
        `• <b>Мои записи</b> — посмотреть, оплатить, перенести или отменить визит`,
      ].join("\n"),
      {
        parse_mode: "HTML",
        reply_markup: buildMainMenuKeyboard(),
      },
    );
  });

  // Telegram Bot Payments (Paycom.Uz)
  bot.on("pre_checkout_query", async (ctx) => {
    try {
      const check = await handlePreCheckoutQuery(ctx.preCheckoutQuery.invoice_payload);
      if (check.ok) {
        await ctx.answerPreCheckoutQuery(true);
      } else {
        await ctx.answerPreCheckoutQuery(false, {
          error_message: check.errorMessage,
        });
      }
    } catch (error) {
      console.error("[pre_checkout_query]", error);
      await ctx.answerPreCheckoutQuery(false, {
        error_message: "Не удалось проверить статус записи. Попробуйте ещё раз.",
      });
    }
  });

  bot.on("message:successful_payment", async (ctx) => {
    const sp = ctx.message.successful_payment;
    try {
      const { booking } = await handleSuccessfulPayment({
        invoicePayload: sp.invoice_payload,
        totalAmount: sp.total_amount,
        currency: sp.currency,
        telegramPaymentChargeId: sp.telegram_payment_charge_id,
        providerPaymentChargeId: sp.provider_payment_charge_id,
        rawPayload: sp,
      });

      const { dateIso, time } = utcToSalonDateAndTime(booking.startsAt);
      const summary = buildBookingSummaryHtml({
        publicCode: booking.publicCode,
        serviceName: booking.service.name,
        barberName: booking.barber.name,
        date: dateIso,
        time,
        durationMinutes: booking.durationMinutes,
        priceUzs: booking.priceUzs,
        paymentMethod: booking.paymentMethod,
        paymentStatus: booking.paymentStatus,
      });

      await ctx.reply(summary, {
        parse_mode: "HTML",
        reply_markup: buildMainMenuKeyboard(),
      });
    } catch (error) {
      console.error("[successful_payment]", error);
      await ctx.reply(
        "Оплата получена, но произошла задержка при обновлении статуса. Наш администратор уже проверит её.",
      );
    }
  });

  const handleOpenBook = async (ctx: Context) => {
    await ctx.reply(
      "Откройте онлайн-запись NOIR CUT, чтобы выбрать услугу, мастера и удобное время:",
      { reply_markup: buildOpenMiniAppInlineKeyboard("💈 Открыть запись") },
    );
  };
  bot.hears(MENU_LABELS.BOOK, handleOpenBook);
  bot.command("book", handleOpenBook);

  const handleAiMode = async (ctx: Context) => {
    if (!ctx.chat) return;
    await setBotSessionMode(String(ctx.chat.id), "AI_BOOKING", { clearHistory: true });

    await ctx.reply(
      [
        `🤖 <b>ИИ-помощник записи активен</b>`,
        ``,
        `Напишите пожелания в свободной форме, например:`,
        `<i>«Хочу завтра в 15:00 на фейд к Тимуру»</i>`,
        ``,
        `Если слот занят или у мастера выходной — я предложу альтернативы кнопками.`,
      ].join("\n"),
      {
        parse_mode: "HTML",
        reply_markup: buildOpenMiniAppInlineKeyboard("💈 Или выбрать в Mini App"),
      },
    );
  };
  bot.hears(MENU_LABELS.AI, handleAiMode);
  bot.command("ai", handleAiMode);

  bot.hears(MENU_LABELS.MY_BOOKINGS, sendMyBookingsList);
  bot.command("bookings", sendMyBookingsList);
  bot.callbackQuery("nav:my_bookings", async (ctx) => {
    await ctx.answerCallbackQuery();
    await sendMyBookingsList(ctx);
  });

  const handleContacts = async (ctx: Context) => {
    await ctx.reply(
      [
        `<b>${escapeHtml(siteConfig.name)}</b> — ${escapeHtml(siteConfig.city)}`,
        ``,
        `📍 Адрес: ${escapeHtml(siteConfig.address)}`,
        `🕒 График: ${escapeHtml(siteConfig.workingHoursLabel)}`,
        `📞 Телефон: ${escapeHtml(siteConfig.phone)}`,
        `📸 Instagram: ${escapeHtml(siteConfig.instagramHandle)}`,
        `🗺 Маршрут: ${siteConfig.mapRouteUrl}`,
      ].join("\n"),
      {
        parse_mode: "HTML",
        reply_markup: buildOpenMiniAppInlineKeyboard(),
      },
    );
  };
  bot.hears(MENU_LABELS.CONTACTS, handleContacts);
  bot.command("contacts", handleContacts);

  // Кнопка оплаты Paycom из карточки брони
  bot.callbackQuery(/^pay:(.+)$/, async (ctx) => {
    if (!ctx.chat) return;
    const bookingId = ctx.match[1];
    try {
      await sendPaycomInvoice(ctx.api, ctx.chat.id, bookingId);
      await ctx.answerCallbackQuery({ text: "Счёт Paycom отправлен" });
    } catch (error) {
      await ctx.answerCallbackQuery({
        text: error instanceof Error ? error.message.slice(0, 180) : "Ошибка оплаты",
        show_alert: true,
      });
    }
  });

  // Выбор альтернативы ИИ-агента через inline-кнопку
  bot.callbackQuery(/^ai:pick:([a-z0-9_]+)$/i, async (ctx) => {
    if (!ctx.chat) return;
    const key = ctx.match[1];
    await ctx.answerCallbackQuery({ text: "Проверяем выбранный слот…" });

    const fallbackName = [ctx.from.first_name, ctx.from.last_name]
      .filter(Boolean)
      .join(" ")
      .trim() || "Клиент";

    const result = await handleAiAlternativePick({
      chatId: String(ctx.chat.id),
      telegramUserId: String(ctx.from.id),
      telegramUsername: ctx.from.username ?? null,
      fallbackName,
      key,
    });

    await sendAiResult(ctx, result);
  });

  // Подтверждение визита (из напоминания 24ч)
  bot.callbackQuery(/^bk:ok:(.+)$/, async (ctx) => {
    const bookingId = ctx.match[1];
    const chatId = String(ctx.chat?.id ?? ctx.from.id);
    const tgUserId = String(ctx.from.id);

    const booking = await prisma.booking.findFirst({
      where: {
        id: bookingId,
        client: {
          OR: [{ telegramChatId: chatId }, { telegramUserId: tgUserId }],
        },
      },
      select: { id: true, publicCode: true },
    });

    if (!booking) {
      await ctx.answerCallbackQuery({ text: "Запись не найдена", show_alert: true });
      return;
    }

    await prisma.booking.update({
      where: { id: booking.id },
      data: { confirmedByClientAt: new Date() },
    });

    await ctx.answerCallbackQuery({ text: "Спасибо, визит подтверждён!" });
    await ctx.editMessageReplyMarkup({ reply_markup: undefined }).catch(() => {});
    await ctx.reply(
      `✅ Визит <b>${escapeHtml(booking.publicCode)}</b> подтверждён. Ждём вас!`,
      { parse_mode: "HTML" },
    );
  });

  bot.callbackQuery(/^bk:rs:(.+)$/, async (ctx) => {
    await ctx.answerCallbackQuery({ text: "Откройте Mini App для переноса" });
    await ctx.reply(
      "Чтобы перенести запись на другое удобное время, откройте раздел «Мои записи» в Mini App:",
      { reply_markup: buildOpenMiniAppInlineKeyboard("🔄 Перенести в Mini App") },
    );
  });

  bot.callbackQuery(/^bk:cn:(.+)$/, async (ctx) => {
    const bookingId = ctx.match[1];
    const chatId = String(ctx.chat?.id ?? ctx.from.id);
    const tgUserId = String(ctx.from.id);

    const booking = await prisma.booking.findFirst({
      where: {
        id: bookingId,
        client: {
          OR: [{ telegramChatId: chatId }, { telegramUserId: tgUserId }],
        },
      },
      select: { id: true, publicCode: true, status: true },
    });

    if (!booking) {
      await ctx.answerCallbackQuery({ text: "Запись не найдена", show_alert: true });
      return;
    }

    if (booking.status === BookingStatus.CANCELLED) {
      await ctx.answerCallbackQuery({ text: "Запись уже отменена" });
      return;
    }

    try {
      await cancelBooking({
        bookingId: booking.id,
        reason: "Отменено клиентом через Telegram-бот",
      });
      await ctx.answerCallbackQuery({ text: "Запись отменена" });
      await ctx.editMessageReplyMarkup({ reply_markup: undefined }).catch(() => {});
      await ctx.reply(
        `❌ Запись <b>${escapeHtml(booking.publicCode)}</b> отменена. Слот освобождён.`,
        { parse_mode: "HTML" },
      );
    } catch {
      await ctx.answerCallbackQuery({
        text: "Не удалось отменить эту запись",
        show_alert: true,
      });
    }
  });

  bot.callbackQuery(/^rv:skip:(.+)$/, async (ctx) => {
    const chatId = String(ctx.chat?.id ?? ctx.from.id);
    await setBotSessionMode(chatId, "IDLE");
    await ctx.answerCallbackQuery({ text: "Спасибо за оценку!" });
    await ctx.editMessageReplyMarkup({ reply_markup: undefined }).catch(() => {});
    await ctx.reply("Спасибо за оценку! Будем рады видеть вас снова.", {
      reply_markup: buildMainMenuKeyboard(),
    });
  });

  bot.callbackQuery(/^rv:([^:]+):([1-5])$/, async (ctx) => {
    const bookingId = ctx.match[1];
    const rating = Number.parseInt(ctx.match[2] ?? "5", 10);
    const chatId = String(ctx.chat?.id ?? ctx.from.id);
    const tgUserId = String(ctx.from.id);

    const booking = await prisma.booking.findFirst({
      where: {
        id: bookingId,
        client: {
          OR: [{ telegramChatId: chatId }, { telegramUserId: tgUserId }],
        },
      },
      select: { id: true, barberId: true, clientId: true },
    });

    if (!booking) {
      await ctx.answerCallbackQuery({ text: "Запись не найдена", show_alert: true });
      return;
    }

    await prisma.review.upsert({
      where: { bookingId: booking.id },
      update: { rating },
      create: {
        bookingId: booking.id,
        barberId: booking.barberId,
        clientId: booking.clientId,
        rating,
        comment: "Оценка через Telegram",
        isPublished: true,
      },
    });

    await recalculateBarberRating(booking.barberId);
    await setBotSessionMode(chatId, "REVIEW_COMMENT", {
      pendingReviewBookingId: booking.id,
    });

    await ctx.answerCallbackQuery({ text: `Спасибо! Оценка ${rating}★ принята` });
    await ctx.reply(
      `Спасибо за оценку <b>${rating} ★</b>!\nНапишите короткий отзыв (одним сообщением) или нажмите «Пропустить комментарий»:`,
      {
        parse_mode: "HTML",
        reply_markup: buildSkipReviewCommentKeyboard(booking.id),
      },
    );
  });

  bot.on("message:text", async (ctx) => {
    const text = ctx.message.text.trim();
    if (text.startsWith("/")) return;

    const chatId = String(ctx.chat.id);
    const session = await getBotSession(chatId);

    if (
      session.mode === "REVIEW_COMMENT" &&
      session.pendingReviewBookingId
    ) {
      const updated = await prisma.review.updateMany({
        where: { bookingId: session.pendingReviewBookingId },
        data: { comment: text.slice(0, 1000) },
      });

      await setBotSessionMode(chatId, "IDLE");

      if (updated.count > 0) {
        await ctx.reply("Благодарим за ваш отзыв! Он поможет нам стать ещё лучше.", {
          reply_markup: buildMainMenuKeyboard(),
        });
        return;
      }
    }

    if (session.mode === "AI_BOOKING") {
      await ctx.replyWithChatAction("typing").catch(() => {});
      const fallbackName = [ctx.from.first_name, ctx.from.last_name]
        .filter(Boolean)
        .join(" ")
        .trim() || "Клиент";

      const result = await runAiBookingTurn({
        chatId,
        telegramUserId: String(ctx.from.id),
        telegramUsername: ctx.from.username ?? null,
        fallbackName,
        userMessage: text,
      });

      await sendAiResult(ctx, result);
      return;
    }

    await ctx.reply(
      "Используйте кнопки меню ниже, чтобы записаться, запустить ИИ-помощника или посмотреть ваши визиты:",
      { reply_markup: buildMainMenuKeyboard() },
    );
  });

  bot.catch((err) => {
    console.error("[telegram-bot]", err.error);
  });
}

export function getTelegramBot(): Bot | null {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim() ?? "";
  if (!token) return null;

  if (!cachedBot || cachedToken !== token) {
    cachedToken = token;
    const bot = new Bot(token);
    registerBotHandlers(bot);
    cachedBot = bot;
  }

  return cachedBot;
}
