import crypto from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { handleAdminDbError } from "@/lib/admin-errors";
import { portfolioItemSchema, portfolioReorderSchema } from "@/lib/admin-validation";
import { requireBarber } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/avif": ".avif",
};

function syncPublicPages(slug?: string | null) {
  if (slug) {
    revalidatePath(`/barbers/${slug}`);
  }
  revalidatePath("/barbers");
}

export async function POST(req: Request) {
  const auth = await requireBarber();
  if (auth.errorResponse) return auth.errorResponse;
  const barberId = auth.session.barberId!;

  try {
    const contentType = req.headers.get("content-type") ?? "";
    let imageUrl = "";
    let caption = "";
    let sortOrder: number | undefined;

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file");
      const rawCaption = formData.get("caption");
      caption =
        typeof rawCaption === "string" && rawCaption.trim()
          ? rawCaption.trim().slice(0, 160)
          : "Работа мастера";

      if (!(file instanceof File)) {
        return NextResponse.json(
          { error: "Выберите файл изображения" },
          { status: 400 },
        );
      }

      const ext = ALLOWED_MIME[file.type];
      if (!ext) {
        return NextResponse.json(
          { error: "Поддерживаются только JPG, PNG, WebP и AVIF" },
          { status: 400 },
        );
      }

      if (file.size > MAX_FILE_BYTES) {
        return NextResponse.json(
          { error: "Размер файла не должен превышать 5 МБ" },
          { status: 400 },
        );
      }

      const uploadDir = path.join(process.cwd(), "public", "uploads", "portfolio");
      await mkdir(uploadDir, { recursive: true });
      const fileName = `${crypto.randomUUID()}${ext}`;
      const buffer = Buffer.from(await file.arrayBuffer());
      await writeFile(path.join(uploadDir, fileName), buffer);
      imageUrl = `/uploads/portfolio/${fileName}`;
    } else {
      const body = await req.json();
      const parsed = portfolioItemSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          {
            error: "Проверьте URL и подпись изображения",
            details: parsed.error.flatten().fieldErrors,
          },
          { status: 400 },
        );
      }
      imageUrl = parsed.data.imageUrl;
      caption = parsed.data.caption;
      sortOrder = parsed.data.sortOrder;
    }

    if (sortOrder === undefined) {
      const last = await prisma.barberPortfolioImage.findFirst({
        where: { barberId },
        orderBy: { sortOrder: "desc" },
        select: { sortOrder: true },
      });
      sortOrder = (last?.sortOrder ?? -1) + 1;
    }

    const image = await prisma.barberPortfolioImage.create({
      data: {
        barberId,
        imageUrl,
        caption,
        sortOrder,
      },
    });

    syncPublicPages(auth.session.barberSlug);
    return NextResponse.json({ image }, { status: 201 });
  } catch (error) {
    return handleAdminDbError(error, "Не удалось загрузить фото в портфолио");
  }
}

export async function PATCH(req: Request) {
  const auth = await requireBarber();
  if (auth.errorResponse) return auth.errorResponse;
  const barberId = auth.session.barberId!;

  try {
    const body = await req.json();
    const parsed = portfolioReorderSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Неверный формат сортировки портфолио" },
        { status: 400 },
      );
    }

    await prisma.$transaction(
      parsed.data.items.map((item) =>
        prisma.barberPortfolioImage.updateMany({
          where: { id: item.id, barberId },
          data: {
            sortOrder: item.sortOrder,
            ...(item.caption !== undefined ? { caption: item.caption } : {}),
          },
        }),
      ),
    );

    const portfolio = await prisma.barberPortfolioImage.findMany({
      where: { barberId },
      orderBy: { sortOrder: "asc" },
    });

    syncPublicPages(auth.session.barberSlug);
    return NextResponse.json({ portfolio });
  } catch (error) {
    return handleAdminDbError(error, "Не удалось обновить порядок портфолио");
  }
}

export async function DELETE(req: Request) {
  const auth = await requireBarber();
  if (auth.errorResponse) return auth.errorResponse;
  const barberId = auth.session.barberId!;

  try {
    const url = new URL(req.url);
    const imageId = url.searchParams.get("imageId");
    if (!imageId) {
      return NextResponse.json({ error: "Не указан imageId" }, { status: 400 });
    }

    await prisma.barberPortfolioImage.deleteMany({
      where: { id: imageId, barberId },
    });

    const portfolio = await prisma.barberPortfolioImage.findMany({
      where: { barberId },
      orderBy: { sortOrder: "asc" },
    });

    syncPublicPages(auth.session.barberSlug);
    return NextResponse.json({ portfolio });
  } catch (error) {
    return handleAdminDbError(error, "Не удалось удалить фото");
  }
}
