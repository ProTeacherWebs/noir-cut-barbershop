import { BookingStatus, ExceptionType } from "@prisma/client";
import { describe, expect, it } from "vitest";
import {
  computeAnalyticsFromData,
  computeAvailableMinutesForDay,
} from "@/lib/analytics";
import { dateIsoToUtcMidnight, salonDateTimeToUtc } from "@/lib/time";

const STD_DAY = {
  isWorking: true,
  startTime: "10:00",
  endTime: "21:00",
  breakStart: "14:00",
  breakEnd: "15:00",
};

describe("computeAvailableMinutesForDay", () => {
  it("вычитает регулярный обед из смены", () => {
    expect(computeAvailableMinutesForDay(STD_DAY, [])).toBe(600); // 11h - 1h = 10h
  });

  it("возвращает 0 для DAY_OFF, VACATION и SICK_LEAVE", () => {
    for (const type of [
      ExceptionType.DAY_OFF,
      ExceptionType.VACATION,
      ExceptionType.SICK_LEAVE,
    ]) {
      expect(
        computeAvailableMinutesForDay(STD_DAY, [
          { type, startTime: null, endTime: null },
        ]),
      ).toBe(0);
    }
  });

  it("переопределяет выходной при CUSTOM_HOURS и учитывает EXTRA_BREAK", () => {
    const mins = computeAvailableMinutesForDay(
      { ...STD_DAY, isWorking: false },
      [
        { type: ExceptionType.CUSTOM_HOURS, startTime: "12:00", endTime: "20:00" },
        { type: ExceptionType.EXTRA_BREAK, startTime: "16:00", endTime: "17:00" },
      ],
    );
    expect(mins).toBe(420); // 8h - 1h = 7h
  });

  it("объединяет пересекающиеся перерывы без двойного вычитания", () => {
    const mins = computeAvailableMinutesForDay(STD_DAY, [
      { type: ExceptionType.EXTRA_BREAK, startTime: "14:30", endTime: "15:30" },
    ]);
    // Обед 14:00-15:00 + доп. 14:30-15:30 => 14:00-15:30 (90 мин)
    expect(mins).toBe(570);
  });
});

describe("computeAnalyticsFromData", () => {
  it("корректно рассчитывает все 8 метрик аналитики", () => {
    // 2026-12-28 — понедельник (dayOfWeek = 1)
    const fromIso = "2026-12-28";
    const toIso = "2026-12-28";

    const result = computeAnalyticsFromData({
      fromIso,
      toIso,
      barbers: [{ id: "b1", name: "Тимур", grade: "Head Barber" }],
      workingHours: [
        {
          barberId: "b1",
          dayOfWeek: 1,
          isWorking: true,
          startTime: "10:00",
          endTime: "16:00",
          breakStart: "13:00",
          breakEnd: "14:00",
        },
      ],
      exceptions: [],
      bookings: [
        {
          id: "bk1",
          barberId: "b1",
          serviceId: "s1",
          serviceName: "Стрижка",
          clientId: "c1",
          startsAt: salonDateTimeToUtc("2026-12-28", "10:00"),
          durationMinutes: 60,
          priceUzs: 200000,
          status: BookingStatus.COMPLETED,
        },
        {
          id: "bk2",
          barberId: "b1",
          serviceId: "s1",
          serviceName: "Стрижка",
          clientId: "c2",
          startsAt: salonDateTimeToUtc("2026-12-28", "11:00"),
          durationMinutes: 60,
          priceUzs: 200000,
          status: BookingStatus.CONFIRMED,
        },
        {
          id: "bk3",
          barberId: "b1",
          serviceId: "s2",
          serviceName: "Борода",
          clientId: "c3",
          startsAt: salonDateTimeToUtc("2026-12-28", "12:00"),
          durationMinutes: 30,
          priceUzs: 100000,
          status: BookingStatus.CANCELLED,
        },
        {
          id: "bk4",
          barberId: "b1",
          serviceId: "s2",
          serviceName: "Борода",
          clientId: "c1",
          startsAt: salonDateTimeToUtc("2026-12-28", "14:00"),
          durationMinutes: 30,
          priceUzs: 100000,
          status: BookingStatus.NO_SHOW,
        },
      ],
      lifetimeClientVisitCounts: new Map([
        ["c1", 3], // returning
        ["c2", 1], // single
        ["c3", 0],
      ]),
    });

    expect(result.bookingsSummary).toEqual({
      total: 4,
      pending: 0,
      confirmed: 1,
      completed: 1,
      cancelled: 1,
      noShow: 1,
    });
    expect(result.revenue.actualUzs).toBe(200000);
    expect(result.revenue.projectedUzs).toBe(200000);
    expect(result.revenue.averageCheckUzs).toBe(200000);
    expect(result.popularServices[0]).toMatchObject({
      serviceId: "s1",
      count: 2,
      revenueUzs: 400000,
    });
    // Доступно 5ч (300 мин), занято COMPLETED+CONFIRMED = 120 мин => 40%
    expect(result.overallUtilizationPct).toBe(40);
    expect(result.barberUtilization[0]?.utilizationPct).toBe(40);
    expect(result.cancellations).toEqual({ count: 1, ratePct: 25 });
    expect(result.noShows).toEqual({ count: 1, ratePct: 25 });
    // Уникальных клиентов 3 (c1, c2, c3), вернувшихся >=2 визитов: 1 (c1)
    expect(result.retention).toEqual({
      totalClients: 3,
      returningClients: 1,
      ratePct: 33.3,
    });
    const cell10 = result.heatmap.cells.find(
      (c) => c.dayOfWeek === 1 && c.hour === 10,
    );
    expect(cell10?.count).toBe(1);
    expect(cell10?.intensity).toBe(1);

    // Проверка игнорирования отменённых в heatmap (12:00 был CANCELLED)
    const cell12 = result.heatmap.cells.find(
      (c) => c.dayOfWeek === 1 && c.hour === 12,
    );
    expect(cell12?.count).toBe(0);

    // Исключение DAY_OFF должно обнулять загрузку
    const blocked = computeAnalyticsFromData({
      fromIso,
      toIso,
      barbers: [{ id: "b1", name: "Тимур", grade: "Head Barber" }],
      workingHours: [
        {
          barberId: "b1",
          dayOfWeek: 1,
          isWorking: true,
          startTime: "10:00",
          endTime: "16:00",
          breakStart: null,
          breakEnd: null,
        },
      ],
      exceptions: [
        {
          barberId: "b1",
          type: ExceptionType.DAY_OFF,
          startDate: dateIsoToUtcMidnight(fromIso),
          endDate: dateIsoToUtcMidnight(toIso),
          startTime: null,
          endTime: null,
        },
      ],
      bookings: [],
      lifetimeClientVisitCounts: new Map(),
    });
    expect(blocked.barberUtilization[0]?.availableMinutes).toBe(0);
    expect(blocked.overallUtilizationPct).toBe(0);
  });
});
