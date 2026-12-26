import { ExceptionStatus, ExceptionType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  MIN_LEAD_MINUTES,
  SLOT_STEP_MINUTES,
  addDaysToDateIso,
  dateIsoToUtcMidnight,
  formatSalonDateRu,
  getSalonDateString,
  getSalonDayOfWeek,
  getSalonDayRangeUtc,
  minutesToTime,
  parseTimeToMinutes,
  salonDateTimeToUtc,
} from "@/lib/time";

export type ClosedReason =
  | "DAY_OFF"
  | "VACATION"
  | "SICK_LEAVE"
  | "REGULAR_DAY_OFF"
  | "NO_SCHEDULE";

export const CLOSED_REASON_LABELS: Record<ClosedReason, string> = {
  DAY_OFF: "У мастера выходной в этот день",
  VACATION: "Мастер в отпуске",
  SICK_LEAVE: "Мастер на больничном",
  REGULAR_DAY_OFF: "Выходной по графику мастера",
  NO_SCHEDULE: "Расписание на этот день не задано",
};

export interface WorkingHoursRule {
  isWorking: boolean;
  startTime: string;
  endTime: string;
  breakStart: string | null;
  breakEnd: string | null;
}

export interface ScheduleExceptionRule {
  type: ExceptionType;
  startTime: string | null;
  endTime: string | null;
  reason?: string | null;
}

export interface BusyInterval {
  startsAt: Date;
  endsAt: Date;
}

export interface ComputedSlot {
  time: string;
  startsAt: string;
  endsAt: string;
  available: boolean;
  period: "morning" | "day" | "evening";
}

export interface DaySlotsResult {
  date: string;
  durationMinutes: number;
  priceUzs: number;
  isWorkingDay: boolean;
  closedReason: ClosedReason | null;
  closedLabel: string | null;
  slots: ComputedSlot[];
  availableTimes: string[];
}

export interface AlternativeOptions {
  sameDayTimes: string[];
  nextAvailableDays: {
    date: string;
    label: string;
    times: string[];
  }[];
  otherBarbers: {
    barberId: string;
    slug: string;
    name: string;
    grade: string;
    availableTimes: string[];
  }[];
}

