import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE_NAME = "noircut_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

export interface SessionUser {
  userId: string;
  email: string;
  name: string;
  role: "ADMIN" | "BARBER";
  barberId: string | null;
  barberSlug: string | null;
}

const DEV_FALLBACK_SECRET = "noircut-dev-jwt-secret-change-in-production-32b";

function getJwtSecret(): Uint8Array {
  const raw = process.env.JWT_SECRET?.trim();
  if (raw && raw.length >= 16) {
    return new TextEncoder().encode(raw);
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("JWT_SECRET must be set and at least 16 characters in production");
  }
  return new TextEncoder().encode(DEV_FALLBACK_SECRET);
}

export async function signSessionToken(user: SessionUser): Promise<string> {
  return new SignJWT({
    email: user.email,
    name: user.name,
    role: user.role,
    barberId: user.barberId,
    barberSlug: user.barberSlug,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.userId)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(getJwtSecret());
}

export async function verifySessionToken(token: string): Promise<SessionUser | null> {
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, getJwtSecret(), {
      algorithms: ["HS256"],
    });

    const userId = typeof payload.sub === "string" ? payload.sub : "";
    const email = typeof payload.email === "string" ? payload.email : "";
    const name = typeof payload.name === "string" ? payload.name : "";
    const role = payload.role === "ADMIN" || payload.role === "BARBER" ? payload.role : null;
    const barberId = typeof payload.barberId === "string" ? payload.barberId : null;
    const barberSlug = typeof payload.barberSlug === "string" ? payload.barberSlug : null;

    if (!userId || !email || !role) {
      return null;
    }

    return {
      userId,
      email,
      name: name || email,
      role,
      barberId,
      barberSlug,
    };
  } catch {
    return null;
  }
}
