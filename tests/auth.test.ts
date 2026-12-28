import { describe, expect, it } from "vitest";
import { signSessionToken, verifySessionToken } from "@/lib/session-token";

describe("session-token JWT", () => {
  it("подписывает и верифицирует токен администратора", async () => {
    const token = await signSessionToken({
      userId: "user-admin-1",
      email: "admin@noircut.uz",
      name: "Администратор",
      role: "ADMIN",
      barberId: null,
      barberSlug: null,
    });

    const verified = await verifySessionToken(token);
    expect(verified).toEqual({
      userId: "user-admin-1",
      email: "admin@noircut.uz",
      name: "Администратор",
      role: "ADMIN",
      barberId: null,
      barberSlug: null,
    });
  });

  it("сохраняет barberId и barberSlug для роли BARBER", async () => {
    const token = await signSessionToken({
      userId: "user-barber-1",
      email: "timur@noircut.uz",
      name: "Тимур Алимов",
      role: "BARBER",
      barberId: "barber-1",
      barberSlug: "timur-alimov",
    });

    const verified = await verifySessionToken(token);
    expect(verified?.role).toBe("BARBER");
    expect(verified?.barberId).toBe("barber-1");
    expect(verified?.barberSlug).toBe("timur-alimov");
  });

  it("отклоняет подделанный или пустой токен", async () => {
    expect(await verifySessionToken("")).toBeNull();
    expect(await verifySessionToken("invalid.jwt.token")).toBeNull();

    const valid = await signSessionToken({
      userId: "u1",
      email: "a@b.uz",
      name: "A",
      role: "ADMIN",
      barberId: null,
      barberSlug: null,
    });
    const tampered = `${valid.slice(0, -4)}XXXX`;
    expect(await verifySessionToken(tampered)).toBeNull();
  });
});
