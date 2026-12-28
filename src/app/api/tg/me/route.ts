import { NextResponse } from "next/server";
import { handleAdminDbError } from "@/lib/admin-errors";
import { prisma } from "@/lib/prisma";
import { requireTelegramUser } from "@/lib/telegram-auth";

export async function GET(req: Request) {
  const auth = requireTelegramUser(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const tgId = String(auth.user.id);
    const client = await prisma.client.findFirst({
      where: {
        OR: [{ telegramUserId: tgId }, { telegramChatId: tgId }],
      },
      select: {
        id: true,
        name: true,
        phone: true,
        telegramUsername: true,
      },
    });

    return NextResponse.json({
      telegramUser: auth.user,
      client,
    });
  } catch (error) {
    return handleAdminDbError(error, "Не удалось загрузить профиль Telegram");
  }
}
