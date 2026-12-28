import { NextResponse } from "next/server";
import { handleAdminDbError } from "@/lib/admin-errors";
import { createServiceSchema } from "@/lib/admin-validation";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const [categories, services, barbers] = await Promise.all([
      prisma.serviceCategory.findMany({
        include: { _count: { select: { services: true } } },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      }),
      prisma.service.findMany({
        include: {
          category: { select: { id: true, name: true, slug: true } },
          barbers: true,
          _count: { select: { bookings: true } },
        },
        orderBy: [{ category: { sortOrder: "asc" } }, { sortOrder: "asc" }],
      }),
      prisma.barber.findMany({
        select: { id: true, name: true, grade: true, isActive: true },
        orderBy: { sortOrder: "asc" },
      }),
    ]);

    return NextResponse.json({ categories, services, barbers });
  } catch (error) {
    return handleAdminDbError(error, "Не удалось загрузить услуги");
  }
}

export async function POST(req: Request) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await req.json();
    const parsed = createServiceSchema.safeParse(body);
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
      const created = await tx.service.create({
        data: serviceData,
      });

      if (barberOverrides && barberOverrides.length > 0) {
        const enabledLinks = barberOverrides.filter((b) => b.enabled);
        if (enabledLinks.length > 0) {
          await tx.barberService.createMany({
            data: enabledLinks.map((b) => ({
              barberId: b.barberId,
              serviceId: created.id,
              customPriceUzs: b.customPriceUzs ?? null,
              customDurationMinutes: b.customDurationMinutes ?? null,
            })),
            skipDuplicates: true,
          });
        }
      } else {
        // По умолчанию привязываем новую услугу ко всем активным барберам
        const activeBarbers = await tx.barber.findMany({
          where: { isActive: true },
          select: { id: true },
        });
        if (activeBarbers.length > 0) {
          await tx.barberService.createMany({
            data: activeBarbers.map((b) => ({
              barberId: b.id,
              serviceId: created.id,
            })),
            skipDuplicates: true,
          });
        }
      }

      return tx.service.findUnique({
        where: { id: created.id },
        include: {
          category: { select: { id: true, name: true, slug: true } },
          barbers: true,
          _count: { select: { bookings: true } },
        },
      });
    });

    return NextResponse.json({ service }, { status: 201 });
  } catch (error) {
    return handleAdminDbError(error, "Не удалось создать услугу");
  }
}
