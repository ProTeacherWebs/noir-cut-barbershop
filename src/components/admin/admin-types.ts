export const BOOKING_STATUS_META: Record<
  string,
  { label: string; className: string }
> = {
  PENDING: {
    label: "Ожидает оплаты",
    className: "border-[#c98e4b]/40 bg-[#c98e4b]/12 text-[#e6ba83]",
  },
  CONFIRMED: {
    label: "Подтверждена",
    className: "border-brass/40 bg-brass/12 text-brass",
  },
  COMPLETED: {
    label: "Завершена",
    className: "border-[#4e8a6e]/40 bg-[#4e8a6e]/15 text-[#8ccba9]",
  },
  CANCELLED: {
    label: "Отменена",
    className: "border-white/15 bg-white/[0.04] text-ash",
  },
  NO_SHOW: {
    label: "Неявка",
    className: "border-[#b4534e]/40 bg-[#b4534e]/15 text-[#e69e9a]",
  },
};

export const PAYMENT_STATUS_META: Record<
  string,
  { label: string; className: string }
> = {
  NOT_REQUIRED: { label: "На месте", className: "text-ash" },
  PENDING: { label: "Ожидает", className: "text-[#e6ba83]" },
  PAID: { label: "Оплачено", className: "text-[#8ccba9]" },
  FAILED: { label: "Ошибка", className: "text-[#e69e9a]" },
  EXPIRED: { label: "Истекло", className: "text-ash" },
  REFUNDED: { label: "Возврат", className: "text-[#c9c3b8]" },
};

export const BOOKING_SOURCE_LABELS: Record<string, string> = {
  WEB: "Сайт",
  MINI_APP: "Mini App",
  BOT_AI: "ИИ-бот",
  ADMIN: "Админка",
};

export const EXCEPTION_TYPE_META: Record<
  string,
  { label: string; needsTime: boolean; className: string }
> = {
  DAY_OFF: {
    label: "Выходной",
    needsTime: false,
    className: "border-[#b4534e]/35 bg-[#b4534e]/12 text-[#e69e9a]",
  },
  VACATION: {
    label: "Отпуск",
    needsTime: false,
    className: "border-[#c98e4b]/35 bg-[#c98e4b]/12 text-[#e6ba83]",
  },
  SICK_LEAVE: {
    label: "Больничный",
    needsTime: false,
    className: "border-[#b4534e]/35 bg-[#b4534e]/12 text-[#e69e9a]",
  },
  CUSTOM_HOURS: {
    label: "Особые часы",
    needsTime: true,
    className: "border-brass/35 bg-brass/12 text-brass",
  },
  EXTRA_BREAK: {
    label: "Доп. перерыв",
    needsTime: true,
    className: "border-white/15 bg-white/[0.06] text-stone",
  },
};

export const EXCEPTION_STATUS_META: Record<
  string,
  { label: string; className: string }
> = {
  APPROVED: {
    label: "Утверждено",
    className: "border-[#4e8a6e]/40 bg-[#4e8a6e]/15 text-[#8ccba9]",
  },
  PENDING: {
    label: "На проверке",
    className: "border-[#c98e4b]/45 bg-[#c98e4b]/15 text-[#e6ba83]",
  },
  REJECTED: {
    label: "Отклонено",
    className: "border-[#b4534e]/40 bg-[#b4534e]/15 text-[#e69e9a]",
  },
};

export const WEEKDAYS_ORDERED = [
  { dayOfWeek: 1, label: "Понедельник", short: "Пн" },
  { dayOfWeek: 2, label: "Вторник", short: "Вт" },
  { dayOfWeek: 3, label: "Среда", short: "Ср" },
  { dayOfWeek: 4, label: "Четверг", short: "Чт" },
  { dayOfWeek: 5, label: "Пятница", short: "Пт" },
  { dayOfWeek: 6, label: "Суббота", short: "Сб" },
  { dayOfWeek: 0, label: "Воскресенье", short: "Вс" },
];

export const BARBER_AVATAR_PRESETS = [
  "/images/barber-timur.jpg",
  "/images/barber-artur.jpg",
  "/images/barber-ruslan.jpg",
  "/images/barber-daniel.jpg",
  "/images/barber-mark.jpg",
  "/images/barber-aziz.jpg",
  "/images/barber-ilya.jpg",
  "/images/barber-sardor.jpg",
];
