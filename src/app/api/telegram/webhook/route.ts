import crypto from "node:crypto";
import { webhookCallback } from "grammy";
import { NextResponse } from "next/server";
import { getTelegramBot } from "@/bot/bot";

export async function GET() {
  return NextResponse.json({
    ok: true,
    configured: Boolean(process.env.TELEGRAM_BOT_TOKEN?.trim()),
  });
}

function isValidSecret(received: string | null, expected: string): boolean {
  if (!received) return false;
  const a = Buffer.from(received);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function POST(req: Request) {
  const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
  if (expectedSecret) {
    const received = req.headers.get("x-telegram-bot-api-secret-token");
    if (!isValidSecret(received, expectedSecret)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const bot = getTelegramBot();
  if (!bot) {
    return NextResponse.json(
      { error: "TELEGRAM_BOT_TOKEN не задан" },
      { status: 503 },
    );
  }

  const handler = webhookCallback(bot, "std/http", {
    secretToken: expectedSecret || undefined,
  });

  return handler(req);
}
