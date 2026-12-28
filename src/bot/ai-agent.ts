import { BookingSource, PaymentMethod, type PaymentStatus } from "@prisma/client";
import OpenAI from "openai";
import type {
  ChatCompletionFunctionTool,
  ChatCompletionMessageParam,
} from "openai/resources/chat/completions";
import { buildBookingSummaryHtml, isPaycomConfigured } from "@/bot/payments";
import {
  getBotSession,
  saveAiSessionState,
  type AiAlternativeEntry,
  type AiBookingContext,
  type StoredChatMessage,
} from "@/bot/session-store";
import { siteConfig } from "@/config/site";
import {
  BookingConflictError,
  BookingNotFoundError,
  BookingValidationError,
  createBooking,
} from "@/lib/booking-service";
import { prisma } from "@/lib/prisma";
import {
  findAlternativeOptions,
  getBarberDaySlots,
  type AlternativeOptions,
} from "@/lib/slots";
import {
  formatSalonDateRu,
  getSalonDateString,
  utcToSalonDateAndTime,
} from "@/lib/time";

let cachedKey = "";
let cachedBase = "";
let cachedClient: OpenAI | null = null;

function getLlmClient(): OpenAI | null {
  const apiKey = process.env.LLM_API_KEY?.trim();
  if (!apiKey) return null;
  const baseURL = process.env.LLM_BASE_URL?.trim() || "https://api.openai.com/v1";
  if (!cachedClient || cachedKey !== apiKey || cachedBase !== baseURL) {
    cachedKey = apiKey;
    cachedBase = baseURL;
    cachedClient = new OpenAI({ apiKey, baseURL });
  }
  return cachedClient;
}

export function buildAlternativesFromOptions(params: {
  barberId: string;
  barberName: string;
  serviceId: string;
  serviceName: string;
  dateIso: string;
  alternatives: AlternativeOptions;
}): AiAlternativeEntry[] {
  const entries: AiAlternativeEntry[] = [];

  params.alternatives.sameDayTimes.slice(0, 4).forEach((time, idx) => {
    entries.push({
      key: `s${idx}`,
      kind: "same_day",
      label: `🕒 ${time}`,
      barberId: params.barberId,
      barberName: params.barberName,
      serviceId: params.serviceId,
      serviceName: params.serviceName,
      date: params.dateIso,
      time,
    });
  });

  params.alternatives.nextAvailableDays.slice(0, 3).forEach((day, idx) => {
    const firstTime = day.times[0];
    if (!firstTime) return;
    entries.push({
      key: `d${idx}`,
      kind: "next_day",
      label: `📅 ${day.label} · ${firstTime}`,
      barberId: params.barberId,
      barberName: params.barberName,
      serviceId: params.serviceId,
      serviceName: params.serviceName,
      date: day.date,
      time: firstTime,
    });
  });

  params.alternatives.otherBarbers.slice(0, 3).forEach((b, idx) => {
    const firstTime = b.availableTimes[0];
    if (!firstTime) return;
    entries.push({
      key: `b${idx}`,
      kind: "other_barber",
      label: `👤 ${b.name} · ${firstTime}`,
      barberId: b.barberId,
      barberName: b.name,
      serviceId: params.serviceId,
      serviceName: params.serviceName,
      date: params.dateIso,
      time: firstTime,
    });
  });

  return entries;
}

