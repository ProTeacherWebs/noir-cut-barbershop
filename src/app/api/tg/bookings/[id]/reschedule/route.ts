import { NextResponse } from "next/server";
import { handleAdminDbError } from "@/lib/admin-errors";
import {
  BookingConflictError,
  BookingNotFoundError,
  BookingValidationError,
  rescheduleBooking,
} from "@/lib/booking-service";
import { prisma } from "@/lib/prisma";
import { requireTelegramUser } from "@/lib/telegram-auth";
import { utcToSalonDateAndTime } from "@/lib/time";
import { rescheduleBookingSchema } from "@/lib/validation";

async function handleReschedule(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = requireTelegramUser(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await context.params;
    const tgId = String(auth.user.id);

    const existing = await prisma.booking.findUnique({
      where: { id },
      include: {
        client: { select: { telegramUserId: true, telegramChatId: true } },
      },
    });

    if (
      !existing ||
      (existing.client.telegramUserId !== tgId &&
        existing.client.telegramChatId !== tgId)
    ) {
      return NextResponse.json({ error: "Запись не найдена" }, { status: 404 });
    }

    const body = await req.json();
    const parsed = rescheduleBookingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Некорректная дата или время" },
        { status: 400 },
      );
    }

    const updated = await rescheduleBooking({
      bookingId: existing.id,
      newDate: parsed.data.date,
      newTime: parsed.data.time,
    });
    const { dateIso, time } = utcToSalonDateAndTime(updated.startsAt);

    return NextResponse.json({
      booking: {
        id: updated.id,
        publicCode: updated.publicCode,
        status: updated.status,
        date: dateIso,
        time,
      },
    });
  } catch (error) {
    if (error instanceof BookingConflictError) {
      return NextResponse.json(
        {
          error: error.message,
          reason: error.reason,
          freshSlots: error.freshSlots,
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
    return handleAdminDbError(error, "Не удалось перенести запись");
  }
}

export const PATCH = handleReschedule;
export const POST = handleReschedule;
