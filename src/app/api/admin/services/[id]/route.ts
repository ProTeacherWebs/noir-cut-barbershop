import { NextResponse } from "next/server";
import { handleAdminDbError } from "@/lib/admin-errors";
import { updateServiceSchema } from "@/lib/admin-validation";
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
    const parsed = updateServiceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Проверьте поля услуги",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const { barberOverrides, ...serviceData } = parsed.data;

    const service = await prisma.$transaction(async (tx) => {
      if (Object.keys(serviceData).length > 0) {
        await tx.service.update({
          where: { id },
          data: serviceData,
        });
      }

      if (barberOverrides !== undefined) {
        await tx.barberService.deleteMany({ where: { serviceId: id } });
        const enabledLinks = barberOverrides.filter((b) => b.enabled);
        if (enabledLinks.length > 0) {
          await tx.barberService.createMany({
            data: enabledLinks.map((b) => ({
              barberId: b.barberId,
              serviceId: id,
              customPriceUzs: b.customPriceUzs ?? null,
              customDurationMinutes: b.customDurationMinutes ?? null,
            })),
            skipDuplicates: true,
          });
        }
      }

      return tx.service.findUnique({
        where: { id },
        include: {
          category: { select: { id: true, name: true, slug: true } },
          barbers: true,
          _count: { select: { bookings: true } },
        },
      });
    });

    if (!service) {
      return NextResponse.json({ error: "Услуга не найдена" }, { status: 404 });
    }

    return NextResponse.json({ service });
  } catch (error) {
    return handleAdminDbError(error, "Не удалось обновить услугу");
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
    const existing = await prisma.service.findUnique({
      where: { id },
      include: { _count: { select: { bookings: true } } },
    });

    if (!existing) {
      return NextResponse.json({ error: "Услуга не найдена" }, { status: 404 });
    }

    if (existing._count.bookings > 0) {
      await prisma.service.update({
        where: { id },
        data: { isActive: false },
      });
      return NextResponse.json({
        archived: true,
        message: "По услуге есть записи — она скрыта из каталога",
      });
    }

    await prisma.service.delete({ where: { id } });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    return handleAdminDbError(error, "Не удалось удалить услугу");
  }
}
