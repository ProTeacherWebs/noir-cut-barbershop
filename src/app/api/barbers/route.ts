import { NextResponse } from "next/server";
import { getPublicBarbers } from "@/lib/public-data";

export async function GET() {
  try {
    const barbers = await getPublicBarbers();
    return NextResponse.json({ barbers });
  } catch (error) {
    console.error("[GET /api/barbers]", error);
    return NextResponse.json(
      { error: "Не удалось загрузить список мастеров" },
      { status: 500 },
    );
  }
}
