import { describe, expect, it } from "vitest";
import {
  barberBookingStatusSchema,
  barberClientNoteSchema,
  barberExceptionCreateSchema,
  barberProfilePatchSchema,
} from "@/lib/barber-validation";

describe("barber-validation", () => {
  it("разрешает мастеру только COMPLETED и NO_SHOW", () => {
    expect(barberBookingStatusSchema.safeParse({ status: "COMPLETED" }).success).toBe(true);
    expect(barberBookingStatusSchema.safeParse({ status: "NO_SHOW" }).success).toBe(true);
    expect(barberBookingStatusSchema.safeParse({ status: "CANCELLED" }).success).toBe(false);
    expect(barberBookingStatusSchema.safeParse({ status: "CONFIRMED" }).success).toBe(false);
  });

  it("валидирует приватные заметки о клиенте", () => {
    expect(barberClientNoteSchema.safeParse({ note: "" }).success).toBe(true);
    expect(
      barberClientNoteSchema.safeParse({ note: "Фейд 0.5, вихрь справа" }).success,
    ).toBe(true);
    expect(
      barberClientNoteSchema.safeParse({ note: "x".repeat(2001) }).success,
    ).toBe(false);
  });

  it("валидирует редактирование профиля мастера", () => {
    expect(
      barberProfilePatchSchema.safeParse({
        bio: "Барбер с опытом 6 лет",
        approach: "Аккуратно и без спешки",
        specializations: ["Фейд", "Борода"],
      }).success,
    ).toBe(true);

    expect(
      barberProfilePatchSchema.safeParse({
        bio: "Коро",
        approach: "",
        specializations: [],
      }).success,
    ).toBe(false);
  });

  it("проверяет все 5 типов исключений и время для CUSTOM_HOURS / EXTRA_BREAK", () => {
    for (const type of ["DAY_OFF", "VACATION", "SICK_LEAVE"]) {
      expect(
        barberExceptionCreateSchema.safeParse({
          type,
          startDate: "2026-12-30",
          endDate: "2026-12-31",
        }).success,
      ).toBe(true);
    }

    // endDate раньше startDate
    expect(
      barberExceptionCreateSchema.safeParse({
        type: "VACATION",
        startDate: "2026-12-31",
        endDate: "2026-12-30",
      }).success,
    ).toBe(false);

    // CUSTOM_HOURS без времени — ошибка
    expect(
      barberExceptionCreateSchema.safeParse({
        type: "CUSTOM_HOURS",
        startDate: "2026-12-30",
        endDate: "2026-12-30",
      }).success,
    ).toBe(false);

    // EXTRA_BREAK с некорректным интервалом — ошибка
    expect(
      barberExceptionCreateSchema.safeParse({
        type: "EXTRA_BREAK",
        startDate: "2026-12-30",
        endDate: "2026-12-30",
        startTime: "16:00",
        endTime: "15:00",
      }).success,
    ).toBe(false);

    // Корректный EXTRA_BREAK
    expect(
      barberExceptionCreateSchema.safeParse({
        type: "EXTRA_BREAK",
        startDate: "2026-12-30",
        endDate: "2026-12-30",
        startTime: "15:00",
        endTime: "16:00",
        reason: "Обед с командой",
      }).success,
    ).toBe(true);
  });
});
