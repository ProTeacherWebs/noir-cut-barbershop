import { BookingStatus, ExceptionStatus, ExceptionType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  addDaysToDateIso,
  dateIsoToUtcMidnight,
  formatSalonDateRu,
  getSalonDayOfWeek,
  getSalonDayRangeUtc,
  parseTimeToMinutes,
  utcToSalonDateAndTime,
} from "@/lib/time";

export interface AnalyticsWorkingHoursRow {
  barberId: string;
  dayOfWeek: number;
  isWorking: boolean;
  startTime: string;
  endTime: string;
  breakStart: string | null;
  breakEnd: string | null;
}

export interface AnalyticsExceptionRow {
  barberId: string;
  type: ExceptionType;
  startDate: Date;
  endDate: Date;
  startTime: string | null;
  endTime: string | null;
}

export interface AnalyticsBookingRow {
  id: string;
  barberId: string;
  serviceId: string;
  serviceName: string;
  clientId: string;
  startsAt: Date;
  durationMinutes: number;
  priceUzs: number;
  status: BookingStatus;
}

export interface AnalyticsBarberRow {
  id: string;
  name: string;
  grade: string;
}

export interface AdminAnalyticsResult {
  period: {
    from: string;
    to: string;
    daysCount: number;
  };
  bookingsSummary: {
    total: number;
    pending: number;
    confirmed: number;
    completed: number;
    cancelled: number;
    noShow: number;
  };
  revenue: {
    actualUzs: number;
    projectedUzs: number;
    averageCheckUzs: number;
    byDay: {
      date: string;
      label: string;
      actualUzs: number;
      projectedUzs: number;
      bookingsCount: number;
    }[];
  };
  popularServices: {
    serviceId: string;
    serviceName: string;
    count: number;
    completedCount: number;
    revenueUzs: number;
  }[];
  barberUtilization: {
    barberId: string;
    barberName: string;
    grade: string;
    occupiedMinutes: number;
    availableMinutes: number;
    utilizationPct: number;
    bookingsCount: number;
    revenueUzs: number;
  }[];
  overallUtilizationPct: number;
  cancellations: {
    count: number;
    ratePct: number;
  };
  noShows: {
    count: number;
    ratePct: number;
  };
  retention: {
    totalClients: number;
    returningClients: number;
    ratePct: number;
  };
  heatmap: {
    days: { dayOfWeek: number; label: string }[];
    hours: number[];
    cells: { dayOfWeek: number; hour: number; count: number; intensity: number }[];
    maxCount: number;
  };
}

const HEATMAP_DAYS = [
  { dayOfWeek: 1, label: "Пн" },
  { dayOfWeek: 2, label: "Вт" },
  { dayOfWeek: 3, label: "Ср" },
  { dayOfWeek: 4, label: "Чт" },
  { dayOfWeek: 5, label: "Пт" },
  { dayOfWeek: 6, label: "Сб" },
  { dayOfWeek: 0, label: "Вс" },
];

const HEATMAP_HOURS = [10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];

function roundPct(value: number): number {
  return Math.round(value * 10) / 10;
}

function mergeIntervals(
  intervals: { start: number; end: number }[],
): { start: number; end: number }[] {
  if (intervals.length === 0) return [];
  const sorted = [...intervals].sort((a, b) => a.start - b.start);
  const merged: { start: number; end: number }[] = [sorted[0]!];

  for (let i = 1; i < sorted.length; i++) {
    const current = sorted[i]!;
    const last = merged[merged.length - 1]!;
    if (current.start <= last.end) {
      last.end = Math.max(last.end, current.end);
    } else {
      merged.push({ ...current });
    }
  }
  return merged;
}

