import { NextResponse } from "next/server";
import { handleAdminDbError } from "@/lib/admin-errors";
import { adminReviewPatchSchema } from "@/lib/admin-validation";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

async function recalculateBarberRating(barberId: string) {
  const aggregate = await prisma.review.aggregate({
    where: { barberId, isPublished: true },
    _avg: { rating: true },
    _count: { id: true },
  });

  await prisma.barber.update({
    where: { id: barberId },
    data: {
      ratingAvg: aggregate._avg.rating
        ? Math.round(aggregate._avg.rating * 100) / 100
        : 5.0,
      reviewsCount: aggregate._count.id,
    },
  });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = adminReviewPatchSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Проверьте поля отзыва" },
        { status: 400 },
      );
    }

    const updated = await prisma.review.update({
      where: { id },
      data: {
        ...(parsed.data.isPublished !== undefined
          ? { isPublished: parsed.data.isPublished }
          : {}),
        ...(parsed.data.adminReply !== undefined
          ? { adminReply: parsed.data.adminReply?.trim() || null }
          : {}),
      },
      include: {
        barber: { select: { id: true, name: true, slug: true } },
        client: { select: { id: true, name: true, phone: true } },
        booking: {
          select: {
            id: true,
            publicCode: true,
            service: { select: { name: true } },
          },
        },
      },
    });

    await recalculateBarberRating(updated.barberId);

    return NextResponse.json({
      review: {
        id: updated.id,
        barberId: updated.barberId,
        rating: updated.rating,
        comment: updated.comment,
        adminReply: updated.adminReply,
        isPublished: updated.isPublished,
        createdAt: updated.createdAt.toISOString(),
        barber: updated.barber,
        client: updated.client,
        serviceName: updated.booking.service.name,
        bookingCode: updated.booking.publicCode,
      },
    });
  } catch (error) {
    return handleAdminDbError(error, "Не удалось обновить отзыв");
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await context.params;
    const deleted = await prisma.review.delete({
      where: { id },
      select: { barberId: true },
    });
    await recalculateBarberRating(deleted.barberId);
    return NextResponse.json({ deleted: true });
  } catch (error) {
    return handleAdminDbError(error, "Не удалось удалить отзыв");
  }
}