const AI_TOOLS: ChatCompletionFunctionTool[] = [
  {
    type: "function",
    function: {
      name: "list_services",
      description: "Получить список активных услуг барбершопа NOIR CUT с ID, ценами в UZS и длительностью.",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "list_barbers",
      description: "Получить список активных барберов с ID, грейдом, стажем и специализациями.",
      parameters: {
        type: "object",
        properties: {
          serviceId: { type: "string", description: "Опциональный ID услуги" },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "check_availability",
      description:
        "Проверить доступность мастера на указанную дату и время. Если слот занят или у мастера выходной/отпуск/больничный, возвращает причину и альтернативы.",
      parameters: {
        type: "object",
        properties: {
          barberId: { type: "string" },
          serviceId: { type: "string" },
          date: { type: "string", description: "Дата YYYY-MM-DD" },
          preferredTime: { type: "string", description: "Время HH:MM (опционально)" },
        },
        required: ["barberId", "serviceId", "date"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "find_alternatives",
      description:
        "Найти альтернативы: другое свободное время в этот день, ближайшие рабочие дни мастера и других свободных мастеров.",
      parameters: {
        type: "object",
        properties: {
          barberId: { type: "string" },
          serviceId: { type: "string" },
          date: { type: "string", description: "Дата YYYY-MM-DD" },
          preferredTime: { type: "string", description: "Время HH:MM (опционально)" },
        },
        required: ["barberId", "serviceId", "date"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "prepare_booking_payment",
      description:
        "Создать запись и (при доступности Paycom) зарезервировать слот на 15 мин для онлайн-оплаты через Paycom. Вызывать только когда известны serviceId, barberId, date, time, clientName и clientPhone.",
      parameters: {
        type: "object",
        properties: {
          serviceId: { type: "string" },
          barberId: { type: "string" },
          date: { type: "string", description: "Дата YYYY-MM-DD" },
          time: { type: "string", description: "Время HH:MM" },
          clientName: { type: "string" },
          clientPhone: { type: "string", description: "Телефон в формате +998XXXXXXXXX" },
          comment: { type: "string" },
        },
        required: ["serviceId", "barberId", "date", "time", "clientName", "clientPhone"],
      },
    },
  },
];

export async function toolListServices() {
  const services = await prisma.service.findMany({
    where: { isActive: true },
    select: {
      id: true,
      name: true,
      slug: true,
      durationMinutes: true,
      priceUzs: true,
      category: { select: { name: true } },
    },
    orderBy: { sortOrder: "asc" },
  });
  return services.map((s) => ({
    id: s.id,
    name: s.name,
    category: s.category.name,
    durationMinutes: s.durationMinutes,
    priceUzs: s.priceUzs,
  }));
}

export async function toolListBarbers(serviceId?: string) {
  const barbers = await prisma.barber.findMany({
    where: {
      isActive: true,
      ...(serviceId ? { services: { some: { serviceId } } } : {}),
    },
    select: {
      id: true,
      name: true,
      grade: true,
      experienceYears: true,
      specializations: true,
      ratingAvg: true,
    },
    orderBy: { sortOrder: "asc" },
  });
  return barbers;
}

export interface CreatedAiBooking {
  id: string;
  publicCode: string;
  serviceName: string;
  barberName: string;
  date: string;
  time: string;
  durationMinutes: number;
  priceUzs: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
}

export interface AiTurnResult {
  replyText: string;
  parseMode?: "HTML";
  alternatives?: AiAlternativeEntry[];
  createdBooking?: CreatedAiBooking;
  missingConfig?: boolean;
}

function buildSystemPrompt(params: {
  knownName?: string | null;
  knownPhone?: string | null;
  paycomReady: boolean;
}): string {
  const now = new Date();
  const { dateIso, time } = utcToSalonDateAndTime(now);
  const todayLabel = formatSalonDateRu(dateIso);

  return [
    `Ты — вежливый ИИ-консьерж премиального барбершопа ${siteConfig.name} (${siteConfig.city}).`,
    `Отвечай на русском языке, лаконично и по делу.`,
    `Текущая дата и время в Ташкенте (UTC+5): ${dateIso} (${todayLabel}), ${time}.`,
    params.knownName
      ? `Имя клиента (если не назвал другое): ${params.knownName}.`
      : `Имя клиента пока неизвестно — спроси перед бронированием.`,
    params.knownPhone
      ? `Сохранённый телефон клиента: ${params.knownPhone}.`
      : `Телефон клиента неизвестен — обязательно попроси номер (+998...) перед вызовом prepare_booking_payment.`,
    params.paycomReady
      ? `Оплата Paycom включена: после создания брони бот отправит клиенту инвойс на оплату (слот удерживается 15 мин).`
      : `Оплата Paycom пока не настроена: запись создаётся с оплатой на месте в салоне.`,
    ``,
    `ПРАВИЛА РАБОТЫ:`,
    `1. Всегда вызывай list_services и list_barbers, чтобы получить реальные ID услуг и мастеров.`,
    `2. Всегда проверяй доступность через check_availability перед бронированием.`,
    `3. Если выбранное время занято или у мастера выходной/отпуск/больничный — чётко объясни причину и сообщи, что ниже отправлены кнопки с альтернативами.`,
    `4. Вызывай prepare_booking_payment только когда известны serviceId, barberId, date, time, clientName и clientPhone.`,
    `5. Не выдумывай свободные слоты, цены и ID.`,
  ].join("\n");
}

function extractPhoneFromText(text: string): string | null {
  const match = text.match(/(?:\+?998[\s()-]*\d{2}[\s()-]*\d{3}[\s()-]*\d{2}[\s()-]*\d{2}|\d{9})/);
  return match ? match[0] : null;
}

export async function runAiBookingTurn(params: {
  chatId: string;
  telegramUserId: string;
  telegramUsername?: string | null;
  fallbackName: string;
  userMessage: string;
}): Promise<AiTurnResult> {
  const client = getLlmClient();
  if (!client) {
    return {
      missingConfig: true,
      replyText:
        "ИИ-агент пока не подключён: добавьте LLM_API_KEY в файл .env. А пока вы можете мгновенно записаться через Mini App ниже.",
    };
  }

  const [session, knownClient] = await Promise.all([
    getBotSession(params.chatId),
    prisma.client.findFirst({
      where: {
        OR: [
          { telegramChatId: params.chatId },
          { telegramUserId: params.telegramUserId },
        ],
      },
      select: { name: true, phone: true },
    }),
  ]);

  const paycomReady = isPaycomConfigured();
  const context: AiBookingContext = { ...session.context };
  const detectedPhone = extractPhoneFromText(params.userMessage);
  if (detectedPhone) {
    context.clientPhone = detectedPhone;
  }
  if (!context.clientName && (knownClient?.name || params.fallbackName)) {
    context.clientName = knownClient?.name || params.fallbackName;
  }
  if (!context.clientPhone && knownClient?.phone) {
    context.clientPhone = knownClient.phone;
  }

  const history: StoredChatMessage[] = [
    ...session.messages,
    { role: "user", content: params.userMessage },
  ];

  const messages: ChatCompletionMessageParam[] = [
    {
      role: "system",
      content: buildSystemPrompt({
        knownName: context.clientName,
        knownPhone: context.clientPhone,
        paycomReady,
      }),
    },
    ...history.map((m) => ({
      role: m.role,
      content: m.content,
    })),
  ];

  const model = process.env.LLM_MODEL?.trim() || "gpt-4o-mini";
  let capturedAlternatives: AiAlternativeEntry[] = [];
  let createdBooking: CreatedAiBooking | undefined;
  let finalReply = "Не удалось обработать запрос. Попробуйте переформулировать или откройте Mini App.";

  for (let round = 0; round < 5; round++) {
    const response = await client.chat.completions.create({
      model,
      messages,
      tools: AI_TOOLS,
      tool_choice: "auto",
      temperature: 0.3,
    });

    const choice = response.choices[0]?.message;
    if (!choice) break;

    const toolCalls = choice.tool_calls;
    if (!toolCalls || toolCalls.length === 0) {
      finalReply = choice.content?.trim() || finalReply;
      break;
    }

    messages.push({
      role: "assistant",
      content: choice.content ?? null,
      tool_calls: toolCalls,
    });

    for (const tc of toolCalls) {
      if (tc.type !== "function") continue;
      const fnName = tc.function.name;
      let args: Record<string, unknown> = {};
      try {
        args = JSON.parse(tc.function.arguments || "{}") as Record<string, unknown>;
      } catch {
        args = {};
      }

      let toolOutput: unknown;

      if (fnName === "list_services") {
        toolOutput = await toolListServices();
      } else if (fnName === "list_barbers") {
        toolOutput = await toolListBarbers(
          typeof args.serviceId === "string" ? args.serviceId : undefined,
        );
      } else if (fnName === "check_availability") {
        const barberId = String(args.barberId ?? "");
        const serviceId = String(args.serviceId ?? "");
        const date = String(args.date ?? getSalonDateString());
        const preferredTime =
          typeof args.preferredTime === "string" ? args.preferredTime : undefined;

        const [dayRes, barberRow, serviceRow] = await Promise.all([
          getBarberDaySlots({ barberId, serviceId, dateIso: date }),
          prisma.barber.findUnique({ where: { id: barberId }, select: { name: true } }),
          prisma.service.findUnique({ where: { id: serviceId }, select: { name: true } }),
        ]);

        const barberName = barberRow?.name ?? "Мастер";
        const serviceName = serviceRow?.name ?? "Услуга";
        context.barberId = barberId;
        context.barberName = barberName;
        context.serviceId = serviceId;
        context.serviceName = serviceName;
        context.date = date;
        if (preferredTime) context.time = preferredTime;

        const isPreferredAvailable = preferredTime
          ? dayRes.isWorkingDay && dayRes.availableTimes.includes(preferredTime)
          : dayRes.isWorkingDay && dayRes.availableTimes.length > 0;

        if (!isPreferredAvailable) {
          const alternatives = await findAlternativeOptions({
            barberId,
            serviceId,
            dateIso: date,
            preferredTime,
          });
          capturedAlternatives = buildAlternativesFromOptions({
            barberId,
            barberName,
            serviceId,
            serviceName,
            dateIso: date,
            alternatives,
          });
          context.alternatives = Object.fromEntries(
            capturedAlternatives.map((e) => [e.key, e]),
          );
          toolOutput = {
            available: false,
            isWorkingDay: dayRes.isWorkingDay,
            closedReason: dayRes.closedReason,
            closedLabel: dayRes.closedLabel,
            availableTimes: dayRes.availableTimes.slice(0, 8),
            alternativesShownAsButtons: capturedAlternatives.map((a) => a.label),
          };
        } else {
          capturedAlternatives = [];
          context.alternatives = {};
          toolOutput = {
            available: true,
            date,
            preferredTime: preferredTime ?? null,
            priceUzs: dayRes.priceUzs,
            durationMinutes: dayRes.durationMinutes,
            availableTimes: dayRes.availableTimes.slice(0, 10),
          };
        }
      } else if (fnName === "find_alternatives") {
        const barberId = String(args.barberId ?? "");
        const serviceId = String(args.serviceId ?? "");
        const date = String(args.date ?? getSalonDateString());
        const preferredTime =
          typeof args.preferredTime === "string" ? args.preferredTime : undefined;

        const [alternatives, barberRow, serviceRow] = await Promise.all([
          findAlternativeOptions({ barberId, serviceId, dateIso: date, preferredTime }),
          prisma.barber.findUnique({ where: { id: barberId }, select: { name: true } }),
          prisma.service.findUnique({ where: { id: serviceId }, select: { name: true } }),
        ]);

        capturedAlternatives = buildAlternativesFromOptions({
          barberId,
          barberName: barberRow?.name ?? "Мастер",
          serviceId,
          serviceName: serviceRow?.name ?? "Услуга",
          dateIso: date,
          alternatives,
        });
        context.alternatives = Object.fromEntries(
          capturedAlternatives.map((e) => [e.key, e]),
        );
        toolOutput = {
          alternativesShownAsButtons: capturedAlternatives.map((a) => a.label),
        };
      } else if (fnName === "prepare_booking_payment") {
        const serviceId = String(args.serviceId ?? "");
        const barberId = String(args.barberId ?? "");
        const date = String(args.date ?? "");
        const time = String(args.time ?? "");
        const clientName = String(args.clientName ?? context.clientName ?? params.fallbackName);
        const clientPhone = String(args.clientPhone ?? context.clientPhone ?? "");
        const comment = typeof args.comment === "string" ? args.comment : undefined;

        try {
          const booking = await createBooking({
            serviceId,
            barberId,
            date,
            time,
            clientName,
            clientPhone,
            comment,
            source: BookingSource.BOT_AI,
            paymentMethod: paycomReady ? PaymentMethod.PAYCOM_TG : PaymentMethod.ON_SITE,
            telegramUserId: params.telegramUserId,
            telegramChatId: params.chatId,
            telegramUsername: params.telegramUsername ?? undefined,
          });
          const formatted = utcToSalonDateAndTime(booking.startsAt);
          createdBooking = {
            id: booking.id,
            publicCode: booking.publicCode,
            serviceName: booking.service.name,
            barberName: booking.barber.name,
            date: formatted.dateIso,
            time: formatted.time,
            durationMinutes: booking.durationMinutes,
            priceUzs: booking.priceUzs,
            paymentMethod: booking.paymentMethod,
            paymentStatus: booking.paymentStatus,
          };
          context.pendingBookingId = booking.id;
          context.alternatives = {};
          capturedAlternatives = [];
          toolOutput = { ok: true, booking: createdBooking };
        } catch (error) {
          if (error instanceof BookingConflictError) {
            const [barberRow, serviceRow] = await Promise.all([
              prisma.barber.findUnique({ where: { id: barberId }, select: { name: true } }),
              prisma.service.findUnique({ where: { id: serviceId }, select: { name: true } }),
            ]);
            if (error.alternatives) {
              capturedAlternatives = buildAlternativesFromOptions({
                barberId,
                barberName: barberRow?.name ?? "Мастер",
                serviceId,
                serviceName: serviceRow?.name ?? "Услуга",
                dateIso: date,
                alternatives: error.alternatives,
              });
              context.alternatives = Object.fromEntries(
                capturedAlternatives.map((e) => [e.key, e]),
              );
            }
            toolOutput = {
              ok: false,
              error: error.message,
              reason: error.reason,
              alternativesShownAsButtons: capturedAlternatives.map((a) => a.label),
            };
          } else if (
            error instanceof BookingNotFoundError ||
            error instanceof BookingValidationError
          ) {
            toolOutput = { ok: false, error: error.message };
          } else {
            toolOutput = { ok: false, error: "Ошибка создания записи" };
          }
        }
      } else {
        toolOutput = { error: "Unknown tool" };
      }

      messages.push({
        role: "tool",
        tool_call_id: tc.id,
        content: JSON.stringify(toolOutput),
      });
    }
  }

  if (createdBooking) {
    const summaryHtml = buildBookingSummaryHtml(createdBooking);
    history.push({ role: "assistant", content: `Запись ${createdBooking.publicCode} создана (${createdBooking.serviceName}, ${createdBooking.barberName}, ${createdBooking.date} ${createdBooking.time}).` });
    await saveAiSessionState(params.chatId, history, context);
    return {
      replyText: summaryHtml,
      parseMode: "HTML",
      createdBooking,
    };
  }

  history.push({ role: "assistant", content: finalReply });
  await saveAiSessionState(params.chatId, history, context);

  return {
    replyText: finalReply,
    alternatives: capturedAlternatives.length > 0 ? capturedAlternatives : undefined,
  };
}

export async function handleAiAlternativePick(params: {
  chatId: string;
  telegramUserId: string;
  telegramUsername?: string | null;
  fallbackName: string;
  key: string;
}): Promise<AiTurnResult> {
  const [session, knownClient] = await Promise.all([
    getBotSession(params.chatId),
    prisma.client.findFirst({
      where: {
        OR: [
          { telegramChatId: params.chatId },
          { telegramUserId: params.telegramUserId },
        ],
      },
      select: { name: true, phone: true },
    }),
  ]);

  const entry = session.context.alternatives?.[params.key];
  if (!entry) {
    return {
      replyText: "Этот вариант уже устарел. Напишите желаемую дату и время, и я подберу свежие окна.",
    };
  }

  const nextContext: AiBookingContext = {
    ...session.context,
    serviceId: entry.serviceId,
    serviceName: entry.serviceName,
    barberId: entry.barberId,
    barberName: entry.barberName,
    date: entry.date,
    time: entry.time,
    clientName: session.context.clientName || knownClient?.name || params.fallbackName,
    clientPhone: session.context.clientPhone || knownClient?.phone || undefined,
  };

  if (!nextContext.clientPhone) {
    const prompt = [
      `Отличный выбор: <b>${entry.serviceName}</b> у мастера <b>${entry.barberName}</b>`,
      `📅 ${formatSalonDateRu(entry.date)} в <b>${entry.time}</b>`,
      ``,
      `Отправьте ваш номер телефона (например: <code>+998 90 123 45 67</code>), чтобы закрепить слот.`,
    ].join("\n");

    const nextHistory: StoredChatMessage[] = [
      ...session.messages,
      { role: "user", content: `Выбираю вариант: ${entry.barberName}, ${entry.date} ${entry.time}` },
      { role: "assistant", content: "Выбор зафиксирован, ожидаю номер телефона клиента." },
    ];
    await saveAiSessionState(params.chatId, nextHistory, nextContext);

    return { replyText: prompt, parseMode: "HTML" };
  }

  const paycomReady = isPaycomConfigured();
  try {
    const booking = await createBooking({
      serviceId: entry.serviceId,
      barberId: entry.barberId,
      date: entry.date,
      time: entry.time,
      clientName: nextContext.clientName || params.fallbackName,
      clientPhone: nextContext.clientPhone,
      source: BookingSource.BOT_AI,
      paymentMethod: paycomReady ? PaymentMethod.PAYCOM_TG : PaymentMethod.ON_SITE,
      telegramUserId: params.telegramUserId,
      telegramChatId: params.chatId,
      telegramUsername: params.telegramUsername ?? undefined,
    });

    const formatted = utcToSalonDateAndTime(booking.startsAt);
    const createdBooking: CreatedAiBooking = {
      id: booking.id,
      publicCode: booking.publicCode,
      serviceName: booking.service.name,
      barberName: booking.barber.name,
      date: formatted.dateIso,
      time: formatted.time,
      durationMinutes: booking.durationMinutes,
      priceUzs: booking.priceUzs,
      paymentMethod: booking.paymentMethod,
      paymentStatus: booking.paymentStatus,
    };

    nextContext.pendingBookingId = booking.id;
    nextContext.alternatives = {};
    await saveAiSessionState(params.chatId, session.messages, nextContext);

    return {
      replyText: buildBookingSummaryHtml(createdBooking),
      parseMode: "HTML",
      createdBooking,
    };
  } catch (error) {
    if (error instanceof BookingConflictError && error.alternatives) {
      const fresh = buildAlternativesFromOptions({
        barberId: entry.barberId,
        barberName: entry.barberName,
        serviceId: entry.serviceId,
        serviceName: entry.serviceName,
        dateIso: entry.date,
        alternatives: error.alternatives,
      });
      nextContext.alternatives = Object.fromEntries(fresh.map((e) => [e.key, e]));
      await saveAiSessionState(params.chatId, session.messages, nextContext);
      return {
        replyText: `${error.message}\nВыберите другой свободный вариант ниже:`,
        alternatives: fresh,
      };
    }

    return {
      replyText:
        error instanceof Error
          ? error.message
          : "Не удалось создать запись. Попробуйте другой слот.",
    };
  }
}
