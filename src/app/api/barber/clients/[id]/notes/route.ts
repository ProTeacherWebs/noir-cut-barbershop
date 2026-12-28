import { NextResponse } from "next/server";
import { handleAdminDbError } from "@/lib/admin-errors";
import { requireBarber } from "@/lib/auth";
import { barberClientNoteSchema } from "@/lib/barber-validation";
import { prisma } from "@/lib/prisma";

async function saveNote(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireBarber();
  if (auth.errorResponse) return auth.errorResponse;
  const barberId = auth.session.barberId!;

  try {
    const { id: clientId } = await context.params;
    const body = await req.json();
    const parsed = barberClientNoteSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Проверьте текст заметки" },
        { status: 400 },
      );
    }

    const visitsCount = await prisma.booking.count({
      where: { barberId, clientId },
    });

    if (visitsCount === 0) {
      return NextResponse.json(
        { error: "Клиент не найден в вашей истории визитов" },
        { status: 404 },
      );
    }

    const noteText = parsed.data.note.trim();
    if (!noteText) {
      await prisma.barberClientNote.deleteMany({
        where: { barberId, clientId },
      });
      return NextResponse.json({ note: "", updatedAt: null });
    }

    const saved = await prisma.barberClientNote.upsert({
      where: {
        barberId_clientId: {
          barberId,
          clientId,
        },
      },
      update: { note: noteText },
      create: {
        barberId,
        clientId,
        note: noteText,
      },
      select: {
        note: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({
      note: saved.note,
      updatedAt: saved.updatedAt.toISOString(),
    });
  } catch (error) {
    return handleAdminDbError(error, "Не удалось сохранить заметку");
  }
}

export const PUT = saveNote;
export const PATCH = saveNote;
