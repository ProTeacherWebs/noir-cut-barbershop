export const SALON_TIMEZONE = process.env.SALON_TIMEZONE || "Asia/Tashkent";
/** Asia/Tashkent = UTC+5 (без перехода на летнее время) */
export const SALON_UTC_OFFSET_MINUTES = 300;
export const SLOT_STEP_MINUTES = 30;
export const MIN_LEAD_MINUTES = 30;

const WEEKDAYS_SHORT = ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"];
const MONTHS_SHORT = [
  "янв",
  "фев",
  "мар",
  "апр",
  "май",
  "июн",
  "июл",
  "авг",
  "сен",
  "окт",
  "ноя",
  "дек",
];

export interface SalonDayOption {
  iso: string;
  label: string;
  dayName: string;
  dayNumber: string;
  monthShort: string;
}

export function parseTimeToMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(":");
  const h = Number.parseInt(hStr ?? "0", 10);
  const m = Number.parseInt(mStr ?? "0", 10);
  return h * 60 + m;
}

export function minutesToTime(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function getSalonDateString(date: Date = new Date()): string {
  const shifted = new Date(date.getTime() + SALON_UTC_OFFSET_MINUTES * 60_000);
  return shifted.toISOString().slice(0, 10);
}

export function getSalonDayOfWeek(dateIso: string): number {
  const [y, m, d] = dateIso.split("-").map(Number);
  return new Date(Date.UTC(y ?? 2026, (m ?? 1) - 1, d ?? 1)).getUTCDay();
}

export function dateIsoToUtcMidnight(dateIso: string): Date {
  const [y, m, d] = dateIso.split("-").map(Number);
  return new Date(Date.UTC(y ?? 2026, (m ?? 1) - 1, d ?? 1, 0, 0, 0, 0));
}

export function addDaysToDateIso(dateIso: string, deltaDays: number): string {
  const base = dateIsoToUtcMidnight(dateIso);
  base.setUTCDate(base.getUTCDate() + deltaDays);
  return base.toISOString().slice(0, 10);
}

export function salonDateTimeToUtc(dateIso: string, hhmm: string): Date {
  const [y, m, d] = dateIso.split("-").map(Number);
  const mins = parseTimeToMinutes(hhmm);
  const h = Math.floor(mins / 60);
  const min = mins % 60;
  const utcMs =
    Date.UTC(y ?? 2026, (m ?? 1) - 1, d ?? 1, h, min, 0, 0) -
    SALON_UTC_OFFSET_MINUTES * 60_000;
  return new Date(utcMs);
}

export function utcToSalonDateAndTime(date: Date): { dateIso: string; time: string } {
  const shifted = new Date(date.getTime() + SALON_UTC_OFFSET_MINUTES * 60_000);
  const iso = shifted.toISOString();
  return {
    dateIso: iso.slice(0, 10),
    time: iso.slice(11, 16),
  };
}

export function getSalonDayRangeUtc(dateIso: string): { startUtc: Date; endUtc: Date } {
  const startUtc = salonDateTimeToUtc(dateIso, "00:00");
  const endUtc = new Date(startUtc.getTime() + 86_400_000);
  return { startUtc, endUtc };
}

export function formatSalonDateRu(dateIso: string): string {
  const [y, m, d] = dateIso.split("-").map(Number);
  const dt = new Date(Date.UTC(y ?? 2026, (m ?? 1) - 1, d ?? 1));
  const dayName = WEEKDAYS_SHORT[dt.getUTCDay()] ?? "";
  const dayNum = String(dt.getUTCDate()).padStart(2, "0");
  const monthShort = MONTHS_SHORT[dt.getUTCMonth()] ?? "";
  return `${dayName}, ${dayNum} ${monthShort}`;
}

export function getUpcomingSalonDays(count = 7, now: Date = new Date()): SalonDayOption[] {
  const todayIso = getSalonDateString(now);
  const result: SalonDayOption[] = [];

  for (let i = 0; i < count; i++) {
    const iso = addDaysToDateIso(todayIso, i);
    const dt = dateIsoToUtcMidnight(iso);
    const dayName = WEEKDAYS_SHORT[dt.getUTCDay()] ?? "";
    const dayNumber = String(dt.getUTCDate()).padStart(2, "0");
    const monthShort = MONTHS_SHORT[dt.getUTCMonth()] ?? "";
    const label =
      i === 0 ? "Сегодня" : i === 1 ? "Завтра" : `${dayName}, ${dayNumber} ${monthShort}`;
    result.push({ iso, label, dayName, dayNumber, monthShort });
  }

  return result;
}

export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("998") && digits.length === 12) {
    return `+${digits}`;
  }
  if (digits.length === 9) {
    return `+998${digits}`;
  }
  return raw.trim().startsWith("+") ? `+${digits}` : `+${digits}`;
}