function intervalsOverlap(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number,
): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export function computeAvailableSlots(params: {
  dateIso: string;
  durationMinutes: number;
  priceUzs?: number;
  workingHours: WorkingHoursRule | null;
  exceptions: ScheduleExceptionRule[];
  busyBookings: BusyInterval[];
  now?: Date;
  stepMinutes?: number;
  minLeadMinutes?: number;
}): DaySlotsResult {
  const {
    dateIso,
    durationMinutes,
    priceUzs = 0,
    workingHours,
    exceptions,
    busyBookings,
    now = new Date(),
    stepMinutes = SLOT_STEP_MINUTES,
    minLeadMinutes = MIN_LEAD_MINUTES,
  } = params;

  // 1. Блокирующие исключения имеют высший приоритет
  const blockingException = exceptions.find(
    (ex) =>
      ex.type === ExceptionType.VACATION ||
      ex.type === ExceptionType.SICK_LEAVE ||
      ex.type === ExceptionType.DAY_OFF,
  );

  if (blockingException) {
    const reason = blockingException.type as ClosedReason;
    return {
      date: dateIso,
      durationMinutes,
      priceUzs,
      isWorkingDay: false,
      closedReason: reason,
      closedLabel: CLOSED_REASON_LABELS[reason],
      slots: [],
      availableTimes: [],
    };
  }

  // 2. Определяем рабочее окно (CUSTOM_HOURS переопределяет регулярный график)
  const customHours = exceptions.find(
    (ex) =>
      ex.type === ExceptionType.CUSTOM_HOURS && ex.startTime && ex.endTime,
  );

  let workStartStr: string;
  let workEndStr: string;

  if (customHours && customHours.startTime && customHours.endTime) {
    workStartStr = customHours.startTime;
    workEndStr = customHours.endTime;
  } else if (!workingHours) {
    return {
      date: dateIso,
      durationMinutes,
      priceUzs,
      isWorkingDay: false,
      closedReason: "NO_SCHEDULE",
      closedLabel: CLOSED_REASON_LABELS.NO_SCHEDULE,
      slots: [],
      availableTimes: [],
    };
  } else if (!workingHours.isWorking) {
    return {
      date: dateIso,
      durationMinutes,
      priceUzs,
      isWorkingDay: false,
      closedReason: "REGULAR_DAY_OFF",
      closedLabel: CLOSED_REASON_LABELS.REGULAR_DAY_OFF,
      slots: [],
      availableTimes: [],
    };
  } else {
    workStartStr = workingHours.startTime;
    workEndStr = workingHours.endTime;
  }

  const workStart = parseTimeToMinutes(workStartStr);
  const workEnd = parseTimeToMinutes(workEndStr);

  if (workEnd <= workStart || workEnd - workStart < durationMinutes) {
    return {
      date: dateIso,
      durationMinutes,
      priceUzs,
      isWorkingDay: false,
      closedReason: "NO_SCHEDULE",
      closedLabel: CLOSED_REASON_LABELS.NO_SCHEDULE,
      slots: [],
      availableTimes: [],
    };
  }

  // 3. Собираем перерывы: регулярный обед + EXTRA_BREAK
  const breaks: { start: number; end: number }[] = [];
  if (
    !customHours &&
    workingHours?.breakStart &&
    workingHours?.breakEnd
  ) {
    const bStart = parseTimeToMinutes(workingHours.breakStart);
    const bEnd = parseTimeToMinutes(workingHours.breakEnd);
    if (bEnd > bStart) {
      breaks.push({ start: bStart, end: bEnd });
    }
  }

  for (const ex of exceptions) {
    if (ex.type === ExceptionType.EXTRA_BREAK && ex.startTime && ex.endTime) {
      const bStart = parseTimeToMinutes(ex.startTime);
      const bEnd = parseTimeToMinutes(ex.endTime);
      if (bEnd > bStart) {
        breaks.push({ start: bStart, end: bEnd });
      }
    }
  }

  // 4. Переводим активные брони в UTC-диапазоны миллисекунд
  const busyRanges = busyBookings.map((b) => ({
    startMs: b.startsAt.getTime(),
    endMs: b.endsAt.getTime(),
  }));

  const minAllowedStartMs = now.getTime() + minLeadMinutes * 60_000;
  const slots: ComputedSlot[] = [];
  const availableTimes: string[] = [];

  for (
    let startMin = workStart;
    startMin + durationMinutes <= workEnd;
    startMin += stepMinutes
  ) {
    const endMin = startMin + durationMinutes;
    const time = minutesToTime(startMin);
    const startsAtDate = salonDateTimeToUtc(dateIso, time);
    const endsAtDate = new Date(startsAtDate.getTime() + durationMinutes * 60_000);
    const startsAtMs = startsAtDate.getTime();
    const endsAtMs = endsAtDate.getTime();

    const hitsBreak = breaks.some((br) =>
      intervalsOverlap(startMin, endMin, br.start, br.end),
    );
    if (hitsBreak) {
      continue;
    }

    const isTooSoon = startsAtMs < minAllowedStartMs;
    const hitsBooking = busyRanges.some(
      (br) => startsAtMs < br.endMs && br.startMs < endsAtMs,
    );

    const available = !isTooSoon && !hitsBooking;
    const hour = Math.floor(startMin / 60);
    const period: ComputedSlot["period"] =
      hour < 12 ? "morning" : hour < 17 ? "day" : "evening";

    slots.push({
      time,
      startsAt: startsAtDate.toISOString(),
      endsAt: endsAtDate.toISOString(),
      available,
      period,
    });

    if (available) {
      availableTimes.push(time);
    }
  }

  return {
    date: dateIso,
    durationMinutes,
    priceUzs,
    isWorkingDay: true,
    closedReason: null,
    closedLabel: null,
    slots,
    availableTimes,
  };
}

