import crypto from "node:crypto";
import { NextResponse } from "next/server";

export interface VerifiedTelegramUser {
  id: number;
  firstName: string;
  lastName?: string;
  username?: string;
  languageCode?: string;
  authDate: number;
}

export function verifyTelegramInitData(
  initData: string,
  botToken: string,
  options?: { maxAgeSeconds?: number; nowSec?: number },
): VerifiedTelegramUser | null {
  if (!initData || !botToken) return null;

  try {
    const params = new URLSearchParams(initData);
    const hash = params.get("hash");
    if (!hash || !/^[0-9a-f]{64}$/i.test(hash)) {
      return null;
    }

    const authDateStr = params.get("auth_date");
    const authDate = Number.parseInt(authDateStr ?? "", 10);
    if (!Number.isFinite(authDate) || authDate <= 0) {
      return null;
    }

    const maxAgeSeconds = options?.maxAgeSeconds ?? 86_400;
    const nowSec = options?.nowSec ?? Math.floor(Date.now() / 1000);
    if (nowSec - authDate > maxAgeSeconds || authDate - nowSec > 300) {
      return null;
    }

    const pairs: string[] = [];
    params.forEach((value, key) => {
      if (key !== "hash") {
        pairs.push(`${key}=${value}`);
      }
    });
    pairs.sort();
    const dataCheckString = pairs.join("\n");

    const secretKey = crypto
      .createHmac("sha256", "WebAppData")
      .update(botToken)
      .digest();

    const expectedHex = crypto
      .createHmac("sha256", secretKey)
      .update(dataCheckString)
      .digest("hex");

    const receivedBuf = Buffer.from(hash, "hex");
    const expectedBuf = Buffer.from(expectedHex, "hex");
    if (receivedBuf.length !== expectedBuf.length) {
      return null;
    }
    if (!crypto.timingSafeEqual(receivedBuf, expectedBuf)) {
      return null;
    }

    const userRaw = params.get("user");
    if (!userRaw) return null;

    const userObj = JSON.parse(userRaw) as {
      id?: unknown;
      first_name?: unknown;
      last_name?: unknown;
      username?: unknown;
      language_code?: unknown;
    };

    if (typeof userObj.id !== "number" || !Number.isFinite(userObj.id)) {
      return null;
    }
    if (typeof userObj.first_name !== "string" || !userObj.first_name.trim()) {
      return null;
    }

    return {
      id: userObj.id,
      firstName: userObj.first_name,
      ...(typeof userObj.last_name === "string"
        ? { lastName: userObj.last_name }
        : {}),
      ...(typeof userObj.username === "string"
        ? { username: userObj.username }
        : {}),
      ...(typeof userObj.language_code === "string"
        ? { languageCode: userObj.language_code }
        : {}),
      authDate,
    };
  } catch {
    return null;
  }
}

export function extractInitDataFromRequest(req: Request): string | null {
  const direct = req.headers.get("x-telegram-init-data")?.trim();
  if (direct) return direct;

  const auth = req.headers.get("authorization")?.trim();
  if (auth && auth.toLowerCase().startsWith("tma ")) {
    const token = auth.slice(4).trim();
    return token || null;
  }

  return null;
}

export type TelegramAuthResult =
  | { user: VerifiedTelegramUser; errorResponse?: never }
  | { user?: never; errorResponse: NextResponse };

export function requireTelegramUser(req: Request): TelegramAuthResult {
  const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!botToken) {
    return {
      errorResponse: NextResponse.json(
        { error: "Telegram-бот ещё не настроен (TELEGRAM_BOT_TOKEN)" },
        { status: 503 },
      ),
    };
  }

  const initData = extractInitDataFromRequest(req);
  if (!initData) {
    return {
      errorResponse: NextResponse.json(
        { error: "Отсутствует Telegram initData" },
        { status: 401 },
      ),
    };
  }

  const user = verifyTelegramInitData(initData, botToken);
  if (!user) {
    return {
      errorResponse: NextResponse.json(
        { error: "Недействительная подпись Telegram initData" },
        { status: 401 },
      ),
    };
  }

  return { user };
}
