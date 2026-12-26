import { z } from "zod";

export const dateIsoSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Дата должна быть в формате YYYY-MM-DD");

export const timeHhmmSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Время должно быть в формате HH:MM");

export const slotsQuerySchema = z.object({
  barberId: z.string().min(1).optional(),
  barberSlug: z.string().min(1).optional(),
  serviceId: z.string().min(1).optional(),
  serviceSlug: z.string().min(1).optional(),
  date: dateIsoSchema,
});

export const createBookingSchema = z.object({
  barberId: z.string().min(1).optional(),
  barberSlug: z.string().min(1).optional(),
  serviceId: z.string().min(1).optional(),
  serviceSlug: z.string().min(1).optional(),
  date: dateIsoSchema,
  time: timeHhmmSchema,
  clientName: z.string().trim().min(2, "Укажите имя (минимум 2 символа)").max(100),
  clientPhone: z
    .string()
    .trim()
    .regex(/^\+?[0-9\s()-]{9,20}$/, "Введите корректный номер телефона"),
  comment: z.string().trim().max(300).optional(),
  paymentMethod: z.enum(["ON_SITE", "PAYCOM_TG"]).optional().default("ON_SITE"),
  source: z.enum(["WEB", "MINI_APP", "BOT_AI", "ADMIN"]).optional().default("WEB"),
  telegramUserId: z.string().min(1).optional(),
  telegramChatId: z.string().min(1).optional(),
  telegramUsername: z.string().min(1).optional(),
});

export const rescheduleBookingSchema = z.object({
  date: dateIsoSchema,
  time: timeHhmmSchema,
});

export const cancelBookingSchema = z.object({
  reason: z.string().trim().max(300).optional(),
});
