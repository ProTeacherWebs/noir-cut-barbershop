import { BookingStatus, type Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { handleAdminDbError } from "@/lib/admin-errors";
import { requireBarber } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  addDaysToDateIso,
  getSalonDateString,
  getSalonDayRangeUtc,
  utcToSalonDateAndTime,
} from "@/lib/time";
import { dateIsoSchema } from "@/lib/validation";

const VALID_STATUSES = new Set<string>(Object.values(BookingStatus));

export async function GET(req: Request) {
  const auth = await requireBarber();
  if (auth.errorResponse) return auth.errorResponse;
  const barberId = auth.session.barberId!;

  try {
    const url = new URL(req.url);
    const todayIso = getSalonDateString();
    const rawFrom = url.searchParams.get("from") || todayIso;
    const rawTo = url.searchParams.get("to") || addDaysToDateIso(todayIso, 6);
    const statusParam = url.searchParams.get("status");

    const fromParsed = dateIsoSchema.safeParse(rawFrom);
    const toParsed = dateIsoSchema.safeParse(rawTo);
    if (!fromParsed.success || !toParsed.success) {
      return NextResponse.json(
        { error: "Неверный формат даты (YYYY-MM-DD)" },
        { status: 400 },
      );
    }

    const { startUtc } = getSalonDayRangeUtc(fromParsed.data);
    const { endUtc } = getSalonDayRangeUtc(toParsed.data);

    const where: Prisma.BookingWhereInput = {
      barberId,
      startsAt: { gte: startUtc, lt: endUtc },
    };
    if (statusParam && VALID_STATUSES.has(statusParam)) {
      where.status = statusParam as BookingStatus;
    }

    const rows = await prisma.booking.findMany({
      where,
      include: {
        service: { select: { id: true, name: true, slug: true } },
        client: {
          select: {
            id: true,
            name: true,
            phone: true,
            telegramUsername: true,
            barberNotes: {
              where: { barberId },
              select: { note: true, updatedAt: true },
            },
          },
        },
      },
      orderBy: { startsAt: "asc" },
    });

    const counts = {
      total: rows.length,
      pending: 0,
      confirmed: 0,
      completed: 0,
      cancelled: 0,
      noShow: 0,
      todayCount: 0,
    };

    const bookings = rows.map((row) => {
      const { dateIso, time } = utcToSalonDateAndTime(row.startsAt);
      const end = utcToSalonDateAndTime(row.endsAt);

      if (dateIso === todayIso && row.status !== BookingStatus.CANCELLED) {
        counts.todayCount += 1;
      }
      switch (row.status) {
        case BookingStatus.PENDING:
          counts.pending += 1;
          break;
        case BookingStatus.CONFIRMED:
          counts.confirmed += 1;
          break;
        case BookingStatus.COMPLETED:
          counts.completed += 1;
          break;
        case BookingStatus.CANCELLED:
          counts.cancelled += 1;
          break;
        case BookingStatus.NO_SHOW:
          counts.noShow += 1;
          break;
      }

      const privateNote = row.client.barberNotes[0]?.note ?? null;

      return {
        id: row.id,
        publicCode: row.publicCode,
        status: row.status,
        source: row.source,
        paymentStatus: row.paymentStatus,
        date: dateIso,
        time,
        endTime: end.time,
        durationMinutes: row.durationMinutes,
        priceUzs: row.priceUzs,
        comment: row.comment,
        service: row.service,
        client: {
          id: row.client.id,
          name: row.client.name,
          phone: row.client.phone,
          telegramUsername: row.client.telegramUsername,
        },
        hasPrivateNote: Boolean(privateNote),
        privateNote,
      };
    });

    return NextResponse.json({
      bookings,
      counts,
      period: { from: fromParsed.data, to: toParsed.data },
    });
  } catch (error) {
    return handleAdminDbError(error, "Не удалось загрузить записи");
  }
}
