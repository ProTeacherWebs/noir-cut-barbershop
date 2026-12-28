import type { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { handleAdminDbError } from "@/lib/admin-errors";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const url = new URL(req.url);
    const barberId = url.searchParams.get("barberId");
    const published = url.searchParams.get("isPublished");
    const ratingStr = url.searchParams.get("rating");

    const where: Prisma.ReviewWhereInput = {};
    if (barberId && barberId !== "all") where.barberId = barberId;
    if (published === "true") where.isPublished = true;
    if (published === "false") where.isPublished = false;
    if (ratingStr) {
      const rating = Number.parseInt(ratingStr, 10);
      if (rating >= 1 && rating <= 5) where.rating = rating;
    }

    const [reviews, barbers] = await Promise.all([
      prisma.review.findMany({
        where,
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
        orderBy: { createdAt: "desc" },
      }),
      prisma.barber.findMany({
        select: { id: true, name: true },
        orderBy: { sortOrder: "asc" },
      }),
    ]);

    return NextResponse.json({
      reviews: reviews.map((r) => ({
        id: r.id,
        barberId: r.barberId,
        rating: r.rating,
        comment: r.comment,
        adminReply: r.adminReply,
        isPublished: r.isPublished,
        createdAt: r.createdAt.toISOString(),
        barber: r.barber,
        client: r.client,
        serviceName: r.booking.service.name,
        bookingCode: r.booking.publicCode,
      })),
      barbers,
    });
  } catch (error) {
    return handleAdminDbError(error, "Не удалось загрузить отзывы");
  }
}
