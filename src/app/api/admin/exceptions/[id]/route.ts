import { NextResponse } from "next/server";
import { handleAdminDbError } from "@/lib/admin-errors";
import { updateExceptionSchema } from "@/lib/admin-validation";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { dateIsoToUtcMidnight, parseTimeToMinutes } from "@/lib/time";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = updateExceptionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Проверьте поля исключения",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const existing = await prisma.scheduleException.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Исключение не найдено" }, { status: 404 });
    }

    const data = parsed.data;
    const nextStartDate = data.startDate
      ? dateIsoToUtcMidnight(data.startDate)
      : existing.startDate;
    const nextEndDate = data.endDate
      ? dateIsoToUtcMidnight(data.endDate)
      : existing.endDate;

    if (nextEndDate < nextStartDate) {
      return NextResponse.json(
        { error: "Дата окончания не может быть раньше даты начала" },
        { status: 400 },
      );
    }

    const nextType = data.type ?? existing.type;
    const needsTime = nextType === "CUSTOM_HOURS" || nextType === "EXTRA_BREAK";
    const nextStartTime = needsTime
      ? data.startTime !== undefined
        ? data.startTime
        : existing.startTime
      : null;
    const nextEndTime = needsTime
      ? data.endTime !== undefined
        ? data.endTime
        : existing.endTime
      : null;

    if (needsTime) {
      if (!nextStartTime || !nextEndTime) {
        return NextResponse.json(
          { error: "Для этого типа исключения укажите время начала и конца" },
          { status: 400 },
        );
      }
      if (parseTimeToMinutes(nextEndTime) <= parseTimeToMinutes(nextStartTime)) {
        return NextResponse.json(
          { error: "Время окончания должно быть позже времени начала" },
          { status: 400 },
        );
      }
    }

    const updated = await prisma.scheduleException.update({
      where: { id },
      data: {
        type: nextType,
        ...(data.status !== undefined ? { status: data.status } : {}),
        startDate: nextStartDate,
        endDate: nextEndDate,
        startTime: nextStartTime,
        endTime: nextEndTime,
        ...(data.reason !== undefined ? { reason: data.reason?.trim() || null } : {}),
      },
      include: {
        barber: { select: { id: true, name: true, grade: true } },
      },
    });

    return NextResponse.json({
      exception: {
        ...updated,
        startDate: updated.startDate.toISOString().slice(0, 10),
        endDate: updated.endDate.toISOString().slice(0, 10),
      },
    });
  } catch (error) {
    return handleAdminDbError(error, "Не удалось обновить исключение");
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
    await prisma.scheduleException.delete({ where: { id } });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    return handleAdminDbError(error, "Не удалось удалить исключение");
  }
}
