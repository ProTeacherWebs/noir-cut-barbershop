import { NextResponse } from "next/server";
import { handleAdminDbError } from "@/lib/admin-errors";
import { getAdminAnalytics } from "@/lib/analytics";
import { requireBarber } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { addDaysToDateIso, getSalonDateString } from "@/lib/time";
import { dateIsoSchema } from "@/lib/validation";

export async function GET(req: Request) {
  const auth = await requireBarber();
  if (auth.errorResponse) return auth.errorResponse;
  const barberId = auth.session.barberId!;

  try {
    const url = new URL(req.url);
    const todayIso = getSalonDateString();
    const rawFrom = url.searchParams.get("from") || addDaysToDateIso(todayIso, -29);
    const rawTo = url.searchParams.get("to") || todayIso;

    const fromParsed = dateIsoSchema.safeParse(rawFrom);
    const toParsed = dateIsoSchema.safeParse(rawTo);

    if (!fromParsed.success || !toParsed.success) {
      return NextResponse.json(
        { error: "Неверный формат даты (YYYY-MM-DD)" },
        { status: 400 },
      );
    }

    if (toParsed.data < fromParsed.data) {
      return NextResponse.json(
        { error: "Дата окончания не может быть раньше даты начала" },
        { status: 400 },
      );
    }

    const [analytics, barber, reviews] = await Promise.all([
      getAdminAnalytics({
        fromIso: fromParsed.data,
        toIso: toParsed.data,
        barberId,
      }),
      prisma.barber.findUnique({
        where: { id: barberId },
        select: { ratingAvg: true, reviewsCount: true },
      }),
      prisma.review.findMany({
        where: { barberId },
        include: {
          client: { select: { name: true } },
          booking: {
            select: {
              publicCode: true,
              service: { select: { name: true } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
    ]);

    return NextResponse.json({
      analytics,
      rating: {
        avg: barber?.ratingAvg ?? 5.0,
        count: barber?.reviewsCount ?? 0,
      },
      reviews: reviews.map((r) => ({
        id: r.id,
        rating: r.rating,
        comment: r.comment,
        adminReply: r.adminReply,
        isPublished: r.isPublished,
        createdAt: r.createdAt.toISOString(),
        clientName: r.client.name,
        serviceName: r.booking.service.name,
        bookingCode: r.booking.publicCode,
      })),
    });
  } catch (error) {
    return handleAdminDbError(error, "Не удалось загрузить статистику мастера");
  }
}
