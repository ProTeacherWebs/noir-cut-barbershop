const telegramBotUsername =
  process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME?.trim() || "noirbarbershop17_bot";

export const siteConfig = {
  name: "NOIR CUT",
  shortName: "NC",
  tagline: "Мужской клуб и барбершоп",
  city: "Ташкент",
  cityCode: "TSK",
  address: "ул. Тараса Шевченко, 24А, Ташкент",
  district: "Мирабадский район",
  coordinates: "41.3046° N, 69.2775° E",
  phone: "+998 71 200 44 88",
  phoneHref: "tel:+998712004488",
  email: "concierge@noircut.uz",
  timezone: "Asia/Tashkent",
  currency: "UZS",
  openHour: 10,
  closeHour: 21,
  workingHoursLabel: "Ежедневно · 10:00 — 21:00",
  telegramBotUsername,
  telegramBotUrl: `https://t.me/${telegramBotUsername}`,
  telegramMiniAppUrl: `https://t.me/${telegramBotUsername}/app`,
  instagramUrl: "https://instagram.com/noircut.tashkent",
  instagramHandle: "@noircut.tashkent",
  mapEmbedUrl:
    "https://www.openstreetmap.org/export/embed.html?bbox=69.2695%2C41.2996%2C69.2855%2C41.3096&layer=mapnik&marker=41.3046%2C69.2775",
  mapRouteUrl:
    "https://www.google.com/maps/search/?api=1&query=41.3046,69.2775",
  stats: {
    rating: "4.98",
    reviewsCount: 412,
    mastersCount: 8,
    visitsTotal: "12 400+",
  },
} as const;

export function formatPriceUzs(amount: number): string {
  return `${amount.toLocaleString("ru-RU").replace(/\u00a0/g, " ")} ${siteConfig.currency}`;
}

export function isSalonOpenNow(date: Date = new Date()): {
  isOpen: boolean;
  label: string;
} {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: siteConfig.timezone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  const [hourStr, minuteStr] = formatter.format(date).split(":");
  const hour = Number.parseInt(hourStr ?? "12", 10);
  const minute = Number.parseInt(minuteStr ?? "0", 10);
  const currentMinutes = hour * 60 + minute;
  const openMinutes = siteConfig.openHour * 60;
  const closeMinutes = siteConfig.closeHour * 60;

  if (currentMinutes >= openMinutes && currentMinutes < closeMinutes) {
    return {
      isOpen: true,
      label: `Открыто до ${siteConfig.closeHour}:00`,
    };
  }

  return {
    isOpen: false,
    label: `Откроется в ${siteConfig.openHour}:00`,
  };
}
