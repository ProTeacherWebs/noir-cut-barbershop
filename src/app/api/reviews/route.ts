import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const DATE_FORMATTER = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Asia/Tashkent",
});

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const barberId = searchParams.get("barberId") ?? undefined;
    const barberSlug = searchParams.get("barberSlug") ?? undefined;
    const limitParam = Number.parseInt(searchParams.get("limit") ?? "20", 10);
    const take = Number.isFinite(limitParam)
      ? Math.min(Math.max(limitParam, 1), 50)
      : 20;

    const rows = await prisma.review.findMany({
      where: {
        isPublished: true,
        ...(barberId ? { barberId } : {}),
        ...(barberSlug ? { barber: { slug: barberSlug } } : {}),
      },
      include: {
        barber: { select: { slug: true, name: true } },
        client: { select: { name: true } },
        booking: { select: { service: { select: { name: true } } } },
      },
      orderBy: { createdAt: "desc" },
      take,
    });

    const reviews = rows.map((row) => ({
      id: row.id,
      barberId: row.barberId,
      barberSlug: row.barber.slug,
      barberName: row.barber.name,
      clientName: row.client.name,
      serviceName: row.booking.service.name,
      rating: row.rating,
      comment: row.comment,
      dateLabel: DATE_FORMATTER.format(row.createdAt),
      adminReply: row.adminReply ?? undefined,
    }));

    return NextResponse.json({ reviews });
  } catch (error) {
    console.error("[GET /api/reviews]", error);
    return NextResponse.json(
      { error: "Не удалось загрузить отзывы" },
      { status: 500 },
    );
  }
}
