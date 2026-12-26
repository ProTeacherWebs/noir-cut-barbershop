import { NextResponse } from "next/server";
import {
  BookingConflictError,
  BookingNotFoundError,
  BookingValidationError,
  createBooking,
} from "@/lib/booking-service";
import { utcToSalonDateAndTime } from "@/lib/time";
import { createBookingSchema } from "@/lib/validation";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = createBookingSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Проверьте корректность заполнения формы",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    if (!parsed.data.barberId && !parsed.data.barberSlug) {
      return NextResponse.json(
        { error: "Не выбран мастер" },
        { status: 400 },
      );
    }
    if (!parsed.data.serviceId && !parsed.data.serviceSlug) {
      return NextResponse.json(
        { error: "Не выбрана услуга" },
        { status: 400 },
      );
    }

    const booking = await createBooking(parsed.data);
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
          paymentExpiresAt: booking.paymentExpiresAt?.toISOString() ?? null,
          date: dateIso,
          time,
          durationMinutes: booking.durationMinutes,
          priceUzs: booking.priceUzs,
          barber: booking.barber,
          service: booking.service,
          client: booking.client,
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

    console.error("[POST /api/bookings]", error);
    return NextResponse.json(
      { error: "Не удалось создать запись. Попробуйте ещё раз." },
      { status: 500 },
    );
  }
}