export async function resolveBarberAndService(params: {
  barberId?: string;
  barberSlug?: string;
  serviceId?: string;
  serviceSlug?: string;
}) {
  const barber = await prisma.barber.findFirst({
    where: {
      isActive: true,
      ...(params.barberId
        ? { id: params.barberId }
        : params.barberSlug
          ? { slug: params.barberSlug }
          : {}),
    },
  });

  if (!barber) return { barber: null, service: null, durationMinutes: 0, priceUzs: 0 };

  const service = params.serviceId || params.serviceSlug
    ? await prisma.service.findFirst({
        where: {
          isActive: true,
          ...(params.serviceId
            ? { id: params.serviceId }
            : { slug: params.serviceSlug }),
        },
      })
    : await prisma.service.findFirst({
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
      });

  if (!service) {
    return { barber, service: null, durationMinutes: 0, priceUzs: 0 };
  }

  const override = await prisma.barberService.findUnique({
    where: {
      barberId_serviceId: {
        barberId: barber.id,
        serviceId: service.id,
      },
    },
  });

  return {
    barber,
    service,
    durationMinutes: override?.customDurationMinutes ?? service.durationMinutes,
    priceUzs: override?.customPriceUzs ?? service.priceUzs,
  };
}

export async function getBarberDaySlots(params: {
  barberId: string;
  serviceId?: string;
  serviceSlug?: string;
  dateIso: string;
  excludeBookingId?: string;
  now?: Date;
}): Promise<DaySlotsResult & { barberId: string; serviceId: string }> {
  const now = params.now ?? new Date();
  const { barber, service, durationMinutes, priceUzs } =
    await resolveBarberAndService({
      barberId: params.barberId,
      serviceId: params.serviceId,
      serviceSlug: params.serviceSlug,
    });

  if (!barber || !service) {
    return {
      barberId: params.barberId,
      serviceId: params.serviceId ?? "",
      date: params.dateIso,
      durationMinutes: 60,
      priceUzs: 0,
      isWorkingDay: false,
      closedReason: "NO_SCHEDULE",
      closedLabel: "Мастер или услуга не найдены",
      slots: [],
      availableTimes: [],
    };
  }

  const dayOfWeek = getSalonDayOfWeek(params.dateIso);
  const dateOnly = dateIsoToUtcMidnight(params.dateIso);
  const { startUtc, endUtc } = getSalonDayRangeUtc(params.dateIso);

  const [workingHours, exceptions, activeBookings] = await Promise.all([
    prisma.barberWorkingHours.findUnique({
      where: {
        barberId_dayOfWeek: {
          barberId: barber.id,
          dayOfWeek,
        },
      },
    }),
    prisma.scheduleException.findMany({
      where: {
        barberId: barber.id,
        status: ExceptionStatus.APPROVED,
        startDate: { lte: dateOnly },
        endDate: { gte: dateOnly },
      },
    }),
    prisma.booking.findMany({
      where: {
        barberId: barber.id,
        ...(params.excludeBookingId ? { id: { not: params.excludeBookingId } } : {}),
        startsAt: { lt: endUtc },
        endsAt: { gt: startUtc },
        OR: [
          { status: "CONFIRMED" },
          {
            status: "PENDING",
            OR: [{ paymentExpiresAt: null }, { paymentExpiresAt: { gt: now } }],
          },
        ],
      },
      select: { startsAt: true, endsAt: true },
    }),
  ]);

  const result = computeAvailableSlots({
    dateIso: params.dateIso,
    durationMinutes,
    priceUzs,
    workingHours,
    exceptions,
    busyBookings: activeBookings,
    now,
  });

  return {
    ...result,
    barberId: barber.id,
    serviceId: service.id,
  };
}