export function computeAvailableMinutesForDay(
  workingHours: {
    isWorking: boolean;
    startTime: string;
    endTime: string;
    breakStart: string | null;
    breakEnd: string | null;
  } | null,
  exceptions: {
    type: ExceptionType;
    startTime: string | null;
    endTime: string | null;
  }[],
): number {
  const isBlocked = exceptions.some(
    (ex) =>
      ex.type === ExceptionType.DAY_OFF ||
      ex.type === ExceptionType.VACATION ||
      ex.type === ExceptionType.SICK_LEAVE,
  );
  if (isBlocked) return 0;

  const customHours = exceptions.find(
    (ex) => ex.type === ExceptionType.CUSTOM_HOURS && ex.startTime && ex.endTime,
  );

  let shiftStart: number;
  let shiftEnd: number;

  if (customHours && customHours.startTime && customHours.endTime) {
    shiftStart = parseTimeToMinutes(customHours.startTime);
    shiftEnd = parseTimeToMinutes(customHours.endTime);
  } else if (!workingHours || !workingHours.isWorking) {
    return 0;
  } else {
    shiftStart = parseTimeToMinutes(workingHours.startTime);
    shiftEnd = parseTimeToMinutes(workingHours.endTime);
  }

  if (shiftEnd <= shiftStart) return 0;

  const rawBreaks: { start: number; end: number }[] = [];

  if (!customHours && workingHours?.breakStart && workingHours?.breakEnd) {
    const bStart = Math.max(shiftStart, parseTimeToMinutes(workingHours.breakStart));
    const bEnd = Math.min(shiftEnd, parseTimeToMinutes(workingHours.breakEnd));
    if (bEnd > bStart) {
      rawBreaks.push({ start: bStart, end: bEnd });
    }
  }

  for (const ex of exceptions) {
    if (ex.type === ExceptionType.EXTRA_BREAK && ex.startTime && ex.endTime) {
      const bStart = Math.max(shiftStart, parseTimeToMinutes(ex.startTime));
      const bEnd = Math.min(shiftEnd, parseTimeToMinutes(ex.endTime));
      if (bEnd > bStart) {
        rawBreaks.push({ start: bStart, end: bEnd });
      }
    }
  }

  const mergedBreaks = mergeIntervals(rawBreaks);
  const breakMinutes = mergedBreaks.reduce((sum, br) => sum + (br.end - br.start), 0);

  return Math.max(0, shiftEnd - shiftStart - breakMinutes);
}

export function enumerateDateRange(fromIso: string, toIso: string): string[] {
  const dates: string[] = [];
  let current = fromIso;
  let guard = 0;
  while (current <= toIso && guard < 366) {
    dates.push(current);
    current = addDaysToDateIso(current, 1);
    guard += 1;
  }
  return dates;
}

