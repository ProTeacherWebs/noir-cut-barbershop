import { NextResponse } from "next/server";
import { handleAdminDbError } from "@/lib/admin-errors";
import { createCategorySchema } from "@/lib/admin-validation";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const categories = await prisma.serviceCategory.findMany({
      include: {
        _count: { select: { services: true } },
      },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });
    return NextResponse.json({ categories });
  } catch (error) {
    return handleAdminDbError(error, "Не удалось загрузить категории");
  }
}

export async function POST(req: Request) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await req.json();
    const parsed = createCategorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Проверьте поля категории",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const category = await prisma.serviceCategory.create({
      data: parsed.data,
      include: { _count: { select: { services: true } } },
    });

    return NextResponse.json({ category }, { status: 201 });
  } catch (error) {
    return handleAdminDbError(error, "Не удалось создать категорию");
  }
}