export async function findNearestAvailableSlot(
  barberId: string,
  serviceId?: string,
  maxDays = 7,
  now: Date = new Date(),
): Promise<{ date: string; time: string; label: string } | null> {
  const todayIso = getSalonDateString(now);

  for (let i = 0; i < maxDays; i++) {
    const dateIso = addDaysToDateIso(todayIso, i);
    const dayResult = await getBarberDaySlots({
      barberId,
      serviceId,
      dateIso,
      now,
    });
    const firstTime = dayResult.availableTimes[0];
    if (firstTime) {
      const prefix =
        i === 0 ? "Сегодня" : i === 1 ? "Завтра" : formatSalonDateRu(dateIso);
      return {
        date: dateIso,
        time: firstTime,
        label: `${prefix} · ${firstTime}`,
      };
    }
  }

  return null;
}

export async function findAlternativeOptions(params: {
  barberId: string;
  serviceId: string;
  dateIso: string;
  preferredTime?: string;
  now?: Date;
}): Promise<AlternativeOptions> {
  const now = params.now ?? new Date();
  const sameDay = await getBarberDaySlots({
    barberId: params.barberId,
    serviceId: params.serviceId,
    dateIso: params.dateIso,
    now,
  });

  let sameDayTimes = sameDay.availableTimes;
  if (params.preferredTime && sameDayTimes.length > 0) {
    const prefMin = parseTimeToMinutes(params.preferredTime);
    sameDayTimes = [...sameDayTimes]
      .filter((t) => t !== params.preferredTime)
      .sort(
        (a, b) =>
          Math.abs(parseTimeToMinutes(a) - prefMin) -
          Math.abs(parseTimeToMinutes(b) - prefMin),
      )
      .slice(0, 5);
  } else {
    sameDayTimes = sameDayTimes.slice(0, 5);
  }

  // Ближайшие другие доступные дни у этого же барбера
  const nextAvailableDays: AlternativeOptions["nextAvailableDays"] = [];
  for (let offset = 1; offset <= 7 && nextAvailableDays.length < 3; offset++) {
    const candidateDate = addDaysToDateIso(params.dateIso, offset);
    const dayRes = await getBarberDaySlots({
      barberId: params.barberId,
      serviceId: params.serviceId,
      dateIso: candidateDate,
      now,
    });
    if (dayRes.availableTimes.length > 0) {
      nextAvailableDays.push({
        date: candidateDate,
        label: formatSalonDateRu(candidateDate),
        times: dayRes.availableTimes.slice(0, 4),
      });
    }
  }

  // Другие свободные мастера на ту же дату
  const otherBarberRows = await prisma.barber.findMany({
    where: {
      isActive: true,
      id: { not: params.barberId },
    },
    orderBy: { sortOrder: "asc" },
    take: 6,
  });

  const otherChecks = await Promise.all(
    otherBarberRows.map(async (b) => {
      const res = await getBarberDaySlots({
        barberId: b.id,
        serviceId: params.serviceId,
        dateIso: params.dateIso,
        now,
      });
      return { barber: b, res };
    }),
  );

  const otherBarbers = otherChecks
    .filter(({ res }) => res.availableTimes.length > 0)
    .sort((a, b) => {
      if (!params.preferredTime) return 0;
      const aHas = a.res.availableTimes.includes(params.preferredTime) ? 0 : 1;
      const bHas = b.res.availableTimes.includes(params.preferredTime) ? 0 : 1;
      return aHas - bHas;
    })
    .slice(0, 3)
    .map(({ barber, res }) => ({
      barberId: barber.id,
      slug: barber.slug,
      name: barber.name,
      grade: barber.grade,
      availableTimes:
        params.preferredTime && res.availableTimes.includes(params.preferredTime)
          ? [params.preferredTime, ...res.availableTimes.filter((t) => t !== params.preferredTime).slice(0, 2)]
          : res.availableTimes.slice(0, 3),
    }));

  return {
    sameDayTimes,
    nextAvailableDays,
    otherBarbers,
  };
}
