import { ExceptionType } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { computeAvailableSlots } from "@/lib/slots";
import { salonDateTimeToUtc } from "@/lib/time";

const BASE_HOURS = {
  isWorking: true,
  startTime: "10:00",
  endTime: "18:00",
  breakStart: "14:00",
  breakEnd: "15:00",
};

const PAST_NOW = salonDateTimeToUtc("2026-12-20", "08:00");

describe("computeAvailableSlots", () => {
  it("учитывает регулярный график и исключает слоты, пересекающие обед", () => {
    const res = computeAvailableSlots({
      dateIso: "2026-12-28",
      durationMinutes: 60,
      workingHours: BASE_HOURS,
      exceptions: [],
      busyBookings: [],
      now: PAST_NOW,
    });

    expect(res.isWorkingDay).toBe(true);
    expect(res.availableTimes).toContain("10:00");
    expect(res.availableTimes).toContain("13:00"); // 13:00-14:00 не пересекает 14:00-15:00
    expect(res.availableTimes).not.toContain("13:30"); // пересекает обед
    expect(res.availableTimes).not.toContain("14:00"); // обед
    expect(res.availableTimes).not.toContain("14:30"); // обед
    expect(res.availableTimes).toContain("15:00");
    expect(res.availableTimes).toContain("17:00");
    expect(res.availableTimes).not.toContain("17:30"); // выходит за 18:00
  });

  it("блокирует день при DAY_OFF, VACATION и SICK_LEAVE", () => {
    for (const type of [
      ExceptionType.DAY_OFF,
      ExceptionType.VACATION,
      ExceptionType.SICK_LEAVE,
    ]) {
      const res = computeAvailableSlots({
        dateIso: "2026-12-28",
        durationMinutes: 60,
        workingHours: BASE_HOURS,
        exceptions: [{ type, startTime: null, endTime: null }],
        busyBookings: [],
        now: PAST_NOW,
      });

      expect(res.isWorkingDay).toBe(false);
      expect(res.closedReason).toBe(type);
      expect(res.availableTimes).toHaveLength(0);
    }
  });

  it("переопределяет выходной при CUSTOM_HOURS", () => {
    const res = computeAvailableSlots({
      dateIso: "2026-12-28",
      durationMinutes: 60,
      workingHours: { ...BASE_HOURS, isWorking: false },
      exceptions: [
        {
          type: ExceptionType.CUSTOM_HOURS,
          startTime: "12:00",
          endTime: "16:00",
        },
      ],
      busyBookings: [],
      now: PAST_NOW,
    });

    expect(res.isWorkingDay).toBe(true);
    expect(res.availableTimes).toEqual([
      "12:00",
      "12:30",
      "13:00",
      "13:30",
      "14:00",
      "14:30",
      "15:00",
    ]);
  });

  it("вычитает EXTRA_BREAK и активные брони", () => {
    const res = computeAvailableSlots({
      dateIso: "2026-12-28",
      durationMinutes: 60,
      workingHours: BASE_HOURS,
      exceptions: [
        {
          type: ExceptionType.EXTRA_BREAK,
          startTime: "11:00",
          endTime: "12:00",
        },
      ],
      busyBookings: [
        {
          startsAt: salonDateTimeToUtc("2026-12-28", "16:00"),
          endsAt: salonDateTimeToUtc("2026-12-28", "17:00"),
        },
      ],
      now: PAST_NOW,
    });

    expect(res.availableTimes).toContain("10:00");
    expect(res.availableTimes).not.toContain("10:30"); // пересекает EXTRA_BREAK
    expect(res.availableTimes).not.toContain("11:00");
    expect(res.availableTimes).toContain("12:00");
    expect(res.availableTimes).not.toContain("15:30"); // пересекает бронь 16:00-17:00
    expect(res.availableTimes).not.toContain("16:00");
    expect(res.availableTimes).not.toContain("16:30");
    expect(res.availableTimes).toContain("17:00");
  });

  it("учитывает минимальный буфер +30 минут от текущего времени", () => {
    const now = salonDateTimeToUtc("2026-12-28", "11:15");
    const res = computeAvailableSlots({
      dateIso: "2026-12-28",
      durationMinutes: 60,
      workingHours: BASE_HOURS,
      exceptions: [],
      busyBookings: [],
      now,
      minLeadMinutes: 30,
    });

    expect(res.availableTimes).not.toContain("11:00");
    expect(res.availableTimes).not.toContain("11:30");
    expect(res.availableTimes).toContain("12:00");
  });
});
