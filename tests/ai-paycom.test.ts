import { BookingStatus, PaymentMethod, PaymentStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { buildAlternativesFromOptions } from "@/bot/ai-agent";
import {
  buildAiAlternativesKeyboard,
  buildPaycomBookingKeyboard,
} from "@/bot/keyboards";
import {
  buildBookingSummaryHtml,
  buildInvoicePayload,
  parseBookingIdFromPayload,
  uzsToTiyin,
  validatePreCheckoutBooking,
} from "@/bot/payments";

describe("Paycom helpers", () => {
  it("конвертирует UZS в тийины без потери точности", () => {
    expect(uzsToTiyin(180000)).toBe(18_000_000);
    expect(uzsToTiyin(250000)).toBe(25_000_000);
    expect(uzsToTiyin(0)).toBe(0);
    expect(uzsToTiyin(-100)).toBe(0);
  });

  it("формирует и парсит payload инвойса", () => {
    const id = "cmy4fu7c6000vgzo4lbcy6ugr";
    const payload = buildInvoicePayload(id);
    expect(payload).toBe(`booking:${id}`);
    expect(parseBookingIdFromPayload(payload)).toBe(id);
    expect(parseBookingIdFromPayload("invalid:123")).toBeNull();
    expect(parseBookingIdFromPayload("")).toBeNull();
  });

  it("валидирует pre_checkout_query для всех статусов брони", () => {
    const now = new Date("2026-12-28T12:00:00Z");
    const future = new Date("2026-12-28T12:15:00Z");
    const past = new Date("2026-12-28T11:55:00Z");

    expect(
      validatePreCheckoutBooking(
        {
          status: BookingStatus.PENDING,
          paymentStatus: PaymentStatus.PENDING,
          paymentExpiresAt: future,
        },
        now,
      ),
    ).toEqual({ ok: true });

    expect(
      validatePreCheckoutBooking(null, now).ok,
    ).toBe(false);

    expect(
      validatePreCheckoutBooking(
        {
          status: BookingStatus.PENDING,
          paymentStatus: PaymentStatus.PENDING,
          paymentExpiresAt: past,
        },
        now,
      ).ok,
    ).toBe(false);

    expect(
      validatePreCheckoutBooking(
        {
          status: BookingStatus.CANCELLED,
          paymentStatus: PaymentStatus.EXPIRED,
          paymentExpiresAt: future,
        },
        now,
      ).ok,
    ).toBe(false);

    expect(
      validatePreCheckoutBooking(
        {
          status: BookingStatus.CONFIRMED,
          paymentStatus: PaymentStatus.PAID,
          paymentExpiresAt: null,
        },
        now,
      ).ok,
    ).toBe(false);
  });

  it("формирует структурированное HTML-подтверждение записи", () => {
    const html = buildBookingSummaryHtml({
      publicCode: "NC-777A",
      serviceName: "Фирменная стрижка",
      barberName: "Тимур Алимов",
      date: "2026-12-29",
      time: "15:00",
      durationMinutes: 60,
      priceUzs: 200000,
      paymentMethod: PaymentMethod.PAYCOM_TG,
      paymentStatus: PaymentStatus.PENDING,
    });

    expect(html).toContain("NC-777A");
    expect(html).toContain("Фирменная стрижка");
    expect(html).toContain("Тимур Алимов");
    expect(html).toContain("15:00");
    expect(html).toContain("200 000 UZS");
    expect(html).toContain("Paycom");
  });
});

describe("AI alternatives & inline keyboards", () => {
  it("создаёт компактные inline-кнопки альтернатив в пределах 64 байт", () => {
    const entries = buildAlternativesFromOptions({
      barberId: "barber-timur",
      barberName: "Тимур Алимов",
      serviceId: "srv-fade",
      serviceName: "Skin Fade",
      dateIso: "2026-12-29",
      alternatives: {
        sameDayTimes: ["14:00", "16:30", "18:00"],
        nextAvailableDays: [
          { date: "2026-12-30", label: "Ср, 30 дек", times: ["11:00", "12:00"] },
        ],
        otherBarbers: [
          {
            barberId: "barber-artur",
            slug: "artur-karimov",
            name: "Артур Каримов",
            grade: "Senior Barber",
            availableTimes: ["15:00"],
          },
        ],
      },
    });

    expect(entries).toHaveLength(5);
    expect(entries.some((e) => e.kind === "same_day")).toBe(true);
    expect(entries.some((e) => e.kind === "next_day")).toBe(true);
    expect(entries.some((e) => e.kind === "other_barber")).toBe(true);

    const keyboards = [
      buildAiAlternativesKeyboard(entries),
      buildPaycomBookingKeyboard("cmy4fu7c6000vgzo4lbcy6ugr"),
    ];
    for (const kb of keyboards) {
      for (const row of kb.inline_keyboard) {
        for (const btn of row) {
          if ("callback_data" in btn && btn.callback_data) {
            expect(Buffer.byteLength(btn.callback_data, "utf8")).toBeLessThanOrEqual(64);
          }
        }
      }
    }
  });
});
