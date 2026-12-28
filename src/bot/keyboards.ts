import { InlineKeyboard, Keyboard } from "grammy";
import type { AiAlternativeEntry } from "@/bot/session-store";
import { siteConfig } from "@/config/site";

export const MENU_LABELS = {
  BOOK: "💈 Записаться",
  AI: "🤖 ИИ-помощник записи",
  MY_BOOKINGS: "📅 Мои записи",
  CONTACTS: "📍 Контакты",
} as const;

export function getMiniAppUrl(): string {
  const base = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (base && base.startsWith("https://")) {
    return `${base.replace(/\/+$/, "")}/tg`;
  }
  return siteConfig.telegramMiniAppUrl;
}

export function isHttpsUrl(url: string): boolean {
  return url.startsWith("https://");
}

export function buildMainMenuKeyboard(): Keyboard {
  const miniAppUrl = getMiniAppUrl();
  const kb = new Keyboard();

  if (isHttpsUrl(miniAppUrl) && miniAppUrl.includes("/tg")) {
    kb.webApp(MENU_LABELS.BOOK, miniAppUrl);
  } else {
    kb.text(MENU_LABELS.BOOK);
  }

  return kb
    .text(MENU_LABELS.AI)
    .row()
    .text(MENU_LABELS.MY_BOOKINGS)
    .text(MENU_LABELS.CONTACTS)
    .resized()
    .persistent();
}

export function buildOpenMiniAppInlineKeyboard(
  label = "Открыть онлайн-запись",
): InlineKeyboard {
  const miniAppUrl = getMiniAppUrl();
  const kb = new InlineKeyboard();
  if (isHttpsUrl(miniAppUrl) && miniAppUrl.includes("/tg")) {
    kb.webApp(label, miniAppUrl);
  } else {
    kb.url(label, miniAppUrl);
  }
  return kb;
}

export function buildReminder24hKeyboard(bookingId: string): InlineKeyboard {
  return new InlineKeyboard()
    .text("✅ Подтвердить", `bk:ok:${bookingId}`)
    .text("🔄 Перенести", `bk:rs:${bookingId}`)
    .row()
    .text("❌ Отменить", `bk:cn:${bookingId}`);
}

export function buildBookingCancelKeyboard(bookingId: string): InlineKeyboard {
  return new InlineKeyboard().text("❌ Отменить запись", `bk:cn:${bookingId}`);
}

export function buildReviewRatingKeyboard(bookingId: string): InlineKeyboard {
  return new InlineKeyboard()
    .text("1 ★", `rv:${bookingId}:1`)
    .text("2 ★", `rv:${bookingId}:2`)
    .text("3 ★", `rv:${bookingId}:3`)
    .text("4 ★", `rv:${bookingId}:4`)
    .text("5 ★", `rv:${bookingId}:5`);
}

export function buildSkipReviewCommentKeyboard(
  bookingId: string,
): InlineKeyboard {
  return new InlineKeyboard().text(
    "Пропустить комментарий",
    `rv:skip:${bookingId}`,
  );
}

export function buildPaycomBookingKeyboard(bookingId: string): InlineKeyboard {
  return new InlineKeyboard()
    .text("💳 Оплатить через Paycom", `pay:${bookingId}`)
    .row()
    .text("📅 Мои записи", "nav:my_bookings");
}

export function buildAiAlternativesKeyboard(
  entries: AiAlternativeEntry[],
): InlineKeyboard {
  const kb = new InlineKeyboard();
  const sameDay = entries.filter((e) => e.kind === "same_day").slice(0, 4);
  const nextDays = entries.filter((e) => e.kind === "next_day").slice(0, 3);
  const otherBarbers = entries.filter((e) => e.kind === "other_barber").slice(0, 3);

  for (let i = 0; i < sameDay.length; i++) {
    const entry = sameDay[i]!;
    kb.text(entry.label, `ai:pick:${entry.key}`);
    if (i % 2 === 1 && i < sameDay.length - 1) {
      kb.row();
    }
  }
  if (sameDay.length > 0 && (nextDays.length > 0 || otherBarbers.length > 0)) {
    kb.row();
  }

  for (let i = 0; i < nextDays.length; i++) {
    const entry = nextDays[i]!;
    kb.text(entry.label, `ai:pick:${entry.key}`);
    if (i < nextDays.length - 1 || otherBarbers.length > 0) {
      kb.row();
    }
  }

  for (let i = 0; i < otherBarbers.length; i++) {
    const entry = otherBarbers[i]!;
    kb.text(entry.label, `ai:pick:${entry.key}`);
    if (i < otherBarbers.length - 1) {
      kb.row();
    }
  }

  return kb;
}
