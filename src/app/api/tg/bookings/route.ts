import { BookingSource, BookingStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { handleAdminDbError } from "@/lib/admin-errors";
import {
  BookingConflictError,
  BookingNotFoundError,
  BookingValidationError,
  createBooking,
} from "@/lib/booking-service";
import { prisma } from "@/lib/prisma";
import { requireTelegramUser } from "@/lib/telegram-auth";
import { utcToSalonDateAndTime } from "@/lib/time";
import { createBookingSchema } from "@/lib/validation";

export async function GET(req: Request) {
  const auth = requireTelegramUser(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const tgId = String(auth.user.id);
    const client = await prisma.client.findFirst({
      where: {
        OR: [{ telegramUserId: tgId }, { telegramChatId: tgId }],
      },
      select: { id: true },
    });

    if (!client) {
      return NextResponse.json({ bookings: [] });
    }

    const rows = await prisma.booking.findMany({
      where: { clientId: client.id },
      include: {
        barber: { select: { id: true, name: true, slug: true, grade: true, avatarUrl: true } },
        service: { select: { id: true, name: true, slug: true } },
      },
      orderBy: { startsAt: "desc" },
      take: 30,
    });

    const bookings = rows.map((row) => {
      const { dateIso, time } = utcToSalonDateAndTime(row.startsAt);
      const end = utcToSalonDateAndTime(row.endsAt);
      const isActive =
        row.status === BookingStatus.PENDING ||
        row.status === BookingStatus.CONFIRMED;
      const isFuture = row.startsAt.getTime() > Date.now();
      return {
        id: row.id,
        publicCode: row.publicCode,
        status: row.status,
        paymentMethod: row.paymentMethod,
        paymentStatus: row.paymentStatus,
        date: dateIso,
        time,
        endTime: end.time,
        durationMinutes: row.durationMinutes,
        priceUzs: row.priceUzs,
        barber: row.barber,
        service: row.service,
        canReschedule: isActive && isFuture,
        canCancel: isActive && isFuture,
      };
    });

    return NextResponse.json({ bookings });
  } catch (error) {
    return handleAdminDbError(error, "Не удалось загрузить ваши записи");
  }
}

export async function POST(req: Request) {
  const auth = requireTelegramUser(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await req.json();
    const parsed = createBookingSchema.safeParse({
      ...body,
      source: BookingSource.MINI_APP,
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

    const tgId = String(auth.user.id);
    const booking = await createBooking({
      ...parsed.data,
      source: BookingSource.MINI_APP,
      telegramUserId: tgId,
      telegramChatId: tgId,
      telegramUsername: auth.user.username,
    });

    const { dateIso, time } = utcToSalonDateAndTime(booking.startsAt);
    return NextResponse.json(
      {
        booking: {
          id: booking.id,
          publicCode: booking.publicCode,
          linkToken: booking.linkToken,
          status: booking.status,
          paymentMethod: booking.paymentMethod,
          paymentStatus: booking.paymentStatus,
          date: dateIso,
          time,
          durationMinutes: booking.durationMinutes,
          priceUzs: booking.priceUzs,
          barber: booking.barber,
          service: booking.service,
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
