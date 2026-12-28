import { NextResponse } from "next/server";
import { handleAdminDbError } from "@/lib/admin-errors";
import { updateCategorySchema } from "@/lib/admin-validation";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = updateCategorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Проверьте поля категории",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const category = await prisma.serviceCategory.update({
      where: { id },
      data: parsed.data,
      include: { _count: { select: { services: true } } },
    });

    return NextResponse.json({ category });
  } catch (error) {
    return handleAdminDbError(error, "Не удалось обновить категорию");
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
    const count = await prisma.service.count({ where: { categoryId: id } });
    if (count > 0) {
      return NextResponse.json(
        { error: "Сначала перенесите или удалите услуги из этой категории" },
        { status: 409 },
      );
    }

    await prisma.serviceCategory.delete({ where: { id } });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    return handleAdminDbError(error, "Не удалось удалить категорию");
  }
}
