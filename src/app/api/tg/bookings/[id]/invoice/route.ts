import { NextResponse } from "next/server";
import { createPaycomInvoiceLink, isPaycomConfigured } from "@/bot/payments";
import { handleAdminDbError } from "@/lib/admin-errors";
import { prisma } from "@/lib/prisma";
import { requireTelegramUser } from "@/lib/telegram-auth";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = requireTelegramUser(req);
  if (auth.errorResponse) return auth.errorResponse;

  if (!isPaycomConfigured()) {
    return NextResponse.json(
      { error: "Онлайн-оплата Paycom ещё не настроена (PAYCOM_PROVIDER_TOKEN)" },
      { status: 503 },
    );
  }

  try {
    const { id } = await context.params;
    const tgId = String(auth.user.id);

    const booking = await prisma.booking.findUnique({
      where: { id },
      include: {
        client: { select: { telegramUserId: true, telegramChatId: true } },
      },
    });

    if (
      !booking ||
      (booking.client.telegramUserId !== tgId &&
        booking.client.telegramChatId !== tgId)
    ) {
      return NextResponse.json({ error: "Запись не найдена" }, { status: 404 });
    }

    const invoice = await createPaycomInvoiceLink(booking.id);
    return NextResponse.json(invoice);
  } catch (error) {
    if (error instanceof Error && !("code" in error)) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    return handleAdminDbError(error, "Не удалось сформировать счёт Paycom");
  }
}
