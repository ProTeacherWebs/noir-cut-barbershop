"use client";

import { Loader2, Pencil, Plus, Star, Trash2, X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { formatPriceUzs } from "@/config/site";
import { slugifyText } from "@/lib/slugify";
import { cn } from "@/lib/cn";

interface CategoryItem {
  id: string;
  name: string;
  slug: string;
  description: string;
  sortOrder: number;
  _count: { services: number };
}

interface BarberLink {
  barberId: string;
  serviceId: string;
  customPriceUzs: number | null;
  customDurationMinutes: number | null;
}

interface ServiceAdminItem {
  id: string;
  categoryId: string;
  name: string;
  slug: string;
  shortNote: string;
  description: string;
  durationMinutes: number;
  priceUzs: number;
  isFeatured: boolean;
  isActive: boolean;
  sortOrder: number;
  category: { id: string; name: string; slug: string };
  barbers: BarberLink[];
  _count: { bookings: number };
}

interface BarberOption {
  id: string;
  name: string;
  grade: string;
  isActive: boolean;
}

interface BarberOverrideForm {
  barberId: string;
  barberName: string;
  enabled: boolean;
  customPriceUzs: string;
  customDurationMinutes: string;
}

export function ServicesManager() {
  const [tab, setTab] = useState<"services" | "categories">("services");
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [services, setServices] = useState<ServiceAdminItem[]>([]);
  const [barbers, setBarbers] = useState<BarberOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  // Service modal
  const [srvOpen, setSrvOpen] = useState(false);
  const [srvId, setSrvId] = useState<string | null>(null);
  const [srvCategoryId, setSrvCategoryId] = useState("");
  const [srvName, setSrvName] = useState("");
  const [srvSlug, setSrvSlug] = useState("");
  const [srvShortNote, setSrvShortNote] = useState("");
  const [srvDescription, setSrvDescription] = useState("");
  const [srvDuration, setSrvDuration] = useState(60);
  const [srvPrice, setSrvPrice] = useState(180000);
  const [srvFeatured, setSrvFeatured] = useState(false);
  const [srvActive, setSrvActive] = useState(true);
  const [srvSortOrder, setSrvSortOrder] = useState(0);
  const [srvOverrides, setSrvOverrides] = useState<BarberOverrideForm[]>([]);
  const [srvSaving, setSrvSaving] = useState(false);
  const [srvError, setSrvError] = useState<string | null>(null);

  // Category modal
  const [catOpen, setCatOpen] = useState(false);
  const [catId, setCatId] = useState<string | null>(null);
  const [catName, setCatName] = useState("");
  const [catSlug, setCatSlug] = useState("");
  const [catDescription, setCatDescription] = useState("");
  const [catSortOrder, setCatSortOrder] = useState(0);
  const [catError, setCatError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function run() {
      try {
        const res = await fetch("/api/admin/services");
        const data = (await res.json()) as {
          categories?: CategoryItem[];
          services?: ServiceAdminItem[];
          barbers?: BarberOption[];
          error?: string;
        };
        if (!active) return;
        if (!res.ok) {
          setError(data.error ?? "Не удалось загрузить каталог");
          return;
        }
        setCategories(data.categories ?? []);
        setServices(data.services ?? []);
        setBarbers(data.barbers ?? []);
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

  function openCreateService() {
    setSrvId(null);
    setSrvCategoryId(categories[0]?.id ?? "");
    setSrvName("");
    setSrvSlug("");
    setSrvShortNote("");
    setSrvDescription("");
    setSrvDuration(60);
    setSrvPrice(180000);
    setSrvFeatured(false);
    setSrvActive(true);
    setSrvSortOrder(services.length + 1);
    setSrvOverrides(
      barbers.map((b) => ({
        barberId: b.id,
        barberName: b.name,
        enabled: b.isActive,
        customPriceUzs: "",
        customDurationMinutes: "",
      })),
    );
    setSrvError(null);
    setSrvOpen(true);
  }

  function openEditService(srv: ServiceAdminItem) {
    setSrvId(srv.id);
    setSrvCategoryId(srv.categoryId);
    setSrvName(srv.name);
    setSrvSlug(srv.slug);
    setSrvShortNote(srv.shortNote);
    setSrvDescription(srv.description);
    setSrvDuration(srv.durationMinutes);
    setSrvPrice(srv.priceUzs);
    setSrvFeatured(srv.isFeatured);
    setSrvActive(srv.isActive);
    setSrvSortOrder(srv.sortOrder);
    setSrvOverrides(
      barbers.map((b) => {
        const link = srv.barbers.find((l) => l.barberId === b.id);
        return {
          barberId: b.id,
          barberName: b.name,
          enabled: Boolean(link),
          customPriceUzs:
            link?.customPriceUzs !== null && link?.customPriceUzs !== undefined
              ? String(link.customPriceUzs)
              : "",
          customDurationMinutes:
            link?.customDurationMinutes !== null &&
            link?.customDurationMinutes !== undefined
              ? String(link.customDurationMinutes)
              : "",
        };
      }),
    );
    setSrvError(null);
    setSrvOpen(true);
  }

  async function handleSaveService(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSrvSaving(true);
    setSrvError(null);
    try {
      const payload = {
        categoryId: srvCategoryId,
        name: srvName.trim(),
        slug: srvSlug.trim(),
        shortNote: srvShortNote.trim(),
        description: srvDescription.trim(),
        durationMinutes: Number(srvDuration),
        priceUzs: Number(srvPrice),
        isFeatured: srvFeatured,
        isActive: srvActive,
        sortOrder: Number(srvSortOrder),
        barberOverrides: srvOverrides.map((o) => ({
          barberId: o.barberId,
          enabled: o.enabled,
          customPriceUzs: o.customPriceUzs.trim()
            ? Number(o.customPriceUzs)
            : null,
          customDurationMinutes: o.customDurationMinutes.trim()
            ? Number(o.customDurationMinutes)
            : null,
        })),
      };

      const url = srvId ? `/api/admin/services/${srvId}` : "/api/admin/services";
      const method = srvId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setSrvError(data.error ?? "Не удалось сохранить услугу");
        return;
      }

      setSrvOpen(false);
      showNotice(srvId ? "Услуга обновлена" : "Услуга добавлена");
      setReloadTick((t) => t + 1);
    } finally {
      setSrvSaving(false);
    }
  }

  async function handleDeleteService(srv: ServiceAdminItem) {
    if (!window.confirm(`Удалить или скрыть услугу «${srv.name}»?`)) return;
    const res = await fetch(`/api/admin/services/${srv.id}`, {
      method: "DELETE",
    });
    const data = (await res.json()) as { error?: string; message?: string };
    if (!res.ok) {
      setError(data.error ?? "Не удалось удалить услугу");
      return;
    }
    showNotice(data.message ?? `Услуга «${srv.name}» удалена`);
    setReloadTick((t) => t + 1);
  }

  function openCreateCategory() {
    setCatId(null);
    setCatName("");
    setCatSlug("");
    setCatDescription("");
    setCatSortOrder(categories.length + 1);
    setCatError(null);
    setCatOpen(true);
  }

  function openEditCategory(cat: CategoryItem) {
    setCatId(cat.id);
    setCatName(cat.name);
    setCatSlug(cat.slug);
    setCatDescription(cat.description);
    setCatSortOrder(cat.sortOrder);
    setCatError(null);
    setCatOpen(true);
  }

  async function handleSaveCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCatError(null);
    const url = catId ? `/api/admin/categories/${catId}` : "/api/admin/categories";
    const method = catId ? "PATCH" : "POST";
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: catName.trim(),
        slug: catSlug.trim(),
        description: catDescription.trim(),
        sortOrder: Number(catSortOrder),
      }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setCatError(data.error ?? "Не удалось сохранить категорию");
      return;
    }
    setCatOpen(false);
    showNotice(catId ? "Категория обновлена" : "Категория создана");
    setReloadTick((t) => t + 1);
  }

  async function handleDeleteCategory(cat: CategoryItem) {
    if (!window.confirm(`Удалить категорию «${cat.name}»?`)) return;
    const res = await fetch(`/api/admin/categories/${cat.id}`, {
      method: "DELETE",
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(data.error ?? "Не удалось удалить категорию");
      return;
    }
    showNotice(`Категория «${cat.name}» удалена`);
    setReloadTick((t) => t + 1);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-white/[0.08] pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-brass">
            Прайс-лист
          </p>
          <h1 className="mt-1.5 font-display text-4xl font-normal text-ivory">
            Услуги, категории и цены мастеров
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-full border border-white/[0.1] bg-surface p-1">
            <button
              type="button"
              onClick={() => setTab("services")}
              className={cn(
                "rounded-full px-4 py-1.5 text-xs transition",
                tab === "services"
                  ? "bg-brass font-medium text-[#080808]"
                  : "text-ash hover:text-ivory",
              )}
            >
              Услуги ({services.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("categories")}
              className={cn(
                "rounded-full px-4 py-1.5 text-xs transition",
                tab === "categories"
                  ? "bg-brass font-medium text-[#080808]"
                  : "text-ash hover:text-ivory",
              )}
            >
              Категории ({categories.length})
            </button>
          </div>

          <button
            type="button"
            onClick={tab === "services" ? openCreateService : openCreateCategory}
            className="inline-flex items-center gap-2 rounded-full bg-brass px-5 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#080808] hover:bg-brass-hover"
          >
            <Plus className="h-4 w-4" />
            <span>{tab === "services" ? "Добавить услугу" : "Добавить категорию"}</span>
          </button>
        </div>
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
      ) : tab === "services" ? (
        <div className="overflow-x-auto rounded-2xl border border-white/[0.08] bg-surface">
          <table className="w-full min-w-[820px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-white/[0.08] font-mono text-[10px] uppercase tracking-[0.16em] text-ash">
                <th className="px-4 py-3.5">Услуга</th>
                <th className="px-4 py-3.5">Категория</th>
                <th className="px-4 py-3.5">Длительность</th>
                <th className="px-4 py-3.5">Базовая цена</th>
                <th className="px-4 py-3.5">Мастера</th>
                <th className="px-4 py-3.5">Статус</th>
                <th className="px-4 py-3.5 text-right">Действия</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {services.map((srv) => {
                const customCount = srv.barbers.filter(
                  (l) => l.customPriceUzs !== null || l.customDurationMinutes !== null,
                ).length;

                return (
                  <tr key={srv.id} className="transition hover:bg-white/[0.02]">
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-ivory">{srv.name}</span>
                        {srv.isFeatured ? (
                          <Star className="h-3.5 w-3.5 fill-brass text-brass" />
                        ) : null}
                      </div>
                      <p className="mt-0.5 font-mono text-[11px] text-ash">
                        /{srv.slug}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-stone">{srv.category.name}</td>
                    <td className="px-4 py-3.5 font-mono text-stone font-tabular">
                      {srv.durationMinutes} мин
                    </td>
                    <td className="px-4 py-3.5 font-mono text-ivory font-tabular">
                      {formatPriceUzs(srv.priceUzs)}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-[11px] text-stone">
                      {srv.barbers.length} маст.
                      {customCount > 0 ? (
                        <span className="ml-1.5 text-brass">
                          ({customCount} инд.)
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={cn(
                          "rounded-full border px-2.5 py-0.5 font-mono text-[10px]",
                          srv.isActive
                            ? "border-[#4e8a6e]/40 bg-[#4e8a6e]/15 text-[#8ccba9]"
                            : "border-white/15 bg-white/[0.04] text-ash",
                        )}
                      >
                        {srv.isActive ? "Активна" : "Скрыта"}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditService(srv)}
                          className="rounded-lg border border-white/[0.12] p-1.5 text-stone hover:border-brass hover:text-brass"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteService(srv)}
                          className="rounded-lg border border-white/[0.12] p-1.5 text-ash hover:border-[#b4534e]/50 hover:text-[#e69e9a]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-surface p-5"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-display text-2xl font-normal text-ivory">
                      {cat.name}
                    </h2>
                    <p className="font-mono text-[11px] text-brass">/{cat.slug}</p>
                  </div>
                  <span className="rounded-full border border-white/[0.1] px-2.5 py-0.5 font-mono text-[10px] text-stone">
                    {cat._count.services} усл.
                  </span>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-ash">
                  {cat.description || "Без описания"}
                </p>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-3">
                <span className="font-mono text-[11px] text-ash">
                  Порядок: {cat.sortOrder}
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEditCategory(cat)}
                    className="rounded-lg border border-white/[0.12] p-1.5 text-stone hover:border-brass hover:text-brass"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteCategory(cat)}
                    className="rounded-lg border border-white/[0.12] p-1.5 text-ash hover:border-[#b4534e]/50 hover:text-[#e69e9a]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Service Modal */}
      {srvOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/75 p-4 backdrop-blur-sm">
          <div className="my-8 w-full max-w-3xl rounded-2xl border border-white/[0.12] bg-surface p-6">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
              <h2 className="font-display text-2xl font-normal text-ivory">
                {srvId ? "Редактировать услугу" : "Новая услуга"}
              </h2>
              <button
                type="button"
                onClick={() => setSrvOpen(false)}
                className="rounded-lg p-1 text-ash hover:text-ivory"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveService} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.14em] text-stone">
                    Название
                  </label>
                  <input
                    required
                    value={srvName}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSrvName(val);
                      if (!srvId) setSrvSlug(slugifyText(val));
                    }}
                    className="w-full rounded-lg border border-white/[0.1] bg-elevated px-3 py-2 text-xs text-ivory focus:border-brass focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.14em] text-stone">
                    Slug
                  </label>
                  <input
                    required
                    value={srvSlug}
                    onChange={(e) => setSrvSlug(e.target.value)}
                    className="w-full rounded-lg border border-white/[0.1] bg-elevated px-3 py-2 font-mono text-xs text-ivory focus:border-brass focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.14em] text-stone">
                    Категория
                  </label>
                  <select
                    required
                    value={srvCategoryId}
                    onChange={(e) => setSrvCategoryId(e.target.value)}
                    className="w-full rounded-lg border border-white/[0.1] bg-elevated px-3 py-2 text-xs text-ivory focus:border-brass focus:outline-none"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="mb-1 block font-mono text-[10px] text-stone">
                      Мин.
                    </label>
                    <input
                      type="number"
                      min={5}
                      max={480}
                      required
                      value={srvDuration}
                      onChange={(e) => setSrvDuration(Number(e.target.value))}
                      className="w-full rounded-lg border border-white/[0.1] bg-elevated px-2.5 py-2 font-mono text-xs text-ivory focus:border-brass focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-mono text-[10px] text-stone">
                      Цена UZS
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={5000}
                      required
                      value={srvPrice}
                      onChange={(e) => setSrvPrice(Number(e.target.value))}
                      className="w-full rounded-lg border border-white/[0.1] bg-elevated px-2.5 py-2 font-mono text-xs text-ivory focus:border-brass focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-mono text-[10px] text-stone">
                      Порядок
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={srvSortOrder}
                      onChange={(e) => setSrvSortOrder(Number(e.target.value))}
                      className="w-full rounded-lg border border-white/[0.1] bg-elevated px-2.5 py-2 font-mono text-xs text-ivory focus:border-brass focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.14em] text-stone">
                  Короткая пометка (для лендинга)
                </label>
                <input
                  value={srvShortNote}
                  onChange={(e) => setSrvShortNote(e.target.value)}
                  className="w-full rounded-lg border border-white/[0.1] bg-elevated px-3 py-2 text-xs text-ivory focus:border-brass focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.14em] text-stone">
                  Описание
                </label>
                <textarea
                  required
                  rows={2}
                  value={srvDescription}
                  onChange={(e) => setSrvDescription(e.target.value)}
                  className="w-full rounded-lg border border-white/[0.1] bg-elevated px-3 py-2 text-xs text-ivory focus:border-brass focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap gap-6 text-xs text-stone">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={srvFeatured}
                    onChange={(e) => setSrvFeatured(e.target.checked)}
                    className="accent-[#c9a46c]"
                  />
                  <span>Показывать в популярных на главной</span>
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={srvActive}
                    onChange={(e) => setSrvActive(e.target.checked)}
                    className="accent-[#c9a46c]"
                  />
                  <span>Активна в каталоге</span>
                </label>
              </div>

              {/* BarberService matrix */}
              <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
                <p className="mb-3 font-mono text-[10px] uppercase tracking-[0.18em] text-brass">
                  Привязка к мастерам и индивидуальные цены / длительность
                </p>
                <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                  {srvOverrides.map((ov, idx) => (
                    <div
                      key={ov.barberId}
                      className="grid grid-cols-1 items-center gap-2 rounded-lg border border-white/[0.05] bg-elevated/50 px-3 py-2 sm:grid-cols-[1fr_140px_140px]"
                    >
                      <label className="inline-flex items-center gap-2.5 text-xs text-ivory">
                        <input
                          type="checkbox"
                          checked={ov.enabled}
                          onChange={(e) =>
                            setSrvOverrides((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? { ...item, enabled: e.target.checked }
                                  : item,
                              ),
                            )
                          }
                          className="accent-[#c9a46c]"
                        />
                        <span>{ov.barberName}</span>
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={5000}
                        disabled={!ov.enabled}
                        value={ov.customPriceUzs}
                        onChange={(e) =>
                          setSrvOverrides((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, customPriceUzs: e.target.value }
                                : item,
                            ),
                          )
                        }
                        placeholder={`Цена (${srvPrice})`}
                        className="rounded-md border border-white/[0.1] bg-canvas px-2.5 py-1.5 font-mono text-[11px] text-ivory disabled:opacity-35 focus:border-brass focus:outline-none"
                      />
                      <input
                        type="number"
                        min={5}
                        max={480}
                        disabled={!ov.enabled}
                        value={ov.customDurationMinutes}
                        onChange={(e) =>
                          setSrvOverrides((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, customDurationMinutes: e.target.value }
                                : item,
                            ),
                          )
                        }
                        placeholder={`Мин. (${srvDuration})`}
                        className="rounded-md border border-white/[0.1] bg-canvas px-2.5 py-1.5 font-mono text-[11px] text-ivory disabled:opacity-35 focus:border-brass focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {srvError ? (
                <p className="rounded-lg border border-[#b4534e]/40 bg-[#b4534e]/10 px-3 py-2 text-xs text-[#e69e9a]">
                  {srvError}
                </p>
              ) : null}

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setSrvOpen(false)}
                  className="rounded-full border border-white/[0.12] px-5 py-2 text-xs text-stone hover:text-ivory"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  disabled={srvSaving}
                  className="rounded-full bg-brass px-6 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#080808] hover:bg-brass-hover disabled:opacity-50"
                >
                  {srvSaving ? "Сохранение…" : "Сохранить"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Category Modal */}
      {catOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-white/[0.12] bg-surface p-6">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
              <h2 className="font-display text-2xl font-normal text-ivory">
                {catId ? "Редактировать категорию" : "Новая категория"}
              </h2>
              <button
                type="button"
                onClick={() => setCatOpen(false)}
                className="rounded-lg p-1 text-ash hover:text-ivory"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCategory} className="mt-5 space-y-4">
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.14em] text-stone">
                  Название
                </label>
                <input
                  required
                  value={catName}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCatName(val);
                    if (!catId) setCatSlug(slugifyText(val));
                  }}
                  className="w-full rounded-lg border border-white/[0.1] bg-elevated px-3 py-2 text-xs text-ivory focus:border-brass focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.14em] text-stone">
                  Slug
                </label>
                <input
                  required
                  value={catSlug}
                  onChange={(e) => setCatSlug(e.target.value)}
                  className="w-full rounded-lg border border-white/[0.1] bg-elevated px-3 py-2 font-mono text-xs text-ivory focus:border-brass focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.14em] text-stone">
                  Описание
                </label>
                <textarea
                  rows={2}
                  value={catDescription}
                  onChange={(e) => setCatDescription(e.target.value)}
                  className="w-full rounded-lg border border-white/[0.1] bg-elevated px-3 py-2 text-xs text-ivory focus:border-brass focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.14em] text-stone">
                  Порядок сортировки
                </label>
                <input
                  type="number"
                  min={0}
                  value={catSortOrder}
                  onChange={(e) => setCatSortOrder(Number(e.target.value))}
                  className="w-full rounded-lg border border-white/[0.1] bg-elevated px-3 py-2 font-mono text-xs text-ivory focus:border-brass focus:outline-none"
                />
              </div>
              {catError ? (
                <p className="rounded-lg border border-[#b4534e]/40 bg-[#b4534e]/10 px-3 py-2 text-xs text-[#e69e9a]">
                  {catError}
                </p>
              ) : null}
              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setCatOpen(false)}
                  className="rounded-full border border-white/[0.12] px-5 py-2 text-xs text-stone hover:text-ivory"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  className="rounded-full bg-brass px-6 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#080808] hover:bg-brass-hover"
                >
                  Сохранить
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