export function computeAnalyticsFromData(params: {
  fromIso: string;
  toIso: string;
  barbers: AnalyticsBarberRow[];
  bookings: AnalyticsBookingRow[];
  workingHours: AnalyticsWorkingHoursRow[];
  exceptions: AnalyticsExceptionRow[];
  lifetimeClientVisitCounts: Map<string, number>;
}): AdminAnalyticsResult {
  const {
    fromIso,
    toIso,
    barbers,
    bookings,
    workingHours,
    exceptions,
    lifetimeClientVisitCounts,
  } = params;

  const dateList = enumerateDateRange(fromIso, toIso);

  const bookingsSummary = {
    total: bookings.length,
    pending: 0,
    confirmed: 0,
    completed: 0,
    cancelled: 0,
    noShow: 0,
  };

  let actualUzs = 0;
  let projectedUzs = 0;

  const byDayMap = new Map<
    string,
    { date: string; label: string; actualUzs: number; projectedUzs: number; bookingsCount: number }
  >();
  for (const dateIso of dateList) {
    byDayMap.set(dateIso, {
      date: dateIso,
      label: formatSalonDateRu(dateIso),
      actualUzs: 0,
      projectedUzs: 0,
      bookingsCount: 0,
    });
  }

  const serviceStats = new Map<
    string,
    { serviceId: string; serviceName: string; count: number; completedCount: number; revenueUzs: number }
  >();

  const barberStats = new Map<
    string,
    {
      occupiedMinutes: number;
      availableMinutes: number;
      bookingsCount: number;
      revenueUzs: number;
    }
  >();
  for (const b of barbers) {
    barberStats.set(b.id, {
      occupiedMinutes: 0,
      availableMinutes: 0,
      bookingsCount: 0,
      revenueUzs: 0,
    });
  }

  const uniqueClientsInPeriod = new Set<string>();
  const heatmapCounts = new Map<string, number>();

  for (const booking of bookings) {
    uniqueClientsInPeriod.add(booking.clientId);

    switch (booking.status) {
      case BookingStatus.PENDING:
        bookingsSummary.pending += 1;
        break;
      case BookingStatus.CONFIRMED:
        bookingsSummary.confirmed += 1;
        projectedUzs += booking.priceUzs;
        break;
      case BookingStatus.COMPLETED:
        bookingsSummary.completed += 1;
        actualUzs += booking.priceUzs;
        break;
      case BookingStatus.CANCELLED:
        bookingsSummary.cancelled += 1;
        break;
      case BookingStatus.NO_SHOW:
        bookingsSummary.noShow += 1;
        break;
    }

    const { dateIso, time } = utcToSalonDateAndTime(booking.startsAt);
    const dayEntry = byDayMap.get(dateIso);
    if (dayEntry) {
      dayEntry.bookingsCount += 1;
      if (booking.status === BookingStatus.COMPLETED) {
        dayEntry.actualUzs += booking.priceUzs;
      } else if (booking.status === BookingStatus.CONFIRMED) {
        dayEntry.projectedUzs += booking.priceUzs;
      }
    }

    // Популярные услуги (учитываем все кроме отменённых для спроса, выручку по COMPLETED+CONFIRMED)
    if (booking.status !== BookingStatus.CANCELLED) {
      const sEntry = serviceStats.get(booking.serviceId) ?? {
        serviceId: booking.serviceId,
        serviceName: booking.serviceName,
        count: 0,
        completedCount: 0,
        revenueUzs: 0,
      };
      sEntry.count += 1;
      if (booking.status === BookingStatus.COMPLETED) {
        sEntry.completedCount += 1;
        sEntry.revenueUzs += booking.priceUzs;
      } else if (booking.status === BookingStatus.CONFIRMED) {
        sEntry.revenueUzs += booking.priceUzs;
      }
      serviceStats.set(booking.serviceId, sEntry);
    }

    // Загрузка барберов
    const bStat = barberStats.get(booking.barberId);
    if (
      bStat &&
      (booking.status === BookingStatus.CONFIRMED ||
        booking.status === BookingStatus.COMPLETED)
    ) {
      bStat.occupiedMinutes += booking.durationMinutes;
      bStat.bookingsCount += 1;
      if (booking.status === BookingStatus.COMPLETED) {
        bStat.revenueUzs += booking.priceUzs;
      }
    }

    // Heatmap (учитываем активные/завершённые/неявки/подтверждённые)
    if (booking.status !== BookingStatus.CANCELLED) {
      const dow = getSalonDayOfWeek(dateIso);
      const hour = Number.parseInt(time.slice(0, 2), 10);
      if (HEATMAP_HOURS.includes(hour)) {
        const key = `${dow}:${hour}`;
        heatmapCounts.set(key, (heatmapCounts.get(key) ?? 0) + 1);
      }
    }
  }

  // Вычисляем реально доступные минуты по каждому барберу за каждый день периода
  const whByBarber = new Map<string, Map<number, AnalyticsWorkingHoursRow>>();
  for (const wh of workingHours) {
    const map = whByBarber.get(wh.barberId) ?? new Map<number, AnalyticsWorkingHoursRow>();
    map.set(wh.dayOfWeek, wh);
    whByBarber.set(wh.barberId, map);
  }

  const exByBarber = new Map<string, AnalyticsExceptionRow[]>();
  for (const ex of exceptions) {
    const list = exByBarber.get(ex.barberId) ?? [];
    list.push(ex);
    exByBarber.set(ex.barberId, list);
  }

  let totalOccupied = 0;
  let totalAvailable = 0;

  const barberUtilization = barbers.map((barber) => {
    const bWh = whByBarber.get(barber.id);
    const bEx = exByBarber.get(barber.id) ?? [];
    let availableMinutes = 0;

    for (const dateIso of dateList) {
      const dow = getSalonDayOfWeek(dateIso);
      const dateMs = dateIsoToUtcMidnight(dateIso).getTime();
      const dayWh = bWh?.get(dow) ?? null;
      const dayExceptions = bEx.filter((ex) => {
        const sMs = Date.UTC(
          ex.startDate.getUTCFullYear(),
          ex.startDate.getUTCMonth(),
          ex.startDate.getUTCDate(),
        );
        const eMs = Date.UTC(
          ex.endDate.getUTCFullYear(),
          ex.endDate.getUTCMonth(),
          ex.endDate.getUTCDate(),
        );
        return dateMs >= sMs && dateMs <= eMs;
      });
      availableMinutes += computeAvailableMinutesForDay(dayWh, dayExceptions);
    }

    const stat = barberStats.get(barber.id) ?? {
      occupiedMinutes: 0,
      availableMinutes: 0,
      bookingsCount: 0,
      revenueUzs: 0,
    };

    totalOccupied += stat.occupiedMinutes;
    totalAvailable += availableMinutes;

    const utilizationPct =
      availableMinutes > 0
        ? roundPct(Math.min(100, (stat.occupiedMinutes / availableMinutes) * 100))
        : 0;

    return {
      barberId: barber.id,
      barberName: barber.name,
      grade: barber.grade,
      occupiedMinutes: stat.occupiedMinutes,
      availableMinutes,
      utilizationPct,
      bookingsCount: stat.bookingsCount,
      revenueUzs: stat.revenueUzs,
    };
  });

  barberUtilization.sort((a, b) => b.utilizationPct - a.utilizationPct);

  const popularServices = [...serviceStats.values()]
    .sort((a, b) => b.count - a.count || b.revenueUzs - a.revenueUzs)
    .slice(0, 10);

  const totalClients = uniqueClientsInPeriod.size;
  let returningClients = 0;
  for (const clientId of uniqueClientsInPeriod) {
    if ((lifetimeClientVisitCounts.get(clientId) ?? 0) >= 2) {
      returningClients += 1;
    }
  }

  let maxCount = 0;
  for (const val of heatmapCounts.values()) {
    if (val > maxCount) maxCount = val;
  }

  const cells: AdminAnalyticsResult["heatmap"]["cells"] = [];
  for (const d of HEATMAP_DAYS) {
    for (const hour of HEATMAP_HOURS) {
      const count = heatmapCounts.get(`${d.dayOfWeek}:${hour}`) ?? 0;
      const intensity = maxCount > 0 ? Math.round((count / maxCount) * 100) / 100 : 0;
      cells.push({
        dayOfWeek: d.dayOfWeek,
        hour,
        count,
        intensity,
      });
    }
  }

  const averageCheckUzs =
    bookingsSummary.completed > 0
      ? Math.round(actualUzs / bookingsSummary.completed)
      : 0;

  return {
    period: {
      from: fromIso,
      to: toIso,
      daysCount: dateList.length,
    },
    bookingsSummary,
    revenue: {
      actualUzs,
      projectedUzs,
      averageCheckUzs,
      byDay: dateList.map((d) => byDayMap.get(d)!),
    },
    popularServices,
    barberUtilization,
    overallUtilizationPct:
      totalAvailable > 0
        ? roundPct(Math.min(100, (totalOccupied / totalAvailable) * 100))
        : 0,
    cancellations: {
      count: bookingsSummary.cancelled,
      ratePct:
        bookingsSummary.total > 0
          ? roundPct((bookingsSummary.cancelled / bookingsSummary.total) * 100)
          : 0,
    },
    noShows: {
      count: bookingsSummary.noShow,
      ratePct:
        bookingsSummary.total > 0
          ? roundPct((bookingsSummary.noShow / bookingsSummary.total) * 100)
          : 0,
    },
    retention: {
      totalClients,
      returningClients,
      ratePct:
        totalClients > 0 ? roundPct((returningClients / totalClients) * 100) : 0,
    },
    heatmap: {
      days: HEATMAP_DAYS,
      hours: HEATMAP_HOURS,
      cells,
      maxCount,
    },
  };
}

