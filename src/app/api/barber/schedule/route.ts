import { ExceptionStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { handleAdminDbError } from "@/lib/admin-errors";
import { requireBarber } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const auth = await requireBarber();
  if (auth.errorResponse) return auth.errorResponse;
  const barberId = auth.session.barberId!;

  try {
    const [workingHours, exceptions] = await Promise.all([
      prisma.barberWorkingHours.findMany({
        where: { barberId },
        orderBy: { dayOfWeek: "asc" },
      }),
      prisma.scheduleException.findMany({
        where: { barberId },
        orderBy: [{ startDate: "desc" }, { createdAt: "desc" }],
      }),
    ]);

    const sortedExceptions = [...exceptions].sort((a, b) => {
      const aPending = a.status === ExceptionStatus.PENDING ? 0 : 1;
      const bPending = b.status === ExceptionStatus.PENDING ? 0 : 1;
      if (aPending !== bPending) return aPending - bPending;
      return b.startDate.getTime() - a.startDate.getTime();
    });

    return NextResponse.json({
      workingHours,
      exceptions: sortedExceptions.map((ex) => ({
        ...ex,
        startDate: ex.startDate.toISOString().slice(0, 10),
        endDate: ex.endDate.toISOString().slice(0, 10),
      })),
    });
  } catch (error) {
    return handleAdminDbError(error, "Не удалось загрузить график");
  }
}
