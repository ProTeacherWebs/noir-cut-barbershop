import { BookingStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { handleAdminDbError } from "@/lib/admin-errors";
import { requireBarber } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { utcToSalonDateAndTime } from "@/lib/time";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireBarber();
  if (auth.errorResponse) return auth.errorResponse;
  const barberId = auth.session.barberId!;

  try {
    const { id: clientId } = await context.params;

    // Строгая изоляция: мастер видит только клиентов, у которых есть записи именно к нему
    const bookings = await prisma.booking.findMany({
      where: { barberId, clientId },
      include: {
        service: { select: { id: true, name: true } },
      },
      orderBy: { startsAt: "desc" },
    });

    if (bookings.length === 0) {
      return NextResponse.json(
        { error: "Клиент не найден в вашей истории визитов" },
        { status: 404 },
      );
    }

    const [client, noteRow] = await Promise.all([
      prisma.client.findUnique({
        where: { id: clientId },
        select: {
          id: true,
          name: true,
          phone: true,
          telegramUsername: true,
        },
      }),
      prisma.barberClientNote.findUnique({
        where: {
          barberId_clientId: {
            barberId,
            clientId,
          },
        },
        select: {
          note: true,
          updatedAt: true,
        },
      }),
    ]);

    if (!client) {
      return NextResponse.json({ error: "Клиент не найден" }, { status: 404 });
    }

    let completedVisits = 0;
    let noShowCount = 0;
    let totalSpentUzs = 0;

    const history = bookings.map((b) => {
      if (b.status === BookingStatus.COMPLETED) {
        completedVisits += 1;
        totalSpentUzs += b.priceUzs;
      } else if (b.status === BookingStatus.NO_SHOW) {
        noShowCount += 1;
      }
      const { dateIso, time } = utcToSalonDateAndTime(b.startsAt);
      return {
        id: b.id,
        publicCode: b.publicCode,
        date: dateIso,
        time,
        serviceName: b.service.name,
        durationMinutes: b.durationMinutes,
        priceUzs: b.priceUzs,
        status: b.status,
        comment: b.comment,
      };
    });

    return NextResponse.json({
      client,
      note: noteRow?.note ?? "",
      noteUpdatedAt: noteRow?.updatedAt.toISOString() ?? null,
      summary: {
        totalVisits: bookings.length,
        completedVisits,
        noShowCount,
        totalSpentUzs,
      },
      bookings: history,
    });
  } catch (error) {
    return handleAdminDbError(error, "Не удалось загрузить карточку клиента");
  }
}
