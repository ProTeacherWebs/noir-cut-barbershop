import { NextResponse } from "next/server";

export function handleAdminDbError(
  error: unknown,
  fallbackMessage: string,
): NextResponse {
  if (error && typeof error === "object") {
    const code = "code" in error && typeof error.code === "string" ? error.code : null;

    if (code === "P2002") {
      return NextResponse.json(
        { error: "Запись с таким уникальным значением (slug / email / телефон) уже существует" },
        { status: 409 },
      );
    }
    if (code === "P2025") {
      return NextResponse.json({ error: "Запись не найдена" }, { status: 404 });
    }
    if (code === "P2003") {
      return NextResponse.json(
        { error: "Операция нарушает связь между сущностями базы данных" },
        { status: 400 },
      );
    }
  }

  console.error("[admin-api]", error);
  return NextResponse.json({ error: fallbackMessage }, { status: 500 });
}

export function slugifyText(raw: string): string {
  const cyrillicMap: Record<string, string> = {
    а: "a",
    б: "b",
    в: "v",
    г: "g",
    д: "d",
    е: "e",
    ё: "yo",
    ж: "zh",
    з: "z",
    и: "i",
    й: "y",
    к: "k",
    л: "l",
    м: "m",
    н: "n",
    о: "o",
    п: "p",
    р: "r",
    с: "s",
    т: "t",
    у: "u",
    ф: "f",
    х: "h",
    ц: "ts",
    ч: "ch",
    ш: "sh",
    щ: "sch",
    ъ: "",
    ы: "y",
    ь: "",
    э: "e",
    ю: "yu",
    я: "ya",
  };

  return raw
    .trim()
    .toLowerCase()
    .split("")
    .map((ch) => cyrillicMap[ch] ?? ch)
    .join("")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}
