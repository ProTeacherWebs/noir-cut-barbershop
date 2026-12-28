"use client";

import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  Loader2,
  Plus,
  Save,
  Star,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";

interface PortfolioImage {
  id: string;
  imageUrl: string;
  caption: string;
  sortOrder: number;
}

interface BarberProfile {
  id: string;
  slug: string;
  name: string;
  grade: string;
  experienceYears: number;
  bio: string;
  approach: string;
  specializations: string[];
  avatarUrl: string;
  ratingAvg: number;
  reviewsCount: number;
  portfolio: PortfolioImage[];
}

export function BarberProfileEditor() {
  const [profile, setProfile] = useState<BarberProfile | null>(null);
  const [bio, setBio] = useState("");
  const [approach, setApproach] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [newTag, setNewTag] = useState("");

  const [photoUrl, setPhotoUrl] = useState("");
  const [photoCaption, setPhotoCaption] = useState("");
  const [uploadFile, setUploadFile] = useState<File | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function run() {
      try {
        const res = await fetch("/api/barber/profile");
        const data = (await res.json()) as {
          barber?: BarberProfile;
          error?: string;
        };
        if (!active) return;
        if (!res.ok || !data.barber) {
          setError(data.error ?? "Не удалось загрузить профиль");
          return;
        }
        setProfile(data.barber);
        setBio(data.barber.bio);
        setApproach(data.barber.approach);
        setTags(data.barber.specializations);
      } catch {
        if (active) setError("Ошибка соединения");
      } finally {
        if (active) setLoading(false);
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, []);

  function showNotice(text: string) {
    setNotice(text);
    window.setTimeout(() => setNotice(null), 4000);
  }

  function handleAddTag() {
    const cleaned = newTag.trim();
    if (!cleaned || tags.includes(cleaned) || tags.length >= 15) return;
    setTags((prev) => [...prev, cleaned]);
    setNewTag("");
  }

  async function handleSaveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/barber/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bio: bio.trim(),
          approach: approach.trim(),
          specializations: tags,
        }),
      });
      const data = (await res.json()) as {
        barber?: BarberProfile;
        error?: string;
      };
      if (!res.ok || !data.barber) {
        setError(data.error ?? "Не удалось сохранить профиль");
        return;
      }
      setProfile(data.barber);
      showNotice("Профиль сохранён и обновлён на сайте");
    } finally {
      setSaving(false);
    }
  }

  async function handleAddPhoto(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profile) return;
    setPhotoBusy(true);
    setError(null);
    try {
      let res: Response;
      if (uploadFile) {
        const fd = new FormData();
        fd.append("file", uploadFile);
        fd.append("caption", photoCaption.trim() || "Работа мастера");
        res = await fetch("/api/barber/portfolio", {
          method: "POST",
          body: fd,
        });
      } else {
        res = await fetch("/api/barber/portfolio", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            imageUrl: photoUrl.trim(),
            caption: photoCaption.trim() || "Работа мастера",
          }),
        });
      }

      const data = (await res.json()) as {
        image?: PortfolioImage;
        error?: string;
      };
      if (!res.ok || !data.image) {
        setError(data.error ?? "Не удалось добавить фото");
        return;
      }
      setProfile((prev) =>
        prev ? { ...prev, portfolio: [...prev.portfolio, data.image!] } : prev,
      );
      setPhotoUrl("");
      setPhotoCaption("");
      setUploadFile(null);
      showNotice("Фото добавлено в портфолио и на вашу страницу");
    } finally {
      setPhotoBusy(false);
    }
  }

  async function handleMovePhoto(index: number, delta: -1 | 1) {
    if (!profile) return;
    const items = [...profile.portfolio];
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= items.length) return;
    const temp = items[index]!;
    items[index] = items[nextIdx]!;
    items[nextIdx] = temp;

    const res = await fetch("/api/barber/portfolio", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: items.map((img, i) => ({ id: img.id, sortOrder: i })),
      }),
    });
    const data = (await res.json()) as { portfolio?: PortfolioImage[] };
    if (res.ok && data.portfolio) {
      setProfile((prev) =>
        prev ? { ...prev, portfolio: data.portfolio! } : prev,
      );
    }
  }

  async function handleDeletePhoto(imageId: string) {
    if (!window.confirm("Удалить эту фотографию из портфолио?")) return;
    const res = await fetch(
      `/api/barber/portfolio?imageId=${encodeURIComponent(imageId)}`,
      { method: "DELETE" },
    );
    const data = (await res.json()) as { portfolio?: PortfolioImage[] };
    if (res.ok && data.portfolio) {
      setProfile((prev) =>
        prev ? { ...prev, portfolio: data.portfolio! } : prev,
      );
      showNotice("Фото удалено");
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[300px] items-center justify-center rounded-2xl border border-white/[0.08] bg-surface">
        <Loader2 className="h-5 w-5 animate-spin text-brass" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="rounded-2xl border border-[#b4534e]/40 bg-[#b4534e]/10 p-6 text-sm text-[#e69e9a]">
        {error ?? "Профиль не найден"}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 border-b border-white/[0.08] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-brass">
            Публичная витрина
          </p>
          <h1 className="mt-1.5 font-display text-4xl font-normal text-ivory">
            Профиль и портфолио
          </h1>
        </div>
        <Link
          href={`/barbers/${profile.slug}`}
          className="inline-flex w-fit items-center gap-2 rounded-full border border-white/[0.12] px-4 py-2 text-xs text-stone transition hover:border-brass hover:text-ivory"
        >
          <span>Открыть /barbers/{profile.slug}</span>
          <ExternalLink className="h-3.5 w-3.5 text-brass" />
        </Link>
      </div>

      {notice ? (
        <div className="rounded-xl border border-[#4e8a6e]/40 bg-[#4e8a6e]/12 px-4 py-3 text-sm text-[#8ccba9]">
          {notice}
        </div>
      ) : null}
      {error ? (
        <div className="rounded-xl border border-[#b4534e]/40 bg-[#b4534e]/10 px-4 py-3 text-sm text-[#e69e9a]">
          {error}
        </div>
      ) : null}

      {/* Header card */}
      <div className="flex flex-col items-start gap-5 rounded-2xl border border-white/[0.08] bg-surface p-5 sm:flex-row sm:items-center">
        <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-white/[0.1] bg-elevated">
          <Image
            src={profile.avatarUrl}
            alt={profile.name}
            fill
            unoptimized
            className="object-cover"
          />
        </div>
        <div>
          <h2 className="font-display text-3xl font-normal text-ivory">
            {profile.name}
          </h2>
          <p className="mt-0.5 font-mono text-xs text-brass">
            {profile.grade} · стаж {profile.experienceYears} л.
          </p>
          <p className="mt-1.5 flex items-center gap-1.5 font-mono text-xs text-stone">
            <Star className="h-3.5 w-3.5 fill-brass text-brass" />
            <span>
              {profile.ratingAvg.toFixed(2)} ({profile.reviewsCount} отзывов)
            </span>
          </p>
        </div>
      </div>

      {/* Profile text form */}
      <form
        onSubmit={handleSaveProfile}
        className="space-y-5 rounded-2xl border border-white/[0.08] bg-surface p-5 sm:p-6"
      >
        <div>
          <h2 className="font-display text-2xl font-normal text-ivory">
            О себе и подход к работе
          </h2>
          <p className="text-xs text-ash">
            Изменения синхронно отображаются на вашей публичной странице на сайте
          </p>
        </div>

        <div>
          <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.16em] text-stone">
            Описание (Bio)
          </label>
          <textarea
            required
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full rounded-xl border border-white/[0.1] bg-elevated p-3 text-sm leading-relaxed text-ivory focus:border-brass focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.16em] text-stone">
            Подход к работе
          </label>
          <textarea
            rows={3}
            value={approach}
            onChange={(e) => setApproach(e.target.value)}
            className="w-full rounded-xl border border-white/[0.1] bg-elevated p-3 text-sm leading-relaxed text-ivory focus:border-brass focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.16em] text-stone">
            Теги специализаций ({tags.length}/15)
          </label>
          <div className="mb-3 flex flex-wrap gap-2">
            {tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1.5 rounded-full border border-brass/35 bg-brass/10 px-3 py-1 text-xs text-ivory"
              >
                <span>{tag}</span>
                <button
                  type="button"
                  onClick={() => setTags((prev) => prev.filter((t) => t !== tag))}
                  className="text-ash hover:text-ivory"
                  aria-label={`Удалить тег ${tag}`}
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              value={newTag}
              onChange={(e) => setNewTag(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleAddTag();
                }
              }}
              placeholder="Добавить специализацию (Enter)"
              className="flex-1 rounded-lg border border-white/[0.1] bg-elevated px-3 py-2 text-xs text-ivory focus:border-brass focus:outline-none"
            />
            <button
              type="button"
              onClick={handleAddTag}
              className="rounded-lg border border-white/[0.12] px-4 py-2 text-xs text-stone hover:border-brass hover:text-ivory"
            >
              Добавить
            </button>
          </div>
        </div>

        <div className="flex justify-end border-t border-white/[0.06] pt-4">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-full bg-brass px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#080808] hover:bg-brass-hover disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? "Сохраняем…" : "Сохранить профиль"}</span>
          </button>
        </div>
      </form>

      {/* Portfolio section */}
      <section className="space-y-5 rounded-2xl border border-white/[0.08] bg-surface p-5 sm:p-6">
        <div>
          <h2 className="font-display text-2xl font-normal text-ivory">
            Портфолио работ ({profile.portfolio.length})
          </h2>
          <p className="text-xs text-ash">
            Загружайте фото с устройства (до 5 МБ) или добавляйте по ссылке. Порядок синхронизируется со слайдером на сайте.
          </p>
        </div>

        <form
          onSubmit={handleAddPhoto}
          className="grid grid-cols-1 gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 sm:grid-cols-12"
        >
          <div className="sm:col-span-4">
            <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.14em] text-stone">
              Файл (JPG/PNG/WebP/AVIF)
            </label>
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-white/[0.18] bg-elevated px-3 py-2 text-xs text-stone hover:border-brass">
              <Upload className="h-3.5 w-3.5 text-brass" />
              <span className="truncate">
                {uploadFile ? uploadFile.name : "Выбрать фото"}
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                className="hidden"
                onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
              />
            </label>
          </div>
          <div className="sm:col-span-4">
            <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.14em] text-stone">
              Или URL / путь
            </label>
            <input
              value={photoUrl}
              disabled={Boolean(uploadFile)}
              onChange={(e) => setPhotoUrl(e.target.value)}
              placeholder="https://... или /images/..."
              className="w-full rounded-lg border border-white/[0.1] bg-elevated px-3 py-2 font-mono text-xs text-ivory disabled:opacity-40 focus:border-brass focus:outline-none"
            />
          </div>
          <div className="sm:col-span-4">
            <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.14em] text-stone">
              Подпись
            </label>
            <input
              value={photoCaption}
              onChange={(e) => setPhotoCaption(e.target.value)}
              placeholder="Классический тейпер фейд"
              className="w-full rounded-lg border border-white/[0.1] bg-elevated px-3 py-2 text-xs text-ivory focus:border-brass focus:outline-none"
            />
          </div>
          <div className="flex justify-end sm:col-span-12">
            <button
              type="submit"
              disabled={photoBusy || (!uploadFile && !photoUrl.trim())}
              className="inline-flex items-center gap-2 rounded-full bg-brass px-5 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#080808] hover:bg-brass-hover disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{photoBusy ? "Загрузка…" : "Добавить работу"}</span>
            </button>
          </div>
        </form>

        {profile.portfolio.length === 0 ? (
          <p className="py-10 text-center text-sm text-ash">
            Портфолио пока пусто
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {profile.portfolio.map((img, idx) => (
              <div
                key={img.id}
                className="overflow-hidden rounded-xl border border-white/[0.08] bg-elevated"
              >
                <div className="relative h-52 w-full bg-black">
                  <Image
                    src={img.imageUrl}
                    alt={img.caption}
                    fill
                    unoptimized
                    className="object-cover"
                  />
                </div>
                <div className="flex items-center justify-between gap-2 p-3">
                  <p className="truncate text-xs text-ivory">{img.caption}</p>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => void handleMovePhoto(idx, -1)}
                      className="rounded border border-white/[0.1] p-1 text-stone hover:border-brass disabled:opacity-30"
                      aria-label="Переместить выше"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === profile.portfolio.length - 1}
                      onClick={() => void handleMovePhoto(idx, 1)}
                      className="rounded border border-white/[0.1] p-1 text-stone hover:border-brass disabled:opacity-30"
                      aria-label="Переместить ниже"
                    >
                      <ArrowDown className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeletePhoto(img.id)}
                      className="rounded border border-white/[0.1] p-1 text-ash hover:border-[#b4534e]/50 hover:text-[#e69e9a]"
                      aria-label="Удалить фото"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
