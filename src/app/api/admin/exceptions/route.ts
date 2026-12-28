import { ExceptionStatus, UserRole } from "@prisma/client";
import { NextResponse } from "next/server";
import { handleAdminDbError } from "@/lib/admin-errors";
import { createExceptionSchema, exceptionStatusSchema } from "@/lib/admin-validation";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { dateIsoToUtcMidnight } from "@/lib/time";

function serializeException<
  T extends { startDate: Date; endDate: Date },
>(row: T) {
  return {
    ...row,
    startDate: row.startDate.toISOString().slice(0, 10),
    endDate: row.endDate.toISOString().slice(0, 10),
  };
}

export async function GET(req: Request) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const url = new URL(req.url);
    const barberId = url.searchParams.get("barberId");
    const statusParam = url.searchParams.get("status");
    const from = url.searchParams.get("from");
    const to = url.searchParams.get("to");

    const parsedStatus = statusParam
      ? exceptionStatusSchema.safeParse(statusParam)
      : null;

    const exceptions = await prisma.scheduleException.findMany({
      where: {
        ...(barberId && barberId !== "all" ? { barberId } : {}),
        ...(parsedStatus?.success
          ? { status: parsedStatus.data as ExceptionStatus }
          : {}),
        ...(from && to
          ? {
              startDate: { lte: dateIsoToUtcMidnight(to) },
              endDate: { gte: dateIsoToUtcMidnight(from) },
            }
          : {}),
      },
      include: {
        barber: { select: { id: true, name: true, grade: true } },
      },
      orderBy: [{ startDate: "desc" }, { createdAt: "desc" }],
    });

    // Поднимаем PENDING-запросы мастеров наверх списка
    const sorted = [...exceptions].sort((a, b) => {
      const aPending = a.status === ExceptionStatus.PENDING ? 0 : 1;
      const bPending = b.status === ExceptionStatus.PENDING ? 0 : 1;
      if (aPending !== bPending) return aPending - bPending;
      return b.startDate.getTime() - a.startDate.getTime();
    });

    const pendingCount = await prisma.scheduleException.count({
      where: { status: ExceptionStatus.PENDING },
    });

    return NextResponse.json({
      exceptions: sorted.map(serializeException),
      pendingCount,
    });
  } catch (error) {
    return handleAdminDbError(error, "Не удалось загрузить исключения");
  }
}

export async function POST(req: Request) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await req.json();
    const parsed = createExceptionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Проверьте поля исключения",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const data = parsed.data;
    const needsTime = data.type === "CUSTOM_HOURS" || data.type === "EXTRA_BREAK";

    const created = await prisma.scheduleException.create({
      data: {
        barberId: data.barberId,
        type: data.type,
        status: data.status ?? ExceptionStatus.APPROVED,
        startDate: dateIsoToUtcMidnight(data.startDate),
        endDate: dateIsoToUtcMidnight(data.endDate),
        startTime: needsTime ? data.startTime ?? null : null,
        endTime: needsTime ? data.endTime ?? null : null,
        reason: data.reason?.trim() || null,
        createdByRole: UserRole.ADMIN,
      },
      include: {
        barber: { select: { id: true, name: true, grade: true } },
      },
    });

    return NextResponse.json(
      { exception: serializeException(created) },
      { status: 201 },
    );
  } catch (error) {
    return handleAdminDbError(error, "Не удалось создать исключение");
  }
}
