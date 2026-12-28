import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
  signSessionToken,
  verifySessionToken,
  type SessionUser,
} from "@/lib/session-token";

export {
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
  signSessionToken,
  verifySessionToken,
  type SessionUser,
};

export async function setSessionCookie(token: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const payload = await verifySessionToken(token);
  if (!payload) return null;

  if (!process.env.DATABASE_URL?.trim()) {
    return null;
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
        barber: {
          select: {
            id: true,
            slug: true,
          },
        },
      },
    });

    if (!user || !user.isActive) {
      return null;
    }

    return {
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      barberId: user.barber?.id ?? null,
      barberSlug: user.barber?.slug ?? null,
    };
  } catch (error) {
    console.error("[auth] getSession db error:", error);
    return null;
  }
}

export type AuthGuardResult =
  | { session: SessionUser; errorResponse?: never }
  | { session?: never; errorResponse: NextResponse };

export async function requireAuth(): Promise<AuthGuardResult> {
  const session = await getSession();
  if (!session) {
    return {
      errorResponse: NextResponse.json(
        { error: "Требуется авторизация" },
        { status: 401 },
      ),
    };
  }
  return { session };
}

export async function requireAdmin(): Promise<AuthGuardResult> {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth;

  if (auth.session.role !== "ADMIN") {
    return {
      errorResponse: NextResponse.json(
        { error: "Доступ разрешён только администратору" },
        { status: 403 },
      ),
    };
  }

  return auth;
}

export async function requireBarber(): Promise<AuthGuardResult> {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth;

  if (auth.session.role !== "BARBER" || !auth.session.barberId) {
    return {
      errorResponse: NextResponse.json(
        { error: "Доступ разрешён только мастеру" },
        { status: 403 },
      ),
    };
  }

  return auth;
}

export async function requirePageRole(
  role: "ADMIN" | "BARBER",
): Promise<SessionUser> {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }
  if (session.role !== role) {
    redirect(session.role === "ADMIN" ? "/admin" : "/barber");
  }
  return session;
}
