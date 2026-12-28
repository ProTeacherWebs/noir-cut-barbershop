import { BookingStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { handleAdminDbError } from "@/lib/admin-errors";
import { adminBookingPatchSchema } from "@/lib/admin-validation";
import { requireAdmin } from "@/lib/auth";
import {
  BookingConflictError,
  BookingNotFoundError,
  BookingValidationError,
  cancelBooking,
  rescheduleBooking,
} from "@/lib/booking-service";
import { prisma } from "@/lib/prisma";
import { utcToSalonDateAndTime } from "@/lib/time";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = adminBookingPatchSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Некорректные данные обновления",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const payload = parsed.data;

    if (payload.action === "reschedule") {
      const booking = await rescheduleBooking({
        bookingId: id,
        newDate: payload.date,
        newTime: payload.time,
      });
      const { dateIso, time } = utcToSalonDateAndTime(booking.startsAt);
      return NextResponse.json({ booking: { ...booking, date: dateIso, time } });
    }

    if (payload.action === "cancel") {
      const booking = await cancelBooking({
        bookingId: id,
        reason: payload.reason || "Отменено администратором",
      });
      return NextResponse.json({ booking });
    }

    const updated = await prisma.booking.update({
      where: { id },
      data: {
        status: payload.status as BookingStatus,
        ...(payload.status === "COMPLETED" ? { completedAt: new Date() } : {}),
        ...(payload.paymentStatus !== undefined
          ? { paymentStatus: payload.paymentStatus }
          : {}),
        ...(payload.comment !== undefined
          ? { comment: payload.comment?.trim() || null }
          : {}),
      },
      include: {
        barber: { select: { id: true, name: true, slug: true, grade: true } },
        service: { select: { id: true, name: true, slug: true } },
        client: { select: { id: true, name: true, phone: true } },
      },
    });

    const { dateIso, time } = utcToSalonDateAndTime(updated.startsAt);
    return NextResponse.json({ booking: { ...updated, date: dateIso, time } });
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
    return handleAdminDbError(error, "Не удалось обновить запись");
  }
}
