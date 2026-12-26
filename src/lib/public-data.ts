import {
  BARBERS,
  FEATURED_SERVICES,
  PRIMARY_NEXT_SLOT,
  REVIEWS,
  SERVICE_CATEGORIES,
  SERVICES,
  getBarberBySlug,
  getReviewsForBarber,
  type BarberItem,
  type ReviewItem,
  type ServiceCategoryItem,
  type ServiceItem,
} from "@/data/mock-barbershop";
import { prisma } from "@/lib/prisma";
import { findNearestAvailableSlot, getBarberDaySlots } from "@/lib/slots";
import { getUpcomingSalonDays } from "@/lib/time";

const DATE_FORMATTER = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Asia/Tashkent",
});

function hasDatabase(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

function mapCategory(row: {
  id: string;
  name: string;
  slug: string;
  description: string;
  sortOrder: number;
}): ServiceCategoryItem {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    sortOrder: row.sortOrder,
  };
}

function mapService(row: {
  id: string;
  categoryId: string;
  category: { slug: string };
  name: string;
  slug: string;
  shortNote: string;
  description: string;
  durationMinutes: number;
  priceUzs: number;
  isFeatured: boolean;
  sortOrder: number;
}): ServiceItem {
  return {
    id: row.id,
    categoryId: row.categoryId,
    categorySlug: row.category.slug,
    name: row.name,
    slug: row.slug,
    shortNote: row.shortNote,
    description: row.description,
    durationMinutes: row.durationMinutes,
    priceUzs: row.priceUzs,
    isFeatured: row.isFeatured,
    sortOrder: row.sortOrder,
  };
}

function formatNextSlot(
  startsAt: Date | null,
  fallbackIndex: number,
): { label: string; date: string; time: string } {
  const fallbackTimes = [
    "14:30",
    "16:00",
    "18:30",
    "11:00",
    "17:00",
    "19:00",
    "12:30",
    "15:00",
  ];
  const baseTime = fallbackTimes[fallbackIndex % fallbackTimes.length] ?? "15:00";

  const now = new Date();
  const todayIso = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tashkent",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);

  if (startsAt) {
    const slotDate = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Tashkent",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(startsAt);
    const slotTime = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Tashkent",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(startsAt);
    const labelPrefix = slotDate === todayIso ? "Сегодня" : "Ближайший";
    return { label: `${labelPrefix} · ${slotTime}`, date: slotDate, time: slotTime };
  }

  return {
    label: `${fallbackIndex % 2 === 0 ? "Сегодня" : "Завтра"} · ${baseTime}`,
    date: todayIso,
    time: baseTime,
  };
}

function mapBarber(
  row: {
    id: string;
    slug: string;
    name: string;
    grade: string;
    experienceYears: number;
    bio: string;
    approach: string;
    specializations: string[];
    avatarUrl: string;
    ratingAvg: number;
    reviewsCount: number;
    sortOrder: number;
    portfolio: {
      id: string;
      barberId: string;
      imageUrl: string;
      caption: string;
      sortOrder: number;
    }[];
  },
  index: number,
  defaultServiceSlug: string,
): BarberItem {
  const nextSlot = formatNextSlot(null, index);
  const mockMatch = BARBERS.find((b) => b.slug === row.slug);
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    grade: row.grade,
    experienceYears: row.experienceYears,
    bio: row.bio,
    approach: row.approach,
    specializations: row.specializations,
    avatarUrl: row.avatarUrl,
    ratingAvg: row.ratingAvg,
    reviewsCount: row.reviewsCount,
    nextSlotLabel: mockMatch?.nextSlotLabel ?? nextSlot.label,
    nextSlotDate: nextSlot.date,
    nextSlotTime: mockMatch?.nextSlotTime ?? nextSlot.time,
    nextSlotServiceSlug: mockMatch?.nextSlotServiceSlug ?? defaultServiceSlug,
    sortOrder: row.sortOrder,
    portfolio: row.portfolio,
  };
}

function mapReview(row: {
  id: string;
  barberId: string;
  rating: number;
  comment: string;
  adminReply: string | null;
  createdAt: Date;
  barber: { slug: string; name: string };
  client: { name: string };
  booking: { service: { name: string } };
}): ReviewItem {
  return {
    id: row.id,
    barberId: row.barberId,
    barberSlug: row.barber.slug,
    barberName: row.barber.name,
    clientName: row.client.name,
    serviceName: row.booking.service.name,
    rating: row.rating,
    comment: row.comment,
    dateLabel: DATE_FORMATTER.format(row.createdAt),
    adminReply: row.adminReply ?? undefined,
  };
}