export async function getAdminAnalytics(params: {
  fromIso: string;
  toIso: string;
  barberId?: string;
}): Promise<AdminAnalyticsResult> {
  const { startUtc } = getSalonDayRangeUtc(params.fromIso);
  const { endUtc } = getSalonDayRangeUtc(params.toIso);
  const fromDateOnly = dateIsoToUtcMidnight(params.fromIso);
  const toDateOnly = dateIsoToUtcMidnight(params.toIso);

  const barberFilter = params.barberId ? { id: params.barberId } : {};
  const bookingBarberFilter = params.barberId ? { barberId: params.barberId } : {};

  const [barbers, rawBookings, workingHours, exceptions] = await Promise.all([
    prisma.barber.findMany({
      where: { isActive: true, ...barberFilter },
      select: { id: true, name: true, grade: true },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.booking.findMany({
      where: {
        ...bookingBarberFilter,
        startsAt: { gte: startUtc, lt: endUtc },
      },
      select: {
        id: true,
        barberId: true,
        serviceId: true,
        clientId: true,
        startsAt: true,
        durationMinutes: true,
        priceUzs: true,
        status: true,
        service: { select: { name: true } },
      },
    }),
    prisma.barberWorkingHours.findMany({
      where: bookingBarberFilter,
      select: {
        barberId: true,
        dayOfWeek: true,
        isWorking: true,
        startTime: true,
        endTime: true,
        breakStart: true,
        breakEnd: true,
      },
    }),
    prisma.scheduleException.findMany({
      where: {
        ...bookingBarberFilter,
        status: ExceptionStatus.APPROVED,
        startDate: { lte: toDateOnly },
        endDate: { gte: fromDateOnly },
      },
      select: {
        barberId: true,
        type: true,
        startDate: true,
        endDate: true,
        startTime: true,
        endTime: true,
      },
    }),
  ]);

  const clientIds = [...new Set(rawBookings.map((b) => b.clientId))];
  const lifetimeClientVisitCounts = new Map<string, number>();

  if (clientIds.length > 0) {
    const grouped = await prisma.booking.groupBy({
      by: ["clientId"],
      where: {
        clientId: { in: clientIds },
        status: { in: [BookingStatus.COMPLETED, BookingStatus.CONFIRMED] },
        ...(params.barberId ? { barberId: params.barberId } : {}),
      },
      _count: { id: true },
    });
    for (const row of grouped) {
      lifetimeClientVisitCounts.set(row.clientId, row._count.id);
    }
  }

  const bookings: AnalyticsBookingRow[] = rawBookings.map((b) => ({
    id: b.id,
    barberId: b.barberId,
    serviceId: b.serviceId,
    serviceName: b.service.name,
    clientId: b.clientId,
    startsAt: b.startsAt,
    durationMinutes: b.durationMinutes,
    priceUzs: b.priceUzs,
    status: b.status,
  }));

  return computeAnalyticsFromData({
    fromIso: params.fromIso,
    toIso: params.toIso,
    barbers,
    bookings,
    workingHours,
    exceptions,
    lifetimeClientVisitCounts,
  });
}
