import { z } from "zod";
import { exceptionTypeSchema } from "@/lib/admin-validation";
import { parseTimeToMinutes } from "@/lib/time";
import { dateIsoSchema, timeHhmmSchema } from "@/lib/validation";

export const barberBookingStatusSchema = z.object({
  status: z.enum(["COMPLETED", "NO_SHOW"]),
});

export const barberClientNoteSchema = z.object({
  note: z.string().trim().max(2000, "Максимум 2000 символов"),
});

export const barberProfilePatchSchema = z.object({
  bio: z
    .string()
    .trim()
    .min(5, "Описание должно содержать минимум 5 символов")
    .max(2000, "Максимум 2000 символов"),
  approach: z.string().trim().max(2000, "Максимум 2000 символов").default(""),
  specializations: z
    .array(z.string().trim().min(1).max(60))
    .max(15, "Максимум 15 тегов специализации"),
});

export const barberExceptionCreateSchema = z
  .object({
    type: exceptionTypeSchema,
    startDate: dateIsoSchema,
    endDate: dateIsoSchema,
    startTime: timeHhmmSchema.nullable().optional(),
    endTime: timeHhmmSchema.nullable().optional(),
    reason: z.string().trim().max(300, "Максимум 300 символов").nullable().optional(),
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
