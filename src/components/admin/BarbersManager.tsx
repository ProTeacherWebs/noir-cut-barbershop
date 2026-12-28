"use client";

import {
  ArrowDown,
  ArrowUp,
  Images,
  Loader2,
  Pencil,
  Plus,
  Send,
  Star,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import Image from "next/image";
import { useEffect, useState, type FormEvent } from "react";
import { BARBER_AVATAR_PRESETS } from "@/components/admin/admin-types";
import { slugifyText } from "@/lib/slugify";
import { cn } from "@/lib/cn";

interface PortfolioImage {
  id: string;
  imageUrl: string;
  caption: string;
  sortOrder: number;
}

interface BarberAdminItem {
  id: string;
  slug: string;
  name: string;
  grade: string;
  experienceYears: number;
  bio: string;
  approach: string;
  specializations: string[];
  avatarUrl: string;
  telegramChatId: string | null;
  sortOrder: number;
  isActive: boolean;
  ratingAvg: number;
  reviewsCount: number;
  user: {
    id: string;
    email: string;
    isActive: boolean;
  } | null;
  portfolio: PortfolioImage[];
  _count: {
    bookings: number;
    reviews: number;
    services: number;
  };
}

interface BarberFormState {
  id: string | null;
  name: string;
  slug: string;
  grade: string;
  experienceYears: number;
  bio: string;
  approach: string;
  specializationsText: string;
  avatarUrl: string;
  telegramChatId: string;
  sortOrder: number;
  isActive: boolean;
  accountEmail: string;
  accountPassword: string;
  accountActive: boolean;
}

const EMPTY_FORM: BarberFormState = {
  id: null,
  name: "",
  slug: "",
  grade: "Barber",
  experienceYears: 3,
  bio: "",
  approach: "",
  specializationsText: "Фейд, Классика, Борода",
  avatarUrl: BARBER_AVATAR_PRESETS[0] ?? "/images/barber-timur.jpg",
  telegramChatId: "",
  sortOrder: 0,
  isActive: true,
  accountEmail: "",
  accountPassword: "",
  accountActive: true,
};

export function BarbersManager() {
  const [barbers, setBarbers] = useState<BarberAdminItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<BarberFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [portfolioTarget, setPortfolioTarget] = useState<BarberAdminItem | null>(null);
  const [photoUrl, setPhotoUrl] = useState("");
  const [photoCaption, setPhotoCaption] = useState("");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);

  useEffect(() => {
    let active = true;
    async function run() {
      try {
        const res = await fetch("/api/admin/barbers");
        const data = (await res.json()) as {
          barbers?: BarberAdminItem[];
          error?: string;
        };
        if (!active) return;
        if (!res.ok) {
          setError(data.error ?? "Не удалось загрузить мастеров");
          return;
        }
        const list = data.barbers ?? [];
        setBarbers(list);
        setPortfolioTarget((prev) =>
          prev ? list.find((b) => b.id === prev.id) ?? null : null,
        );
        setError(null);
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
  }, [reloadTick]);

  function showNotice(text: string) {
    setNotice(text);
    window.setTimeout(() => setNotice(null), 4000);
  }

  function openCreate() {
    setForm({ ...EMPTY_FORM, sortOrder: barbers.length + 1 });
    setFormError(null);
    setFormOpen(true);
  }

  function openEdit(barber: BarberAdminItem) {
    setForm({
      id: barber.id,
      name: barber.name,
      slug: barber.slug,
      grade: barber.grade,
      experienceYears: barber.experienceYears,
      bio: barber.bio,
      approach: barber.approach,
      specializationsText: barber.specializations.join(", "),
      avatarUrl: barber.avatarUrl,
      telegramChatId: barber.telegramChatId ?? "",
      sortOrder: barber.sortOrder,
      isActive: barber.isActive,
      accountEmail: barber.user?.email ?? "",
      accountPassword: "",
      accountActive: barber.user?.isActive ?? true,
    });
    setFormError(null);
    setFormOpen(true);
  }

  async function handleSaveBarber(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setFormError(null);

    const payload = {
      name: form.name.trim(),
      slug: form.slug.trim(),
      grade: form.grade.trim(),
      experienceYears: Number(form.experienceYears),
      bio: form.bio.trim(),
      approach: form.approach.trim(),
      specializations: form.specializationsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      avatarUrl: form.avatarUrl.trim(),
      telegramChatId: form.telegramChatId.trim() || null,
      sortOrder: Number(form.sortOrder),
      isActive: form.isActive,
      accountEmail: form.accountEmail.trim(),
      accountPassword: form.accountPassword.trim(),
      accountActive: form.accountActive,
    };

    try {
      const url = form.id ? `/api/admin/barbers/${form.id}` : "/api/admin/barbers";
      const method = form.id ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFormError(data.error ?? "Не удалось сохранить мастера");
        return;
      }

      setFormOpen(false);
      showNotice(form.id ? "Профиль мастера обновлён" : "Новый мастер добавлен");
      setReloadTick((t) => t + 1);
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteBarber(barber: BarberAdminItem) {
    if (!window.confirm(`Удалить или деактивировать мастера «${barber.name}»?`)) {
      return;
    }
    const res = await fetch(`/api/admin/barbers/${barber.id}`, {
      method: "DELETE",
    });
    const data = (await res.json()) as {
      error?: string;
      message?: string;
      archived?: boolean;
    };
    if (!res.ok) {
      setError(data.error ?? "Не удалось удалить мастера");
      return;
    }
    showNotice(
      data.message ?? `Мастер «${barber.name}» удалён`,
    );
    setReloadTick((t) => t + 1);
  }

  async function handleAddPortfolio(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!portfolioTarget) return;
    setPhotoBusy(true);
    try {
      let res: Response;
      if (uploadFile) {
        const fd = new FormData();
        fd.append("file", uploadFile);
        fd.append("caption", photoCaption.trim() || "Работа мастера");
        res = await fetch(`/api/admin/barbers/${portfolioTarget.id}/portfolio`, {
          method: "POST",
          body: fd,
        });
      } else {
        res = await fetch(`/api/admin/barbers/${portfolioTarget.id}/portfolio`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            imageUrl: photoUrl.trim(),
            caption: photoCaption.trim() || "Работа мастера",
          }),
        });
      }

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Не удалось добавить фото");
        return;
      }
      setPhotoUrl("");
      setPhotoCaption("");
      setUploadFile(null);
      setReloadTick((t) => t + 1);
    } finally {
      setPhotoBusy(false);
    }
  }

  async function handleMovePhoto(index: number, delta: -1 | 1) {
    if (!portfolioTarget) return;
    const items = [...portfolioTarget.portfolio];
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= items.length) return;
    const temp = items[index]!;
    items[index] = items[nextIdx]!;
    items[nextIdx] = temp;

    const res = await fetch(`/api/admin/barbers/${portfolioTarget.id}/portfolio`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: items.map((img, i) => ({ id: img.id, sortOrder: i })),
      }),
    });
    if (res.ok) setReloadTick((t) => t + 1);
  }

  async function handleDeletePhoto(imageId: string) {
    if (!portfolioTarget) return;
    const res = await fetch(
      `/api/admin/barbers/${portfolioTarget.id}/portfolio?imageId=${encodeURIComponent(imageId)}`,
      { method: "DELETE" },
    );
    if (res.ok) setReloadTick((t) => t + 1);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-white/[0.08] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-brass">
            Команда
          </p>
          <h1 className="mt-1.5 font-display text-4xl font-normal text-ivory">
            Мастера и портфолио
          </h1>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex w-fit items-center gap-2 rounded-full bg-brass px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#080808] hover:bg-brass-hover"
        >
          <Plus className="h-4 w-4" />
          <span>Добавить мастера</span>
        </button>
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

      {loading ? (
        <div className="flex min-h-[260px] items-center justify-center rounded-2xl border border-white/[0.08] bg-surface">
          <Loader2 className="h-5 w-5 animate-spin text-brass" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {barbers.map((barber) => (
            <div
              key={barber.id}
              className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-surface p-5"
            >
              <div>
                <div className="flex items-start gap-4">
                  <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-white/[0.1] bg-elevated">
                    <Image
                      src={barber.avatarUrl}
                      alt={barber.name}
                      fill
                      unoptimized
                      className="object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="truncate text-base font-medium text-ivory">
                        {barber.name}
                      </h2>
                      <span
                        className={cn(
                          "shrink-0 rounded-full border px-2 py-0.5 font-mono text-[10px]",
                          barber.isActive
                            ? "border-[#4e8a6e]/40 bg-[#4e8a6e]/15 text-[#8ccba9]"
                            : "border-white/15 bg-white/[0.05] text-ash",
                        )}
                      >
                        {barber.isActive ? "Активен" : "Скрыт"}
                      </span>
                    </div>
                    <p className="mt-0.5 font-mono text-[11px] text-brass">
                      {barber.grade} · стаж {barber.experienceYears} л.
                    </p>
                    <p className="mt-1 flex items-center gap-1.5 font-mono text-[11px] text-ash">
                      <Star className="h-3 w-3 fill-brass text-brass" />
                      <span>
                        {barber.ratingAvg.toFixed(2)} ({barber.reviewsCount})
                      </span>
                      <span>· #{barber.sortOrder}</span>
                    </p>
                  </div>
                </div>

                <div className="mt-4 space-y-1.5 rounded-xl bg-white/[0.02] p-3 font-mono text-[11px] text-ash">
                  <div className="flex justify-between gap-2">
                    <span>Slug</span>
                    <span className="truncate text-stone">/{barber.slug}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span>Логин ЛК</span>
                    <span className="truncate text-stone">
                      {barber.user?.email ?? "не привязан"}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="inline-flex items-center gap-1">
                      <Send className="h-3 w-3 text-brass" />
                      TG Chat ID
                    </span>
                    <span className="text-stone">
                      {barber.telegramChatId ?? "—"}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span>Записей / Фото</span>
                    <span className="text-stone">
                      {barber._count.bookings} / {barber.portfolio.length}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-4">
                <button
                  type="button"
                  onClick={() => openEdit(barber)}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/[0.12] px-3 py-2 text-xs text-ivory transition hover:border-brass hover:text-brass"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>Изменить</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPortfolioTarget(barber)}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/[0.12] px-3 py-2 text-xs text-stone transition hover:border-brass hover:text-ivory"
                >
                  <Images className="h-3.5 w-3.5 text-brass" />
                  <span>Портфолио ({barber.portfolio.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeleteBarber(barber)}
                  title="Удалить или архивировать"
                  className="rounded-lg border border-white/[0.1] p-2 text-ash transition hover:border-[#b4534e]/50 hover:text-[#e69e9a]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create/Edit Barber Modal */}
      {formOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/75 p-4 backdrop-blur-sm">
          <div className="my-8 w-full max-w-2xl rounded-2xl border border-white/[0.12] bg-surface p-6">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
              <h2 className="font-display text-2xl font-normal text-ivory">
                {form.id ? "Редактирование мастера" : "Новый мастер"}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded-lg p-1 text-ash hover:text-ivory"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveBarber} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.16em] text-stone">
                    Имя
                  </label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => {
                      const name = e.target.value;
                      setForm((prev) => ({
                        ...prev,
                        name,
                        slug: prev.id ? prev.slug : slugifyText(name),
                      }));
                    }}
                    className="w-full rounded-lg border border-white/[0.1] bg-elevated px-3 py-2 text-xs text-ivory focus:border-brass focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.16em] text-stone">
                    Slug (URL)
                  </label>
                  <input
                    required
                    value={form.slug}
                    onChange={(e) => setForm((p) => ({ ...p, slug: e.target.value }))}
                    className="w-full rounded-lg border border-white/[0.1] bg-elevated px-3 py-2 font-mono text-xs text-ivory focus:border-brass focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.16em] text-stone">
                    Грейд
                  </label>
                  <input
                    required
                    value={form.grade}
                    onChange={(e) => setForm((p) => ({ ...p, grade: e.target.value }))}
                    className="w-full rounded-lg border border-white/[0.1] bg-elevated px-3 py-2 text-xs text-ivory focus:border-brass focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.16em] text-stone">
                      Стаж (лет)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={60}
                      required
                      value={form.experienceYears}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          experienceYears: Number(e.target.value),
                        }))
                      }
                      className="w-full rounded-lg border border-white/[0.1] bg-elevated px-3 py-2 font-mono text-xs text-ivory focus:border-brass focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.16em] text-stone">
                      Порядок
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={form.sortOrder}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, sortOrder: Number(e.target.value) }))
                      }
                      className="w-full rounded-lg border border-white/[0.1] bg-elevated px-3 py-2 font-mono text-xs text-ivory focus:border-brass focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.16em] text-stone">
                  URL / путь фото аватара
                </label>
                <input
                  required
                  value={form.avatarUrl}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, avatarUrl: e.target.value }))
                  }
                  className="w-full rounded-lg border border-white/[0.1] bg-elevated px-3 py-2 font-mono text-xs text-ivory focus:border-brass focus:outline-none"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {BARBER_AVATAR_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, avatarUrl: preset }))}
                      className={cn(
                        "relative h-8 w-8 overflow-hidden rounded-md border transition",
                        form.avatarUrl === preset
                          ? "border-brass"
                          : "border-white/10 opacity-70 hover:opacity-100",
                      )}
                    >
                      <Image
                        src={preset}
                        alt=""
                        fill
                        unoptimized
                        className="object-cover"
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.16em] text-stone">
                  Описание (Bio)
                </label>
                <textarea
                  required
                  rows={2}
                  value={form.bio}
                  onChange={(e) => setForm((p) => ({ ...p, bio: e.target.value }))}
                  className="w-full rounded-lg border border-white/[0.1] bg-elevated px-3 py-2 text-xs text-ivory focus:border-brass focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.16em] text-stone">
                  Подход к работе
                </label>
                <textarea
                  rows={2}
                  value={form.approach}
                  onChange={(e) => setForm((p) => ({ ...p, approach: e.target.value }))}
                  className="w-full rounded-lg border border-white/[0.1] bg-elevated px-3 py-2 text-xs text-ivory focus:border-brass focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.16em] text-stone">
                  Специализации (через запятую)
                </label>
                <input
                  value={form.specializationsText}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, specializationsText: e.target.value }))
                  }
                  className="w-full rounded-lg border border-white/[0.1] bg-elevated px-3 py-2 text-xs text-ivory focus:border-brass focus:outline-none"
                />
              </div>

              <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
                <p className="mb-3 font-mono text-[10px] uppercase tracking-[0.18em] text-brass">
                  Аккаунт ЛК мастера и Telegram
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block font-mono text-[10px] text-stone">
                      Email входа
                    </label>
                    <input
                      type="email"
                      value={form.accountEmail}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, accountEmail: e.target.value }))
                      }
                      placeholder="master@noircut.uz"
                      className="w-full rounded-lg border border-white/[0.1] bg-elevated px-3 py-2 text-xs text-ivory focus:border-brass focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-mono text-[10px] text-stone">
                      {form.id ? "Новый пароль (опц.)" : "Пароль ЛК"}
                    </label>
                    <input
                      type="password"
                      value={form.accountPassword}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, accountPassword: e.target.value }))
                      }
                      placeholder="Минимум 6 символов"
                      className="w-full rounded-lg border border-white/[0.1] bg-elevated px-3 py-2 text-xs text-ivory focus:border-brass focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-mono text-[10px] text-stone">
                      Telegram Chat ID
                    </label>
                    <input
                      value={form.telegramChatId}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, telegramChatId: e.target.value }))
                      }
                      placeholder="123456789"
                      className="w-full rounded-lg border border-white/[0.1] bg-elevated px-3 py-2 font-mono text-xs text-ivory focus:border-brass focus:outline-none"
                    />
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-5 text-xs text-stone">
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={form.isActive}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, isActive: e.target.checked }))
                      }
                      className="accent-[#c9a46c]"
                    />
                    <span>Отображать на сайте</span>
                  </label>
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={form.accountActive}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, accountActive: e.target.checked }))
                      }
                      className="accent-[#c9a46c]"
                    />
                    <span>Аккаунт ЛК активен</span>
                  </label>
                </div>
              </div>

              {formError ? (
                <p className="rounded-lg border border-[#b4534e]/40 bg-[#b4534e]/10 px-3 py-2 text-xs text-[#e69e9a]">
                  {formError}
                </p>
              ) : null}

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="rounded-full border border-white/[0.12] px-5 py-2 text-xs text-stone hover:text-ivory"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-full bg-brass px-6 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#080808] hover:bg-brass-hover disabled:opacity-50"
                >
                  {saving ? "Сохранение…" : "Сохранить"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Portfolio Modal */}
      {portfolioTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/75 p-4 backdrop-blur-sm">
          <div className="my-8 w-full max-w-3xl rounded-2xl border border-white/[0.12] bg-surface p-6">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
              <div>
                <h2 className="font-display text-2xl font-normal text-ivory">
                  Портфолио: {portfolioTarget.name}
                </h2>
                <p className="font-mono text-xs text-ash">
                  Синхронно отображается на /barbers/{portfolioTarget.slug}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPortfolioTarget(null)}
                className="rounded-lg p-1 text-ash hover:text-ivory"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={handleAddPortfolio}
              className="mt-5 grid grid-cols-1 gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 sm:grid-cols-12"
            >
              <div className="sm:col-span-4">
                <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.14em] text-stone">
                  Файл (до 5 МБ)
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
                  placeholder="/images/barber-timur.jpg"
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
                  placeholder="Skin fade + текстура"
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
                  <span>{photoBusy ? "Загрузка…" : "Добавить в галерею"}</span>
                </button>
              </div>
            </form>

            {portfolioTarget.portfolio.length === 0 ? (
              <p className="py-10 text-center text-sm text-ash">
                В портфолио пока нет фотографий
              </p>
            ) : (
              <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {portfolioTarget.portfolio.map((img, idx) => (
                  <div
                    key={img.id}
                    className="overflow-hidden rounded-xl border border-white/[0.08] bg-elevated"
                  >
                    <div className="relative h-44 w-full bg-black">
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
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === portfolioTarget.portfolio.length - 1}
                          onClick={() => void handleMovePhoto(idx, 1)}
                          className="rounded border border-white/[0.1] p-1 text-stone hover:border-brass disabled:opacity-30"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeletePhoto(img.id)}
                          className="rounded border border-white/[0.1] p-1 text-ash hover:border-[#b4534e]/50 hover:text-[#e69e9a]"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
