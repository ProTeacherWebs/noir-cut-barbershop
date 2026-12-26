import {
  BookingSource,
  BookingStatus,
  ExceptionStatus,
  ExceptionType,
  PaymentMethod,
  PaymentStatus,
  PrismaClient,
  UserRole,
} from "@prisma/client";
import bcrypt from "bcryptjs";
import {
  BARBERS,
  REVIEWS,
  SERVICE_CATEGORIES,
  SERVICES,
} from "../src/data/mock-barbershop";

const prisma = new PrismaClient();

function utcDateOnly(offsetDays: number): Date {
  const now = new Date();
  const base = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + offsetDays,
  );
  return new Date(base);
}

function tashkentTimestamp(offsetDays: number, hour: number, minute: number): Date {
  const now = new Date();
  const base = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + offsetDays,
    hour - 5,
    minute,
    0,
    0,
  );
  return new Date(base);
}

async function main() {
  console.log("Seeding NOIR CUT database...");

  // 1. Администратор
  const adminPasswordHash = await bcrypt.hash("Admin123!", 10);
  await prisma.user.upsert({
    where: { email: "admin@noircut.uz" },
    update: {
      name: "Администратор NOIR CUT",
      role: UserRole.ADMIN,
      isActive: true,
    },
    create: {
      email: "admin@noircut.uz",
      passwordHash: adminPasswordHash,
      name: "Администратор NOIR CUT",
      role: UserRole.ADMIN,
      isActive: true,
    },
  });

  // 2. Категории и услуги
  const categoryMap = new Map<string, string>();
  for (const cat of SERVICE_CATEGORIES) {
    const saved = await prisma.serviceCategory.upsert({
      where: { slug: cat.slug },
      update: {
        name: cat.name,
        description: cat.description,
        sortOrder: cat.sortOrder,
      },
      create: {
        name: cat.name,
        slug: cat.slug,
        description: cat.description,
        sortOrder: cat.sortOrder,
      },
    });
    categoryMap.set(cat.slug, saved.id);
  }

  const serviceMap = new Map<string, { id: string; priceUzs: number; durationMinutes: number }>();
  for (const srv of SERVICES) {
    const categoryId = categoryMap.get(srv.categorySlug);
    if (!categoryId) continue;

    const saved = await prisma.service.upsert({
      where: { slug: srv.slug },
      update: {
        categoryId,
        name: srv.name,
        shortNote: srv.shortNote,
        description: srv.description,
        durationMinutes: srv.durationMinutes,
        priceUzs: srv.priceUzs,
        isFeatured: srv.isFeatured,
        isActive: true,
        sortOrder: srv.sortOrder,
      },
      create: {
        categoryId,
        name: srv.name,
        slug: srv.slug,
        shortNote: srv.shortNote,
        description: srv.description,
        durationMinutes: srv.durationMinutes,
        priceUzs: srv.priceUzs,
        isFeatured: srv.isFeatured,
        isActive: true,
        sortOrder: srv.sortOrder,
      },
    });
    serviceMap.set(srv.slug, {
      id: saved.id,
      priceUzs: saved.priceUzs,
      durationMinutes: saved.durationMinutes,
    });
  }

  // 3. Барберы, их аккаунты ЛК, портфолио, привязка услуг и недельный график
  const barberPasswordHash = await bcrypt.hash("Barber123!", 10);
  const barberIdBySlug = new Map<string, string>();
  const barberIdByMockId = new Map<string, string>();

  for (const [idx, barber] of BARBERS.entries()) {
    const firstPart = barber.slug.split("-")[0] ?? `barber${idx + 1}`;
    const email = `${firstPart}@noircut.uz`;

    const user = await prisma.user.upsert({
      where: { email },
      update: {
        name: barber.name,
        role: UserRole.BARBER,
        isActive: true,
      },
      create: {
        email,
        passwordHash: barberPasswordHash,
        name: barber.name,
        role: UserRole.BARBER,
        isActive: true,
      },
    });

    const savedBarber = await prisma.barber.upsert({
      where: { slug: barber.slug },
      update: {
        userId: user.id,
        name: barber.name,
        grade: barber.grade,
        experienceYears: barber.experienceYears,
        bio: barber.bio,
        approach: barber.approach,
        specializations: barber.specializations,
        avatarUrl: barber.avatarUrl,
        sortOrder: barber.sortOrder,
        isActive: true,
        ratingAvg: barber.ratingAvg,
        reviewsCount: barber.reviewsCount,
      },
      create: {
        userId: user.id,
        slug: barber.slug,
        name: barber.name,
        grade: barber.grade,
        experienceYears: barber.experienceYears,
        bio: barber.bio,
        approach: barber.approach,
        specializations: barber.specializations,
        avatarUrl: barber.avatarUrl,
        sortOrder: barber.sortOrder,
        isActive: true,
        ratingAvg: barber.ratingAvg,
        reviewsCount: barber.reviewsCount,
      },
    });

    barberIdBySlug.set(barber.slug, savedBarber.id);
    barberIdByMockId.set(barber.id, savedBarber.id);

    // Портфолио (пересоздаём идемпотентно)
    await prisma.barberPortfolioImage.deleteMany({
      where: { barberId: savedBarber.id },
    });
    if (barber.portfolio.length > 0) {
      await prisma.barberPortfolioImage.createMany({
        data: barber.portfolio.map((img) => ({
          barberId: savedBarber.id,
          imageUrl: img.imageUrl,
          caption: img.caption,
          sortOrder: img.sortOrder,
        })),
      });
    }

    // Привязка всех услуг ко всем барберам (у Head/Director небольшая надбавка на фирменную стрижку)
    const premiumBoost =
      barber.grade === "Head Barber" ? 30000 : barber.grade === "Style Director" ? 20000 : 0;

    for (const [slug, srv] of serviceMap.entries()) {
      await prisma.barberService.upsert({
        where: {
          barberId_serviceId: {
            barberId: savedBarber.id,
            serviceId: srv.id,
          },
        },
        update: {
          customPriceUzs:
            premiumBoost > 0 && slug === "signature-cut"
              ? srv.priceUzs + premiumBoost
              : null,
        },
        create: {
          barberId: savedBarber.id,
          serviceId: srv.id,
          customPriceUzs:
            premiumBoost > 0 && slug === "signature-cut"
              ? srv.priceUzs + premiumBoost
              : null,
        },
      });
    }

    // Регулярный график (6 дней рабочих, 1 выходной по смещённому дню)
    const dayOff = idx % 7;
    for (let dayOfWeek = 0; dayOfWeek < 7; dayOfWeek++) {
      const isWorking = dayOfWeek !== dayOff;
      await prisma.barberWorkingHours.upsert({
        where: {
          barberId_dayOfWeek: {
            barberId: savedBarber.id,
            dayOfWeek,
          },
        },
        update: {
          isWorking,
          startTime: "10:00",
          endTime: "21:00",
          breakStart: "14:00",
          breakEnd: "15:00",
        },
        create: {
          barberId: savedBarber.id,
          dayOfWeek,
          isWorking,
          startTime: "10:00",
          endTime: "21:00",
          breakStart: "14:00",
          breakEnd: "15:00",
        },
      });
    }
  }

  // 4. Примеры исключений расписания (идемпотентно по barberId + reason)
  const sampleExceptions: {
    barberSlug: string;
    type: ExceptionType;
    status: ExceptionStatus;
    startOffset: number;
    endOffset: number;
    startTime?: string;
    endTime?: string;
    reason: string;
  }[] = [
    {
      barberSlug: "ruslan-sadykov",
      type: ExceptionType.DAY_OFF,
      status: ExceptionStatus.APPROVED,
      startOffset: 3,
      endOffset: 3,
      reason: "Seed: плановый выходной",
    },
    {
      barberSlug: "artur-karimov",
      type: ExceptionType.CUSTOM_HOURS,
      status: ExceptionStatus.APPROVED,
      startOffset: 4,
      endOffset: 4,
      startTime: "12:00",
      endTime: "22:00",
      reason: "Seed: продлённая вечерняя смена",
    },
    {
      barberSlug: "daniel-kim",
      type: ExceptionType.EXTRA_BREAK,
      status: ExceptionStatus.APPROVED,
      startOffset: 2,
      endOffset: 2,
      startTime: "17:00",
      endTime: "18:00",
      reason: "Seed: съёмка портфолио",
    },
    {
      barberSlug: "ilya-morozov",
      type: ExceptionType.VACATION,
      status: ExceptionStatus.APPROVED,
      startOffset: 10,
      endOffset: 13,
      reason: "Seed: короткий отпуск",
    },
  ];

  for (const ex of sampleExceptions) {
    const barberId = barberIdBySlug.get(ex.barberSlug);
    if (!barberId) continue;

    const existing = await prisma.scheduleException.findFirst({
      where: { barberId, reason: ex.reason },
    });
    if (!existing) {
      await prisma.scheduleException.create({
        data: {
          barberId,
          type: ex.type,
          status: ex.status,
          startDate: utcDateOnly(ex.startOffset),
          endDate: utcDateOnly(ex.endOffset),
          startTime: ex.startTime ?? null,
          endTime: ex.endTime ?? null,
          reason: ex.reason,
          createdByRole: UserRole.ADMIN,
        },
      });
    }
  }

  // 5. Клиенты, завершённые записи и отзывы (полное соответствие отзывам на сайте)
  const serviceIdByName = new Map<string, { id: string; priceUzs: number; durationMinutes: number }>();
  for (const srv of SERVICES) {
    const entry = serviceMap.get(srv.slug);
    if (entry) {
      serviceIdByName.set(srv.name, entry);
    }
  }

  for (const [idx, rev] of REVIEWS.entries()) {
    const barberId = barberIdByMockId.get(rev.barberId);
    const serviceEntry =
      serviceIdByName.get(rev.serviceName) ?? serviceMap.get("signature-cut");
    if (!barberId || !serviceEntry) continue;

    const phone = `+9989010000${String(idx + 1).padStart(2, "0")}`;
    const client = await prisma.client.upsert({
      where: { phone },
      update: { name: rev.clientName },
      create: {
        name: rev.clientName,
        phone,
      },
    });

    const publicCode = `NC-S${String(idx + 1).padStart(3, "0")}`;
    const linkToken = `seedtoken${String(idx + 1).padStart(4, "0")}`;
    const startsAt = tashkentTimestamp(-(idx + 2), 11 + (idx % 6), 0);
    const endsAt = new Date(
      startsAt.getTime() + serviceEntry.durationMinutes * 60_000,
    );

    const booking = await prisma.booking.upsert({
      where: { publicCode },
      update: {},
      create: {
        publicCode,
        linkToken,
        barberId,
        serviceId: serviceEntry.id,
        clientId: client.id,
        startsAt,
        endsAt,
        durationMinutes: serviceEntry.durationMinutes,
        priceUzs: serviceEntry.priceUzs,
        status: BookingStatus.COMPLETED,
        source: idx % 2 === 0 ? BookingSource.WEB : BookingSource.MINI_APP,
        paymentMethod:
          idx % 3 === 0 ? PaymentMethod.PAYCOM_TG : PaymentMethod.ON_SITE,
        paymentStatus:
          idx % 3 === 0 ? PaymentStatus.PAID : PaymentStatus.NOT_REQUIRED,
        completedAt: endsAt,
      },
    });

    await prisma.review.upsert({
      where: { bookingId: booking.id },
      update: {
        rating: rev.rating,
        comment: rev.comment,
        adminReply: rev.adminReply ?? null,
        isPublished: true,
      },
      create: {
        bookingId: booking.id,
        barberId,
        clientId: client.id,
        rating: rev.rating,
        comment: rev.comment,
        adminReply: rev.adminReply ?? null,
        isPublished: true,
      },
    });
  }

  // 6. Пара предстоящих подтверждённых записей (без пересечений)
  const upcomingSpecs = [
    {
      code: "NC-U001",
      token: "upcoming0001",
      barberSlug: "timur-alimov",
      serviceSlug: "noir-ritual",
      clientName: "Жасур А.",
      phone: "+998902000101",
      offsetDays: 1,
      hour: 11,
      minute: 0,
    },
    {
      code: "NC-U002",
      token: "upcoming0002",
      barberSlug: "artur-karimov",
      serviceSlug: "signature-cut",
      clientName: "Никита В.",
      phone: "+998902000102",
      offsetDays: 1,
      hour: 16,
      minute: 0,
    },
    {
      code: "NC-U003",
      token: "upcoming0003",
      barberSlug: "mark-volkov",
      serviceSlug: "scissor-cut",
      clientName: "Олег К.",
      phone: "+998902000103",
      offsetDays: 2,
      hour: 13,
      minute: 0,
    },
  ];

  for (const spec of upcomingSpecs) {
    const barberId = barberIdBySlug.get(spec.barberSlug);
    const serviceEntry = serviceMap.get(spec.serviceSlug);
    if (!barberId || !serviceEntry) continue;

    const client = await prisma.client.upsert({
      where: { phone: spec.phone },
      update: { name: spec.clientName },
      create: { name: spec.clientName, phone: spec.phone },
    });

    const startsAt = tashkentTimestamp(spec.offsetDays, spec.hour, spec.minute);
    const endsAt = new Date(
      startsAt.getTime() + serviceEntry.durationMinutes * 60_000,
    );

    await prisma.booking.upsert({
      where: { publicCode: spec.code },
      update: {},
      create: {
        publicCode: spec.code,
        linkToken: spec.token,
        barberId,
        serviceId: serviceEntry.id,
        clientId: client.id,
        startsAt,
        endsAt,
        durationMinutes: serviceEntry.durationMinutes,
        priceUzs: serviceEntry.priceUzs,
        status: BookingStatus.CONFIRMED,
        source: BookingSource.WEB,
        paymentMethod: PaymentMethod.ON_SITE,
        paymentStatus: PaymentStatus.NOT_REQUIRED,
      },
    });
  }

  const [users, barbersCount, servicesCount, bookingsCount, reviewsCount] =
    await Promise.all([
      prisma.user.count(),
      prisma.barber.count(),
      prisma.service.count(),
      prisma.booking.count(),
      prisma.review.count(),
    ]);

  console.log(
    `Seed done: users=${users}, barbers=${barbersCount}, services=${servicesCount}, bookings=${bookingsCount}, reviews=${reviewsCount}`,
  );
}

main()
  .catch((error) => {
    console.error("Seed error:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
