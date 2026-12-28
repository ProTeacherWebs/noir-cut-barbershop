import { UserRole } from "@prisma/client";
import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { handleAdminDbError } from "@/lib/admin-errors";
import { createBarberSchema } from "@/lib/admin-validation";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const barbers = await prisma.barber.findMany({
      include: {
        user: {
          select: {
            id: true,
            email: true,
            isActive: true,
            role: true,
          },
        },
        portfolio: {
          orderBy: { sortOrder: "asc" },
        },
        _count: {
          select: {
            bookings: true,
            reviews: true,
            services: true,
          },
        },
      },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });

    return NextResponse.json({ barbers });
  } catch (error) {
    return handleAdminDbError(error, "Не удалось загрузить список мастеров");
  }
}

export async function POST(req: Request) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await req.json();
    const parsed = createBarberSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Проверьте поля формы мастера",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const data = parsed.data;
    const email = data.accountEmail?.trim().toLowerCase() || null;
    const password = data.accountPassword?.trim() || null;

    if (email && !password) {
      return NextResponse.json(
        { error: "Укажите пароль для нового аккаунта ЛК мастера" },
        { status: 400 },
      );
    }

    const passwordHash = password ? await bcrypt.hash(password, 10) : null;

    const barber = await prisma.$transaction(async (tx) => {
      let userId: string | null = null;
      if (email && passwordHash) {
        const user = await tx.user.create({
          data: {
            email,
            passwordHash,
            name: data.name,
            role: UserRole.BARBER,
            isActive: data.accountActive ?? true,
          },
        });
        userId = user.id;
      }

      const created = await tx.barber.create({
        data: {
          userId,
          slug: data.slug,
          name: data.name,
          grade: data.grade,
          experienceYears: data.experienceYears,
          bio: data.bio,
          approach: data.approach ?? "",
          specializations: data.specializations ?? [],
          avatarUrl: data.avatarUrl,
          telegramChatId: data.telegramChatId?.trim() || null,
          sortOrder: data.sortOrder ?? 0,
          isActive: data.isActive ?? true,
        },
      });

      // Создаём регулярный график по умолчанию (Пн–Вс 10:00–21:00, обед 14:00–15:00)
      await tx.barberWorkingHours.createMany({
        data: Array.from({ length: 7 }, (_, dayOfWeek) => ({
          barberId: created.id,
          dayOfWeek,
          isWorking: dayOfWeek !== 0,
          startTime: "10:00",
          endTime: "21:00",
          breakStart: "14:00",
          breakEnd: "15:00",
        })),
      });

      // Привязываем все активные услуги по базовым ценам
      const services = await tx.service.findMany({
        where: { isActive: true },
        select: { id: true },
      });
      if (services.length > 0) {
        await tx.barberService.createMany({
          data: services.map((s) => ({
            barberId: created.id,
            serviceId: s.id,
          })),
          skipDuplicates: true,
        });
      }

      return tx.barber.findUnique({
        where: { id: created.id },
        include: {
          user: {
            select: { id: true, email: true, isActive: true, role: true },
          },
          portfolio: { orderBy: { sortOrder: "asc" } },
          _count: {
            select: { bookings: true, reviews: true, services: true },
          },
        },
      });
    });

    return NextResponse.json({ barber }, { status: 201 });
  } catch (error) {
    return handleAdminDbError(error, "Не удалось создать мастера");
  }
}
