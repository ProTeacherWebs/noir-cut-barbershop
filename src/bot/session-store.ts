import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type BotSessionMode = "IDLE" | "AI_BOOKING" | "REVIEW_COMMENT";

export interface StoredChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface AiAlternativeEntry {
  key: string;
  kind: "same_day" | "next_day" | "other_barber";
  label: string;
  barberId: string;
  barberName: string;
  serviceId: string;
  serviceName: string;
  date: string;
  time: string;
}

export interface AiBookingContext {
  serviceId?: string;
  serviceName?: string;
  barberId?: string;
  barberName?: string;
  date?: string;
  time?: string;
  clientName?: string;
  clientPhone?: string;
  pendingBookingId?: string;
  alternatives?: Record<string, AiAlternativeEntry>;
}

export interface NormalizedBotSession {
  telegramChatId: string;
  mode: BotSessionMode;
  pendingReviewBookingId: string | null;
  messages: StoredChatMessage[];
  context: AiBookingContext;
}

function parseMessages(raw: unknown): StoredChatMessage[] {
  if (!Array.isArray(raw)) return [];
  const result: StoredChatMessage[] = [];
  for (const item of raw) {
    if (
      item &&
      typeof item === "object" &&
      "role" in item &&
      "content" in item &&
      (item.role === "user" || item.role === "assistant") &&
      typeof item.content === "string"
    ) {
      result.push({ role: item.role, content: item.content });
    }
  }
  return result;
}

function parseContext(raw: unknown): AiBookingContext {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {};
  }
  return raw as AiBookingContext;
}

function parseMode(raw: string | undefined): BotSessionMode {
  if (raw === "AI_BOOKING" || raw === "REVIEW_COMMENT") {
    return raw;
  }
  return "IDLE";
}

export async function getBotSession(
  telegramChatId: string,
): Promise<NormalizedBotSession> {
  const row = await prisma.botSession.findUnique({
    where: { telegramChatId },
  });

  if (!row) {
    return {
      telegramChatId,
      mode: "IDLE",
      pendingReviewBookingId: null,
      messages: [],
      context: {},
    };
  }

  return {
    telegramChatId: row.telegramChatId,
    mode: parseMode(row.mode),
    pendingReviewBookingId: row.pendingReviewBookingId,
    messages: parseMessages(row.messages),
    context: parseContext(row.context),
  };
}

export async function setBotSessionMode(
  telegramChatId: string,
  mode: BotSessionMode,
  options?: {
    pendingReviewBookingId?: string | null;
    clearHistory?: boolean;
  },
): Promise<void> {
  const clear = options?.clearHistory ?? false;
  await prisma.botSession.upsert({
    where: { telegramChatId },
    update: {
      mode,
      pendingReviewBookingId:
        options?.pendingReviewBookingId !== undefined
          ? options.pendingReviewBookingId
          : null,
      ...(clear ? { messages: [], context: {} } : {}),
    },
    create: {
      telegramChatId,
      mode,
      pendingReviewBookingId: options?.pendingReviewBookingId ?? null,
      messages: [],
      context: {},
    },
  });
}

export async function saveAiSessionState(
  telegramChatId: string,
  messages: StoredChatMessage[],
  context: AiBookingContext,
  maxMessages = 16,
): Promise<void> {
  const trimmed = messages.slice(-maxMessages);
  const messagesJson = trimmed as unknown as Prisma.InputJsonValue;
  const contextJson = context as unknown as Prisma.InputJsonValue;

  await prisma.botSession.upsert({
    where: { telegramChatId },
    update: {
      mode: "AI_BOOKING",
      messages: messagesJson,
      context: contextJson,
    },
    create: {
      telegramChatId,
      mode: "AI_BOOKING",
      messages: messagesJson,
      context: contextJson,
    },
  });
}
