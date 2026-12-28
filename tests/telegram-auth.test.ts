import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  buildBookingCancelKeyboard,
  buildReminder24hKeyboard,
  buildReviewRatingKeyboard,
  buildSkipReviewCommentKeyboard,
} from "@/bot/keyboards";
import { verifyTelegramInitData } from "@/lib/telegram-auth";

const BOT_TOKEN = "123456:TEST-TELEGRAM-TOKEN-NOIRCUT";

function signInitData(
  params: Record<string, string>,
  token = BOT_TOKEN,
): string {
  const entries = Object.entries(params).sort(([a], [b]) => a.localeCompare(b));
  const dataCheckString = entries.map(([k, v]) => `${k}=${v}`).join("\n");
  const secretKey = crypto
    .createHmac("sha256", "WebAppData")
    .update(token)
    .digest();
  const hash = crypto
    .createHmac("sha256", secretKey)
    .update(dataCheckString)
    .digest("hex");

  const usp = new URLSearchParams(params);
  usp.set("hash", hash);
  return usp.toString();
}

describe("verifyTelegramInitData", () => {
  it("принимает валидный HMAC-SHA256 initData и парсит пользователя", () => {
    const nowSec = Math.floor(Date.now() / 1000);
    const initData = signInitData({
      auth_date: String(nowSec - 60),
      query_id: "AAHdF6IQAAAAAN0XohDhrOrc",
      user: JSON.stringify({
        id: 777001,
        first_name: "Азиз",
        last_name: "Каримов",
        username: "aziz_test",
        language_code: "ru",
      }),
    });

    const user = verifyTelegramInitData(initData, BOT_TOKEN, { nowSec });
    expect(user).toMatchObject({
      id: 777001,
      firstName: "Азиз",
      lastName: "Каримов",
      username: "aziz_test",
      languageCode: "ru",
    });
  });

  it("отклоняет неверную подпись или чужой токен бота", () => {
    const nowSec = Math.floor(Date.now() / 1000);
    const initData = signInitData({
      auth_date: String(nowSec),
      user: JSON.stringify({ id: 1, first_name: "Test" }),
    });

    expect(verifyTelegramInitData(initData, "wrong:token", { nowSec })).toBeNull();
    expect(
      verifyTelegramInitData(initData.replace("Test", "Hack"), BOT_TOKEN, { nowSec }),
    ).toBeNull();
  });

  it("отклоняет устаревший auth_date (> 24 часов)", () => {
    const nowSec = Math.floor(Date.now() / 1000);
    const oldInitData = signInitData({
      auth_date: String(nowSec - 90_000),
      user: JSON.stringify({ id: 1, first_name: "Old" }),
    });

    expect(verifyTelegramInitData(oldInitData, BOT_TOKEN, { nowSec })).toBeNull();
  });
});

describe("telegram keyboards callback_data limits", () => {
  it("все callback_data укладываются в лимит 64 байт для cuid bookingId", () => {
    const cuid = "cmy4fu7c6000vgzo4lbcy6ugr"; // 25 символов
    const keyboards = [
      buildReminder24hKeyboard(cuid),
      buildBookingCancelKeyboard(cuid),
      buildReviewRatingKeyboard(cuid),
      buildSkipReviewCommentKeyboard(cuid),
    ];

    for (const kb of keyboards) {
      for (const row of kb.inline_keyboard) {
        for (const btn of row) {
          if ("callback_data" in btn && btn.callback_data) {
            expect(Buffer.byteLength(btn.callback_data, "utf8")).toBeLessThanOrEqual(64);
          }
        }
      }
    }
  });
});
