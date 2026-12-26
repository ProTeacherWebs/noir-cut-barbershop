import { NextResponse } from "next/server";
import { getPublicServicesData } from "@/lib/public-data";

export async function GET() {
  try {
    const data = await getPublicServicesData();
    return NextResponse.json(data);
  } catch (error) {
    console.error("[GET /api/services]", error);
    return NextResponse.json(
      { error: "Не удалось загрузить каталог услуг" },
      { status: 500 },
    );
  }
}
