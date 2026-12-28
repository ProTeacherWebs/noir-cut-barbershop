import { BookingStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { handleAdminDbError } from "@/lib/admin-errors";
import { requireBarber } from "@/lib/auth";
import { barberBookingStatusSchema } from "@/lib/barber-validation";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireBarber();
  if (auth.errorResponse) return auth.errorResponse;
  const barberId = auth.session.barberId!;

  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = barberBookingStatusSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Допустимы только статусы COMPLETED или NO_SHOW" },
        { status: 400 },
      );
    }

    const existing = await prisma.booking.findFirst({
      where: { id, barberId },
      select: { id: true, status: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Запись не найдена" }, { status: 404 });
    }

    if (existing.status === BookingStatus.CANCELLED) {
      return NextResponse.json(
        { error: "Нельзя изменить статус отменённой записи" },
        { status: 400 },
      );
    }

    const nextStatus = parsed.data.status as BookingStatus;
    const updated = await prisma.booking.update({
      where: { id: existing.id },
      data: {
        status: nextStatus,
        completedAt: nextStatus === BookingStatus.COMPLETED ? new Date() : null,
      },
      select: {
        id: true,
        publicCode: true,
        status: true,
        completedAt: true,
      },
    });

    return NextResponse.json({ booking: updated });
  } catch (error) {
    return handleAdminDbError(error, "Не удалось обновить статус записи");
  }
}
