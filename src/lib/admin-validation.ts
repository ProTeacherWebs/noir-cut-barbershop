import { z } from "zod";
import { parseTimeToMinutes } from "@/lib/time";
import { dateIsoSchema, timeHhmmSchema } from "@/lib/validation";

const slugSchema = z
  .string()
  .trim()
  .min(2, "Минимум 2 символа")
  .max(80)
  .regex(/^[a-z0-9-]+$/, "Только строчные латинские буквы, цифры и дефис");

const imagePathSchema = z
  .string()
  .trim()
  .min(1, "Укажите путь или URL изображения")
  .refine(
    (val) => val.startsWith("/") || /^https?:\/\//i.test(val),
    "Допустим относительный путь (/images/...) или URL (http/https)",
  );

export const createBarberSchema = z.object({
  name: z.string().trim().min(2, "Укажите имя мастера").max(100),
  slug: slugSchema,
  grade: z.string().trim().min(2, "Укажите грейд").max(60),
  experienceYears: z.coerce.number().int().min(0).max(60),
  bio: z.string().trim().min(5, "Добавьте краткое описание").max(2000),
  approach: z.string().trim().max(2000).optional().default(""),
  specializations: z.array(z.string().trim().min(1).max(60)).max(15).optional().default([]),
  avatarUrl: imagePathSchema,
  telegramChatId: z.string().trim().max(64).optional().nullable(),
  sortOrder: z.coerce.number().int().min(0).max(9999).optional().default(0),
  isActive: z.boolean().optional().default(true),
  accountEmail: z.string().trim().email("Некорректный email").optional().or(z.literal("")),
  accountPassword: z.string().min(6, "Минимум 6 символов").max(100).optional().or(z.literal("")),
  accountActive: z.boolean().optional().default(true),
});

export const updateBarberSchema = createBarberSchema.partial().extend({
  name: z.string().trim().min(2).max(100).optional(),
});

export const portfolioItemSchema = z.object({
  imageUrl: imagePathSchema,
  caption: z.string().trim().min(1, "Добавьте подпись к фото").max(160),
  sortOrder: z.coerce.number().int().min(0).max(9999).optional(),
});

export const portfolioReorderSchema = z.object({
  items: z
    .array(
      z.object({
        id: z.string().min(1),
        sortOrder: z.coerce.number().int().min(0).max(9999),
        caption: z.string().trim().min(1).max(160).optional(),
      }),
    )
    .min(1),
});

export const createCategorySchema = z.object({
  name: z.string().trim().min(2, "Укажите название категории").max(80),
  slug: slugSchema,
  description: z.string().trim().max(400).optional().default(""),
  sortOrder: z.coerce.number().int().min(0).max(9999).optional().default(0),
});

export const updateCategorySchema = createCategorySchema.partial();

export const barberServiceOverrideSchema = z.object({
  barberId: z.string().min(1),
  enabled: z.boolean(),
  customPriceUzs: z.coerce.number().int().min(0).max(100_000_000).nullable().optional(),
  customDurationMinutes: z.coerce.number().int().min(5).max(480).nullable().optional(),
});

export const createServiceSchema = z.object({
  categoryId: z.string().min(1, "Выберите категорию"),
  name: z.string().trim().min(2, "Укажите название услуги").max(120),
  slug: slugSchema,
  shortNote: z.string().trim().max(240).optional().default(""),
  description: z.string().trim().min(2, "Добавьте описание услуги").max(2000),
  durationMinutes: z.coerce.number().int().min(5).max(480),
  priceUzs: z.coerce.number().int().min(0).max(100_000_000),
  isFeatured: z.boolean().optional().default(false),
  isActive: z.boolean().optional().default(true),
  sortOrder: z.coerce.number().int().min(0).max(9999).optional().default(0),
  barberOverrides: z.array(barberServiceOverrideSchema).optional(),
});

export const updateServiceSchema = createServiceSchema.partial();

