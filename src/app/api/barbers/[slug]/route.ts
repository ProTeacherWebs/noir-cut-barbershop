import { NextResponse } from "next/server";
import { getPublicBarberBySlug } from "@/lib/public-data";

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await context.params;
    const data = await getPublicBarberBySlug(slug);

    if (!data.barber) {
      return NextResponse.json({ error: "Мастер не найден" }, { status: 404 });
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error("[GET /api/barbers/[slug]]", error);
    return NextResponse.json(
      { error: "Не удалось загрузить профиль мастера" },
      { status: 500 },
    );
  }
}
