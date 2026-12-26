import fs from "node:fs";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";

// Подгружаем .env перед импортом prisma
const envPath = path.resolve(process.cwd(), ".env");
if (fs.existsSync(envPath)) {
  const raw = fs.readFileSync(envPath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*"?(.*?)"?\s*$/);
    if (match && match[1] && !process.env[match[1]]) {
      process.env[match[1]] = match[2] ?? "";
    }
  }
}

const TEST_PHONE = "+998999990011";

describe("Параллельное бронирование одного слота (btree_gist → 409)", () => {
  const createdBookingIds: string[] = [];

  afterAll(async () => {
    const { prisma } = await import("@/lib/prisma");
    if (createdBookingIds.length > 0) {
      await prisma.booking.deleteMany({
        where: { id: { in: createdBookingIds } },
      });
    }
    await prisma.client.deleteMany({ where: { phone: TEST_PHONE } });
    await prisma.$disconnect();
  });

  it("разрешает ровно 1 бронь из 6 параллельных запросов на один слот", async () => {
    const { prisma } = await import("@/lib/prisma");
    const { BookingConflictError, createBooking } = await import(
      "@/lib/booking-service"
    );
    const { findNearestAvailableSlot } = await import("@/lib/slots");
    const { addDaysToDateIso, getSalonDateString, salonDateTimeToUtc } =
      await import("@/lib/time");

    const barber = await prisma.barber.findUnique({
      where: { slug: "timur-alimov" },
    });
    const service = await prisma.service.findUnique({
      where: { slug: "signature-cut" },
    });

    expect(barber).not.toBeNull();
    expect(service).not.toBeNull();
    if (!barber || !service) return;

    // Берём чистую дату через 30 дней, чтобы не пересекаться с seed-бронями
    const futureBase = salonDateTimeToUtc(
      addDaysToDateIso(getSalonDateString(), 30),
      "08:00",
    );
    const slot = await findNearestAvailableSlot(
      barber.id,
      service.id,
      7,
      futureBase,
    );
    expect(slot).not.toBeNull();
    if (!slot) return;

    // 6 одновременных запросов на абсолютно один и тот же слот
    const attempts = Array.from({ length: 6 }, (_, i) =>
      createBooking({
        barberId: barber.id,
        serviceId: service.id,
        date: slot.date,
        time: slot.time,
        clientName: `Конкурент ${i + 1}`,
        clientPhone: TEST_PHONE,
        source: "WEB",
        paymentMethod: "ON_SITE",
      }),
    );

    const results = await Promise.allSettled(attempts);
    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");

    for (const f of fulfilled) {
      createdBookingIds.push(f.value.id);
    }

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(5);

    for (const r of rejected) {
      expect(r.reason).toBeInstanceOf(BookingConflictError);
      expect((r.reason as InstanceType<typeof BookingConflictError>).statusCode).toBe(
        409,
      );
    }

    const startsAt = salonDateTimeToUtc(slot.date, slot.time);
    const countInDb = await prisma.booking.count({
      where: {
        barberId: barber.id,
        startsAt,
        status: { in: ["PENDING", "CONFIRMED"] },
      },
    });
    expect(countInDb).toBe(1);
  });
});
