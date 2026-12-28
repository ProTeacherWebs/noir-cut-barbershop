import { ExceptionStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { handleAdminDbError } from "@/lib/admin-errors";
import { requireBarber } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireBarber();
  if (auth.errorResponse) return auth.errorResponse;
  const barberId = auth.session.barberId!;

  try {
    const { id } = await context.params;
    const existing = await prisma.scheduleException.findFirst({
      where: { id, barberId },
    });

    if (!existing) {
      return NextResponse.json({ error: "Запрос не найден" }, { status: 404 });
    }

    if (existing.status !== ExceptionStatus.PENDING) {
      return NextResponse.json(
        {
          error:
            "Утверждённые или отклонённые исключения может удалять только администратор",
        },
        { status: 409 },
      );
    }

    await prisma.scheduleException.delete({ where: { id: existing.id } });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    return handleAdminDbError(error, "Не удалось отменить запрос");
  }
}
