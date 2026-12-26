import { NextResponse } from "next/server";
import { getBarberDaySlots, resolveBarberAndService } from "@/lib/slots";
import { slotsQuerySchema } from "@/lib/validation";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const parsed = slotsQuerySchema.safeParse({
      barberId: searchParams.get("barberId") ?? undefined,
      barberSlug: searchParams.get("barberSlug") ?? undefined,
      serviceId: searchParams.get("serviceId") ?? undefined,
      serviceSlug: searchParams.get("serviceSlug") ?? undefined,
      date: searchParams.get("date") ?? "",
    });

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Некорректные параметры запроса слотов",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    if (!parsed.data.barberId && !parsed.data.barberSlug) {
      return NextResponse.json(
        { error: "Укажите barberId или barberSlug" },
        { status: 400 },
      );
    }

    const resolved = await resolveBarberAndService({
      barberId: parsed.data.barberId,
      barberSlug: parsed.data.barberSlug,
      serviceId: parsed.data.serviceId,
      serviceSlug: parsed.data.serviceSlug,
    });

    if (!resolved.barber) {
      return NextResponse.json({ error: "Мастер не найден" }, { status: 404 });
    }
    if (!resolved.service) {
      return NextResponse.json({ error: "Услуга не найдена" }, { status: 404 });
    }

    const result = await getBarberDaySlots({
      barberId: resolved.barber.id,
      serviceId: resolved.service.id,
      dateIso: parsed.data.date,
    });

    return NextResponse.json({
      ...result,
      barber: {
        id: resolved.barber.id,
        slug: resolved.barber.slug,
        name: resolved.barber.name,
        grade: resolved.barber.grade,
      },
      service: {
        id: resolved.service.id,
        slug: resolved.service.slug,
        name: resolved.service.name,
      },
    });
  } catch (error) {
    console.error("[GET /api/slots]", error);
    return NextResponse.json(
      { error: "Не удалось рассчитать свободные слоты" },
      { status: 500 },
    );
  }
}