export async function getPublicServicesData(): Promise<{
  categories: ServiceCategoryItem[];
  services: ServiceItem[];
}> {
  if (!hasDatabase()) {
    return { categories: SERVICE_CATEGORIES, services: SERVICES };
  }

  try {
    const [categories, services] = await Promise.all([
      prisma.serviceCategory.findMany({ orderBy: { sortOrder: "asc" } }),
      prisma.service.findMany({
        where: { isActive: true },
        include: { category: { select: { slug: true } } },
        orderBy: { sortOrder: "asc" },
      }),
    ]);

    if (categories.length === 0 || services.length === 0) {
      return { categories: SERVICE_CATEGORIES, services: SERVICES };
    }

    return {
      categories: categories.map(mapCategory),
      services: services.map(mapService),
    };
  } catch (error) {
    console.error("[public-data] getPublicServicesData fallback:", error);
    return { categories: SERVICE_CATEGORIES, services: SERVICES };
  }
}

export async function getPublicBarbers(): Promise<BarberItem[]> {
  if (!hasDatabase()) {
    return BARBERS;
  }

  try {
    const barbers = await prisma.barber.findMany({
      where: { isActive: true },
      include: {
        portfolio: { orderBy: { sortOrder: "asc" } },
      },
      orderBy: { sortOrder: "asc" },
    });

    if (barbers.length === 0) {
      return BARBERS;
    }

    const baseBarbers = barbers.map((barber, idx) =>
      mapBarber(barber, idx, "signature-cut"),
    );

    const nearestSlots = await Promise.all(
      baseBarbers.map((b) => findNearestAvailableSlot(b.id, undefined, 7)),
    );

    return baseBarbers.map((b, idx) => {
      const slot = nearestSlots[idx];
      if (!slot) return b;
      return {
        ...b,
        nextSlotLabel: slot.label,
        nextSlotDate: slot.date,
        nextSlotTime: slot.time,
      };
    });
  } catch (error) {
    console.error("[public-data] getPublicBarbers fallback:", error);
    return BARBERS;
  }
}

export async function getPublicBarberBySlug(slug: string): Promise<{
  barber: BarberItem | null;
  reviews: ReviewItem[];
  services: ServiceItem[];
  upcomingSlotGroups: {
    day: {
      iso: string;
      label: string;
      dayName: string;
      dayNumber: string;
      monthShort: string;
    };
    isWorkingDay: boolean;
    closedLabel: string | null;
    slots: string[];
  }[];
}> {
  const fallbackDays = getUpcomingSalonDays(2);
  if (!hasDatabase()) {
    const barber = getBarberBySlug(slug) ?? null;
    return {
      barber,
      reviews: barber ? getReviewsForBarber(barber.id) : [],
      services: SERVICES.slice(0, 6),
      upcomingSlotGroups: fallbackDays.map((day) => ({
        day,
        isWorkingDay: true,
        closedLabel: null,
        slots: ["11:00", "12:30", "15:00", "16:30", "18:00"],
      })),
    };
  }

  try {
    const row = await prisma.barber.findUnique({
      where: { slug },
      include: {
        portfolio: { orderBy: { sortOrder: "asc" } },
        reviews: {
          where: { isPublished: true },
          include: {
            barber: { select: { slug: true, name: true } },
            client: { select: { name: true } },
            booking: { select: { service: { select: { name: true } } } },
          },
          orderBy: { createdAt: "desc" },
        },
        services: {
          where: { service: { isActive: true } },
          include: {
            service: {
              include: { category: { select: { slug: true } } },
            },
          },
          orderBy: { service: { sortOrder: "asc" } },
        },
      },
    });

    if (!row || !row.isActive) {
      return { barber: null, reviews: [], services: [], upcomingSlotGroups: [] };
    }

    const mappedServices: ServiceItem[] = row.services.map((link) => ({
      ...mapService(link.service),
      priceUzs: link.customPriceUzs ?? link.service.priceUzs,
      durationMinutes: link.customDurationMinutes ?? link.service.durationMinutes,
    }));

    const firstServiceId = mappedServices[0]?.id;
    const [nearest, ...daySlotResults] = await Promise.all([
      findNearestAvailableSlot(row.id, firstServiceId, 7),
      ...fallbackDays.map((day) =>
        getBarberDaySlots({
          barberId: row.id,
          serviceId: firstServiceId,
          dateIso: day.iso,
        }),
      ),
    ]);

    const mappedBarber = mapBarber(
      row,
      row.sortOrder - 1,
      mappedServices[0]?.slug ?? "signature-cut",
    );

    if (nearest) {
      mappedBarber.nextSlotLabel = nearest.label;
      mappedBarber.nextSlotDate = nearest.date;
      mappedBarber.nextSlotTime = nearest.time;
    }

    return {
      barber: mappedBarber,
      reviews: row.reviews.map(mapReview),
      services: mappedServices.slice(0, 6),
      upcomingSlotGroups: fallbackDays.map((day, idx) => {
        const res = daySlotResults[idx];
        return {
          day,
          isWorkingDay: res?.isWorkingDay ?? false,
          closedLabel: res?.closedLabel ?? null,
          slots: (res?.availableTimes ?? []).slice(0, 8),
        };
      }),
    };
  } catch (error) {
    console.error("[public-data] getPublicBarberBySlug fallback:", error);
    const barber = getBarberBySlug(slug) ?? null;
    return {
      barber,
      reviews: barber ? getReviewsForBarber(barber.id) : [],
      services: SERVICES.slice(0, 6),
      upcomingSlotGroups: fallbackDays.map((day) => ({
        day,
        isWorkingDay: true,
        closedLabel: null,
        slots: ["11:00", "12:30", "15:00", "16:30", "18:00"],
      })),
    };
  }
}

