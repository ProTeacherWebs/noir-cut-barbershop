import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { handleAdminDbError } from "@/lib/admin-errors";
import { requireBarber } from "@/lib/auth";
import { barberProfilePatchSchema } from "@/lib/barber-validation";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const auth = await requireBarber();
  if (auth.errorResponse) return auth.errorResponse;
  const barberId = auth.session.barberId!;

  try {
    const barber = await prisma.barber.findUnique({
      where: { id: barberId },
      select: {
        id: true,
        slug: true,
        name: true,
        grade: true,
        experienceYears: true,
        bio: true,
        approach: true,
        specializations: true,
        avatarUrl: true,
        ratingAvg: true,
        reviewsCount: true,
        portfolio: {
          orderBy: { sortOrder: "asc" },
        },
      },
    });

    if (!barber) {
      return NextResponse.json({ error: "Профиль не найден" }, { status: 404 });
    }

    return NextResponse.json({ barber });
  } catch (error) {
    return handleAdminDbError(error, "Не удалось загрузить профиль");
  }
}

export async function PATCH(req: Request) {
  const auth = await requireBarber();
  if (auth.errorResponse) return auth.errorResponse;
  const barberId = auth.session.barberId!;

  try {
    const body = await req.json();
    const parsed = barberProfilePatchSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Проверьте поля профиля",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const updated = await prisma.barber.update({
      where: { id: barberId },
      data: {
        bio: parsed.data.bio,
        approach: parsed.data.approach,
        specializations: parsed.data.specializations,
      },
      select: {
        id: true,
        slug: true,
        name: true,
        grade: true,
        experienceYears: true,
        bio: true,
        approach: true,
        specializations: true,
        avatarUrl: true,
        ratingAvg: true,
        reviewsCount: true,
        portfolio: {
          orderBy: { sortOrder: "asc" },
        },
      },
    });

    revalidatePath(`/barbers/${updated.slug}`);
    revalidatePath("/barbers");
    revalidatePath("/");

    return NextResponse.json({ barber: updated });
  } catch (error) {
    return handleAdminDbError(error, "Не удалось обновить профиль");
  }
}
