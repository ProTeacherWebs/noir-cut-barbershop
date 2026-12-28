import { UserRole } from "@prisma/client";
import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { handleAdminDbError } from "@/lib/admin-errors";
import { updateBarberSchema } from "@/lib/admin-validation";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await context.params;
    const barber = await prisma.barber.findUnique({
      where: { id },
      include: {
        user: { select: { id: true, email: true, isActive: true, role: true } },
        portfolio: { orderBy: { sortOrder: "asc" } },
        services: true,
        _count: { select: { bookings: true, reviews: true, services: true } },
      },
    });

    if (!barber) {
      return NextResponse.json({ error: "Мастер не найден" }, { status: 404 });
    }

    return NextResponse.json({ barber });
  } catch (error) {
    return handleAdminDbError(error, "Не удалось загрузить данные мастера");
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = updateBarberSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Проверьте поля профиля мастера",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const existing = await prisma.barber.findUnique({
      where: { id },
      include: { user: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Мастер не найден" }, { status: 404 });
    }

    const data = parsed.data;
    const email =
      data.accountEmail !== undefined
        ? data.accountEmail.trim().toLowerCase() || null
        : undefined;
    const password = data.accountPassword?.trim() || null;
    const passwordHash = password ? await bcrypt.hash(password, 10) : null;

    const barber = await prisma.$transaction(async (tx) => {
      let nextUserId = existing.userId;

      if (existing.userId) {
        const userUpdates: {
          email?: string;
          name?: string;
          isActive?: boolean;
          passwordHash?: string;
        } = {};
        if (email) userUpdates.email = email;
        if (data.name) userUpdates.name = data.name;
        if (data.accountActive !== undefined) {
          userUpdates.isActive = data.accountActive;
        }
        if (passwordHash) userUpdates.passwordHash = passwordHash;

        if (Object.keys(userUpdates).length > 0) {
          await tx.user.update({
            where: { id: existing.userId },
            data: userUpdates,
          });
        }
      } else if (email) {
        if (!passwordHash) {
          throw new Error("MISSING_ACCOUNT_PASSWORD");
        }
        const createdUser = await tx.user.create({
          data: {
            email,
            passwordHash,
            name: data.name ?? existing.name,
            role: UserRole.BARBER,
            isActive: data.accountActive ?? true,
          },
        });
        nextUserId = createdUser.id;
      }

      return tx.barber.update({
        where: { id },
        data: {
          userId: nextUserId,
          ...(data.name !== undefined ? { name: data.name } : {}),
          ...(data.slug !== undefined ? { slug: data.slug } : {}),
          ...(data.grade !== undefined ? { grade: data.grade } : {}),
          ...(data.experienceYears !== undefined
            ? { experienceYears: data.experienceYears }
            : {}),
          ...(data.bio !== undefined ? { bio: data.bio } : {}),
          ...(data.approach !== undefined ? { approach: data.approach } : {}),
          ...(data.specializations !== undefined
            ? { specializations: data.specializations }
            : {}),
          ...(data.avatarUrl !== undefined ? { avatarUrl: data.avatarUrl } : {}),
          ...(data.telegramChatId !== undefined
            ? { telegramChatId: data.telegramChatId?.trim() || null }
            : {}),
          ...(data.sortOrder !== undefined ? { sortOrder: data.sortOrder } : {}),
          ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
        },
        include: {
          user: { select: { id: true, email: true, isActive: true, role: true } },
          portfolio: { orderBy: { sortOrder: "asc" } },
          _count: { select: { bookings: true, reviews: true, services: true } },
        },
      });
    });

    return NextResponse.json({ barber });
  } catch (error) {
    if (error instanceof Error && error.message === "MISSING_ACCOUNT_PASSWORD") {
      return NextResponse.json(
        { error: "Укажите пароль для привязки нового аккаунта ЛК мастера" },
        { status: 400 },
      );
    }
    return handleAdminDbError(error, "Не удалось обновить мастера");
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
    const existing = await prisma.barber.findUnique({
      where: { id },
      include: { _count: { select: { bookings: true } } },
    });

    if (!existing) {
      return NextResponse.json({ error: "Мастер не найден" }, { status: 404 });
    }

    if (existing._count.bookings > 0) {
      await prisma.barber.update({
        where: { id },
        data: { isActive: false },
      });
      return NextResponse.json({
        archived: true,
        message: "У мастера есть история записей — профиль переведён в неактивные",
      });
    }

    await prisma.barber.delete({ where: { id } });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    return handleAdminDbError(error, "Не удалось удалить мастера");
  }
}