const workingDaySchema = z
  .object({
    dayOfWeek: z.coerce.number().int().min(0).max(6),
    isWorking: z.boolean(),
    startTime: timeHhmmSchema,
    endTime: timeHhmmSchema,
    breakStart: timeHhmmSchema.nullable().optional(),
    breakEnd: timeHhmmSchema.nullable().optional(),
  })
  .superRefine((day, ctx) => {
    if (!day.isWorking) return;

    const start = parseTimeToMinutes(day.startTime);
    const end = parseTimeToMinutes(day.endTime);
    if (end <= start) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Конец смены должен быть позже начала",
        path: ["endTime"],
      });
    }

    const hasBreakStart = Boolean(day.breakStart);
    const hasBreakEnd = Boolean(day.breakEnd);
    if (hasBreakStart !== hasBreakEnd) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Укажите и начало, и конец обеда",
        path: ["breakEnd"],
      });
    } else if (day.breakStart && day.breakEnd) {
      const bStart = parseTimeToMinutes(day.breakStart);
      const bEnd = parseTimeToMinutes(day.breakEnd);
      if (bEnd <= bStart) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Конец обеда должен быть позже начала",
          path: ["breakEnd"],
        });
      }
      if (bStart < start || bEnd > end) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Обед должен находиться внутри рабочей смены",
          path: ["breakStart"],
        });
      }
    }
  });

export const updateWorkingHoursSchema = z.object({
  barberId: z.string().min(1),
  days: z.array(workingDaySchema).length(7, "Требуется 7 дней недели (0..6)"),
});

export const exceptionTypeSchema = z.enum([
  "DAY_OFF",
  "VACATION",
  "SICK_LEAVE",
  "CUSTOM_HOURS",
  "EXTRA_BREAK",
]);

export const exceptionStatusSchema = z.enum(["APPROVED", "PENDING", "REJECTED"]);

export const createExceptionSchema = z
  .object({
    barberId: z.string().min(1, "Выберите мастера"),
    type: exceptionTypeSchema,
    status: exceptionStatusSchema.optional().default("APPROVED"),
    startDate: dateIsoSchema,
    endDate: dateIsoSchema,
    startTime: timeHhmmSchema.nullable().optional(),
    endTime: timeHhmmSchema.nullable().optional(),
    reason: z.string().trim().max(300).nullable().optional(),
  })
  .superRefine((ex, ctx) => {
    if (ex.endDate < ex.startDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Дата окончания не может быть раньше даты начала",
        path: ["endDate"],
      });
    }

    const needsTime = ex.type === "CUSTOM_HOURS" || ex.type === "EXTRA_BREAK";
    if (needsTime) {
      if (!ex.startTime || !ex.endTime) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Для этого типа исключения необходимо указать время начала и конца",
          path: ["startTime"],
        });
      } else if (parseTimeToMinutes(ex.endTime) <= parseTimeToMinutes(ex.startTime)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Время окончания должно быть позже времени начала",
          path: ["endTime"],
        });
      }
    }
  });

export const updateExceptionSchema = z.object({
  status: exceptionStatusSchema.optional(),
  type: exceptionTypeSchema.optional(),
  startDate: dateIsoSchema.optional(),
  endDate: dateIsoSchema.optional(),
  startTime: timeHhmmSchema.nullable().optional(),
  endTime: timeHhmmSchema.nullable().optional(),
  reason: z.string().trim().max(300).nullable().optional(),
});

export const adminBookingPatchSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("reschedule"),
    date: dateIsoSchema,
    time: timeHhmmSchema,
  }),
  z.object({
    action: z.literal("cancel"),
    reason: z.string().trim().max(300).optional(),
  }),
  z.object({
    action: z.literal("status"),
    status: z.enum(["PENDING", "CONFIRMED", "COMPLETED", "NO_SHOW"]),
    paymentStatus: z
      .enum(["NOT_REQUIRED", "PENDING", "PAID", "FAILED", "EXPIRED", "REFUNDED"])
      .optional(),
    comment: z.string().trim().max(500).nullable().optional(),
  }),
]);

export const adminReviewPatchSchema = z.object({
  isPublished: z.boolean().optional(),
  adminReply: z.string().trim().max(1000).nullable().optional(),
});
