import {
  BookingSource,
  BookingStatus,
  PaymentStatus,
  type Prisma,
} from "@prisma/client";
import { NextResponse } from "next/server";
import { handleAdminDbError } from "@/lib/admin-errors";
import { requireAdmin } from "@/lib/auth";
import {
  BookingConflictError,
  BookingNotFoundError,
  BookingValidationError,
  createBooking,
} from "@/lib/booking-service";
import { prisma } from "@/lib/prisma";
import { getSalonDayRangeUtc, utcToSalonDateAndTime } from "@/lib/time";
import { createBookingSchema, dateIsoSchema } from "@/lib/validation";

const VALID_STATUSES = new Set<string>(Object.values(BookingStatus));
const VALID_SOURCES = new Set<string>(Object.values(BookingSource));
const VALID_PAYMENT_STATUSES = new Set<string>(Object.values(PaymentStatus));

export async function GET(req: Request) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const url = new URL(req.url);
    const from = url.searchParams.get("from");
    const to = url.searchParams.get("to");
    const barberId = url.searchParams.get("barberId");
    const status = url.searchParams.get("status");
    const source = url.searchParams.get("source");
    const paymentStatus = url.searchParams.get("paymentStatus");
    const search = url.searchParams.get("search")?.trim();

    const where: Prisma.BookingWhereInput = {};

    if (from && dateIsoSchema.safeParse(from).success && to && dateIsoSchema.safeParse(to).success) {
      const { startUtc } = getSalonDayRangeUtc(from);
      const { endUtc } = getSalonDayRangeUtc(to);
      where.startsAt = { gte: startUtc, lt: endUtc };
    } else if (from && dateIsoSchema.safeParse(from).success) {
      where.startsAt = { gte: getSalonDayRangeUtc(from).startUtc };
    } else if (to && dateIsoSchema.safeParse(to).success) {
      where.startsAt = { lt: getSalonDayRangeUtc(to).endUtc };
    }

    if (barberId && barberId !== "all") {
      where.barberId = barberId;
    }
    if (status && VALID_STATUSES.has(status)) {
      where.status = status as BookingStatus;
    }
    if (source && VALID_SOURCES.has(source)) {
      where.source = source as BookingSource;
    }
    if (paymentStatus && VALID_PAYMENT_STATUSES.has(paymentStatus)) {
      where.paymentStatus = paymentStatus as PaymentStatus;
    }
    if (search) {
      where.OR = [
        { publicCode: { contains: search, mode: "insensitive" } },
        { client: { name: { contains: search, mode: "insensitive" } } },
        { client: { phone: { contains: search, mode: "insensitive" } } },
      ];
    }

    const [rows, barbers, services] = await Promise.all([
      prisma.booking.findMany({
        where,
        include: {
          barber: { select: { id: true, name: true, slug: true, grade: true } },
          service: { select: { id: true, name: true, slug: true } },
          client: {
            select: {
              id: true,
              name: true,
              phone: true,
              telegramUsername: true,
              telegramChatId: true,
            },
          },
          payments: {
            select: {
              id: true,
              status: true,
              amountTiyin: true,
              paidAt: true,
            },
          },
        },
        orderBy: { startsAt: "asc" },
        take: 300,
      }),
      prisma.barber.findMany({
        select: { id: true, name: true, slug: true, grade: true, isActive: true },
        orderBy: { sortOrder: "asc" },
      }),
      prisma.service.findMany({
        where: { isActive: true },
        select: { id: true, name: true, slug: true, durationMinutes: true, priceUzs: true },
        orderBy: { sortOrder: "asc" },
      }),
    ]);

    const statusCounts: Record<string, number> = {
      ALL: rows.length,
      PENDING: 0,
      CONFIRMED: 0,
      COMPLETED: 0,
      CANCELLED: 0,
      NO_SHOW: 0,
    };

    const bookings = rows.map((row) => {
      statusCounts[row.status] = (statusCounts[row.status] ?? 0) + 1;
      const { dateIso, time } = utcToSalonDateAndTime(row.startsAt);
      const end = utcToSalonDateAndTime(row.endsAt);
      return {
        id: row.id,
        publicCode: row.publicCode,
        status: row.status,
        source: row.source,
        paymentMethod: row.paymentMethod,
        paymentStatus: row.paymentStatus,
        date: dateIso,
        time,
        endTime: end.time,
        startsAt: row.startsAt.toISOString(),
        endsAt: row.endsAt.toISOString(),
        durationMinutes: row.durationMinutes,
        priceUzs: row.priceUzs,
        comment: row.comment,
        cancelReason: row.cancelReason,
        barber: row.barber,
        service: row.service,
        client: row.client,
        payments: row.payments,
      };
    });

    return NextResponse.json({
      bookings,
      statusCounts,
      barbers,
      services,
    });
  } catch (error) {
    return handleAdminDbError(error, "Не удалось загрузить записи");
  }
}

export async function POST(req: Request) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await req.json();
    const parsed = createBookingSchema.safeParse({
      ...body,
      source: BookingSource.ADMIN,
    });

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Проверьте поля записи",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    if (!parsed.data.barberId && !parsed.data.barberSlug) {
      return NextResponse.json({ error: "Выберите мастера" }, { status: 400 });
    }
    if (!parsed.data.serviceId && !parsed.data.serviceSlug) {
      return NextResponse.json({ error: "Выберите услугу" }, { status: 400 });
    }

    const booking = await createBooking({
      ...parsed.data,
      source: BookingSource.ADMIN,
    });
    const { dateIso, time } = utcToSalonDateAndTime(booking.startsAt);

    return NextResponse.json(
      {
        booking: {
          ...booking,
          date: dateIso,
          time,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof BookingConflictError) {
      return NextResponse.json(
        {
          error: error.message,
          reason: error.reason,
          freshSlots: error.freshSlots,
          alternatives: error.alternatives,
        },
        { status: 409 },
      );
    }
    if (error instanceof BookingNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    if (error instanceof BookingValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return handleAdminDbError(error, "Не удалось создать запись");
  }
}
