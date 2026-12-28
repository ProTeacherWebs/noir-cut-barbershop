import { ExceptionStatus, UserRole } from "@prisma/client";
import { NextResponse } from "next/server";
import { handleAdminDbError } from "@/lib/admin-errors";
import { requireBarber } from "@/lib/auth";
import { barberExceptionCreateSchema } from "@/lib/barber-validation";
import { prisma } from "@/lib/prisma";
import { dateIsoToUtcMidnight } from "@/lib/time";

export async function GET() {
  const auth = await requireBarber();
  if (auth.errorResponse) return auth.errorResponse;
  const barberId = auth.session.barberId!;

  try {
    const rows = await prisma.scheduleException.findMany({
      where: { barberId },
      orderBy: [{ startDate: "desc" }, { createdAt: "desc" }],
    });

    const sorted = [...rows].sort((a, b) => {
      const aPending = a.status === ExceptionStatus.PENDING ? 0 : 1;
      const bPending = b.status === ExceptionStatus.PENDING ? 0 : 1;
      if (aPending !== bPending) return aPending - bPending;
      return b.startDate.getTime() - a.startDate.getTime();
    });

    return NextResponse.json({
      exceptions: sorted.map((ex) => ({
        ...ex,
        startDate: ex.startDate.toISOString().slice(0, 10),
        endDate: ex.endDate.toISOString().slice(0, 10),
      })),
    });
  } catch (error) {
    return handleAdminDbError(error, "Не удалось загрузить исключения");
  }
}

export async function POST(req: Request) {
  const auth = await requireBarber();
  if (auth.errorResponse) return auth.errorResponse;
  const barberId = auth.session.barberId!;

  try {
    const body = await req.json();
    const parsed = barberExceptionCreateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Проверьте поля запроса",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const data = parsed.data;
    const needsTime = data.type === "CUSTOM_HOURS" || data.type === "EXTRA_BREAK";

    const created = await prisma.scheduleException.create({
      data: {
        barberId,
        type: data.type,
        status: ExceptionStatus.PENDING,
        startDate: dateIsoToUtcMidnight(data.startDate),
        endDate: dateIsoToUtcMidnight(data.endDate),
        startTime: needsTime ? data.startTime ?? null : null,
        endTime: needsTime ? data.endTime ?? null : null,
        reason: data.reason?.trim() || null,
        createdByRole: UserRole.BARBER,
      },
    });

    return NextResponse.json(
      {
        exception: {
          ...created,
          startDate: created.startDate.toISOString().slice(0, 10),
          endDate: created.endDate.toISOString().slice(0, 10),
        },
      },
      { status: 201 },
    );
  } catch (error) {
    return handleAdminDbError(error, "Не удалось отправить запрос исключения");
  }
}
