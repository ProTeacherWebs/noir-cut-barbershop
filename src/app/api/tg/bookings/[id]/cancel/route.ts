import { NextResponse } from "next/server";
import { handleAdminDbError } from "@/lib/admin-errors";
import {
  BookingNotFoundError,
  BookingValidationError,
  cancelBooking,
} from "@/lib/booking-service";
import { prisma } from "@/lib/prisma";
import { requireTelegramUser } from "@/lib/telegram-auth";
import { cancelBookingSchema } from "@/lib/validation";

export async function POST(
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

    const body = await req.json().catch(() => ({}));
    const parsed = cancelBookingSchema.safeParse(body);
    const reason = parsed.success ? parsed.data.reason : undefined;

    const cancelled = await cancelBooking({
      bookingId: existing.id,
      reason: reason || "Отменено через Telegram Mini App",
    });

    return NextResponse.json({ booking: cancelled });
  } catch (error) {
    if (error instanceof BookingNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    if (error instanceof BookingValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return handleAdminDbError(error, "Не удалось отменить запись");
  }
}
