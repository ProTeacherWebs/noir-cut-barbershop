import { NextResponse } from "next/server";
import { handleAdminDbError } from "@/lib/admin-errors";
import { getAdminAnalytics } from "@/lib/analytics";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { addDaysToDateIso, getSalonDateString } from "@/lib/time";
import { dateIsoSchema } from "@/lib/validation";

export async function GET(req: Request) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const url = new URL(req.url);
    const todayIso = getSalonDateString();
    const rawFrom = url.searchParams.get("from") || addDaysToDateIso(todayIso, -29);
    const rawTo = url.searchParams.get("to") || todayIso;
    const barberId = url.searchParams.get("barberId") || undefined;

    const fromParsed = dateIsoSchema.safeParse(rawFrom);
    const toParsed = dateIsoSchema.safeParse(rawTo);

    if (!fromParsed.success || !toParsed.success) {
      return NextResponse.json(
        { error: "Неверный формат даты (ожидается YYYY-MM-DD)" },
        { status: 400 },
      );
    }

    if (toParsed.data < fromParsed.data) {
      return NextResponse.json(
        { error: "Дата окончания не может быть раньше даты начала" },
        { status: 400 },
      );
    }

    const [analytics, barbers] = await Promise.all([
      getAdminAnalytics({
        fromIso: fromParsed.data,
        toIso: toParsed.data,
        barberId: barberId && barberId !== "all" ? barberId : undefined,
      }),
      prisma.barber.findMany({
        select: { id: true, name: true, grade: true, isActive: true },
        orderBy: { sortOrder: "asc" },
      }),
    ]);

    return NextResponse.json({ analytics, barbers });
  } catch (error) {
    return handleAdminDbError(error, "Не удалось загрузить аналитику");
  }
}
