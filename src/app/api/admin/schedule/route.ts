import { NextResponse } from "next/server";
import { handleAdminDbError } from "@/lib/admin-errors";
import { updateWorkingHoursSchema } from "@/lib/admin-validation";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const url = new URL(req.url);
    const barberId = url.searchParams.get("barberId");

    const barbers = await prisma.barber.findMany({
      select: { id: true, name: true, grade: true, isActive: true },
      orderBy: { sortOrder: "asc" },
    });

    const selectedBarberId = barberId || barbers[0]?.id || null;
    const workingHours = selectedBarberId
      ? await prisma.barberWorkingHours.findMany({
          where: { barberId: selectedBarberId },
          orderBy: { dayOfWeek: "asc" },
        })
      : [];

    return NextResponse.json({
      barbers,
      barberId: selectedBarberId,
      workingHours,
    });
  } catch (error) {
    return handleAdminDbError(error, "Не удалось загрузить график");
  }
}

export async function PUT(req: Request) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await req.json();
    const parsed = updateWorkingHoursSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Проверьте корректность графика",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const { barberId, days } = parsed.data;
    const uniqueDays = new Set(days.map((d) => d.dayOfWeek));
    if (uniqueDays.size !== 7) {
      return NextResponse.json(
        { error: "Необходимо передать уникальные дни недели 0..6" },
        { status: 400 },
      );
    }

    const updated = await prisma.$transaction(
      days.map((day) =>
        prisma.barberWorkingHours.upsert({
          where: {
            barberId_dayOfWeek: {
              barberId,
              dayOfWeek: day.dayOfWeek,
            },
          },
          update: {
            isWorking: day.isWorking,
            startTime: day.startTime,
            endTime: day.endTime,
            breakStart: day.isWorking ? day.breakStart ?? null : null,
            breakEnd: day.isWorking ? day.breakEnd ?? null : null,
          },
          create: {
            barberId,
            dayOfWeek: day.dayOfWeek,
            isWorking: day.isWorking,
            startTime: day.startTime,
            endTime: day.endTime,
            breakStart: day.isWorking ? day.breakStart ?? null : null,
            breakEnd: day.isWorking ? day.breakEnd ?? null : null,
          },
        }),
      ),
    );

    return NextResponse.json({ workingHours: updated });
  } catch (error) {
    return handleAdminDbError(error, "Не удалось сохранить график");
  }
}