export async function getPublicHomeData(): Promise<{
  featuredServices: ServiceItem[];
  totalServicesCount: number;
  barbers: BarberItem[];
  reviews: ReviewItem[];
  nextSlot: {
    barber: BarberItem;
    service: ServiceItem;
    dateLabel: string;
    time: string;
  };
}> {
  if (!hasDatabase()) {
    return {
      featuredServices: FEATURED_SERVICES,
      totalServicesCount: SERVICES.length,
      barbers: BARBERS,
      reviews: REVIEWS,
      nextSlot: PRIMARY_NEXT_SLOT,
    };
  }

  try {
    const [{ services }, barbers, reviewRows] = await Promise.all([
      getPublicServicesData(),
      getPublicBarbers(),
      prisma.review.findMany({
        where: { isPublished: true },
        include: {
          barber: { select: { slug: true, name: true } },
          client: { select: { name: true } },
          booking: { select: { service: { select: { name: true } } } },
        },
        orderBy: { createdAt: "desc" },
        take: 10,
      }),
    ]);

    const featuredServices = services.filter((s) => s.isFeatured);
    const reviews = reviewRows.length > 0 ? reviewRows.map(mapReview) : REVIEWS;
    const primaryBarber = barbers[0] ?? PRIMARY_NEXT_SLOT.barber;
    const primaryService =
      services.find((s) => s.slug === "noir-ritual") ??
      services[0] ??
      PRIMARY_NEXT_SLOT.service;

    return {
      featuredServices:
        featuredServices.length > 0 ? featuredServices : services.slice(0, 6),
      totalServicesCount: services.length,
      barbers,
      reviews,
      nextSlot: {
        barber: primaryBarber,
        service: primaryService,
        dateLabel: primaryBarber.nextSlotLabel.split(" · ")[0] ?? "Сегодня",
        time: primaryBarber.nextSlotTime,
      },
    };
  } catch (error) {
    console.error("[public-data] getPublicHomeData fallback:", error);
    return {
      featuredServices: FEATURED_SERVICES,
      totalServicesCount: SERVICES.length,
      barbers: BARBERS,
      reviews: REVIEWS,
      nextSlot: PRIMARY_NEXT_SLOT,
    };
  }
}

export async function getPublicBookingData(): Promise<{
  categories: ServiceCategoryItem[];
  services: ServiceItem[];
  barbers: BarberItem[];
}> {
  const [{ categories, services }, barbers] = await Promise.all([
    getPublicServicesData(),
    getPublicBarbers(),
  ]);
  return { categories, services, barbers };
}
