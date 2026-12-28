"use client";

import { Eye, EyeOff, Loader2, MessageSquare, Star, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";

interface ReviewAdminItem {
  id: string;
  barberId: string;
  rating: number;
  comment: string;
  adminReply: string | null;
  isPublished: boolean;
  createdAt: string;
  barber: { id: string; name: string; slug: string };
  client: { id: string; name: string; phone: string };
  serviceName: string;
  bookingCode: string;
}

interface BarberOption {
  id: string;
  name: string;
}

const DATE_FMT = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Asia/Tashkent",
});

export function ReviewsManager() {
  const [reviews, setReviews] = useState<ReviewAdminItem[]>([]);
  const [barbers, setBarbers] = useState<BarberOption[]>([]);
  const [barberFilter, setBarberFilter] = useState("all");
  const [publishedFilter, setPublishedFilter] = useState("all");
  const [ratingFilter, setRatingFilter] = useState("all");
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let active = true;
    async function run() {
      try {
        const params = new URLSearchParams();
        if (barberFilter !== "all") params.set("barberId", barberFilter);
        if (publishedFilter !== "all") params.set("isPublished", publishedFilter);
        if (ratingFilter !== "all") params.set("rating", ratingFilter);

        const res = await fetch(`/api/admin/reviews?${params.toString()}`);
        const data = (await res.json()) as {
          reviews?: ReviewAdminItem[];
          barbers?: BarberOption[];
          error?: string;
        };
        if (!active) return;
        if (!res.ok) {
          setError(data.error ?? "Не удалось загрузить отзывы");
          return;
        }
        const list = data.reviews ?? [];
        setReviews(list);
        setBarbers(data.barbers ?? []);
        setReplyDrafts((prev) => {
          const next = { ...prev };
          for (const r of list) {
            if (next[r.id] === undefined) {
              next[r.id] = r.adminReply ?? "";
            }
          }
          return next;
        });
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
  }, [barberFilter, publishedFilter, ratingFilter, reloadTick]);

  function showNotice(text: string) {
    setNotice(text);
    window.setTimeout(() => setNotice(null), 3500);
  }

  async function handleTogglePublish(review: ReviewAdminItem) {
    const res = await fetch(`/api/admin/reviews/${review.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPublished: !review.isPublished }),
    });
    if (res.ok) {
      showNotice(
        !review.isPublished ? "Отзыв опубликован на сайте" : "Отзыв скрыт с сайта",
      );
      setReloadTick((t) => t + 1);
    }
  }

  async function handleSaveReply(reviewId: string) {
    const res = await fetch(`/api/admin/reviews/${reviewId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        adminReply: replyDrafts[reviewId]?.trim() || null,
      }),
    });
    if (res.ok) {
      showNotice("Ответ администратора сохранён");
      setReloadTick((t) => t + 1);
    }
  }

  async function handleDelete(reviewId: string) {
    if (!window.confirm("Удалить этот отзыв безвозвратно?")) return;
    const res = await fetch(`/api/admin/reviews/${reviewId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      showNotice("Отзыв удалён, рейтинг мастера пересчитан");
      setReloadTick((t) => t + 1);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-white/[0.08] pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-brass">
            Репутация
          </p>
          <h1 className="mt-1.5 font-display text-4xl font-normal text-ivory">
            Модерация отзывов
          </h1>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <select
            value={barberFilter}
            onChange={(e) => setBarberFilter(e.target.value)}
            className="rounded-lg border border-white/[0.1] bg-surface px-3 py-2 text-xs text-ivory focus:border-brass focus:outline-none"
          >
            <option value="all">Все мастера</option>
            {barbers.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>

          <select
            value={publishedFilter}
            onChange={(e) => setPublishedFilter(e.target.value)}
            className="rounded-lg border border-white/[0.1] bg-surface px-3 py-2 text-xs text-ivory focus:border-brass focus:outline-none"
          >
            <option value="all">Все отзывы</option>
            <option value="true">Опубликованные</option>
            <option value="false">Скрытые</option>
          </select>

          <select
            value={ratingFilter}
            onChange={(e) => setRatingFilter(e.target.value)}
            className="rounded-lg border border-white/[0.1] bg-surface px-3 py-2 text-xs text-ivory focus:border-brass focus:outline-none"
          >
            <option value="all">Любая оценка</option>
            {[5, 4, 3, 2, 1].map((r) => (
              <option key={r} value={String(r)}>
                {r} ★
              </option>
            ))}
          </select>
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
      ) : reviews.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.08] bg-surface py-16 text-center text-sm text-ash">
          Отзывы по выбранным фильтрам не найдены
        </div>
      ) : (
        <div className="space-y-4">
          {reviews.map((review) => (
            <div
              key={review.id}
              className="rounded-2xl border border-white/[0.08] bg-surface p-5"
            >
              <div className="flex flex-col justify-between gap-3 border-b border-white/[0.06] pb-4 sm:flex-row sm:items-start">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="inline-flex items-center gap-0.5 text-brass">
                      {Array.from({ length: 5 }, (_, i) => (
                        <Star
                          key={i}
                          className={cn(
                            "h-3.5 w-3.5",
                            i < review.rating
                              ? "fill-brass text-brass"
                              : "text-white/15",
                          )}
                        />
                      ))}
                    </span>
                    <span className="text-sm font-medium text-ivory">
                      {review.client.name}
                    </span>
                    <span
                      className={cn(
                        "rounded-full border px-2 py-0.5 font-mono text-[10px]",
                        review.isPublished
                          ? "border-[#4e8a6e]/40 bg-[#4e8a6e]/15 text-[#8ccba9]"
                          : "border-white/15 bg-white/[0.04] text-ash",
                      )}
                    >
                      {review.isPublished ? "Опубликован" : "Скрыт"}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-[11px] text-ash">
                    Мастер: <span className="text-stone">{review.barber.name}</span>{" "}
                    · {review.serviceName} · {review.bookingCode} ·{" "}
                    {DATE_FMT.format(new Date(review.createdAt))}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleTogglePublish(review)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.12] px-3 py-1.5 text-xs text-stone hover:border-brass hover:text-ivory"
                  >
                    {review.isPublished ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5" />
                        Скрыть
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5 text-[#8ccba9]" />
                        Опубликовать
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(review.id)}
                    className="rounded-lg border border-white/[0.12] p-1.5 text-ash hover:border-[#b4534e]/50 hover:text-[#e69e9a]"
                    title="Удалить отзыв"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-ivory/90">
                «{review.comment}»
              </p>

              <div className="mt-4 rounded-xl border border-white/[0.06] bg-elevated/50 p-3.5">
                <label className="mb-2 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-brass">
                  <MessageSquare className="h-3 w-3" />
                  <span>Ответ администратора</span>
                </label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    value={replyDrafts[review.id] ?? ""}
                    onChange={(e) =>
                      setReplyDrafts((prev) => ({
                        ...prev,
                        [review.id]: e.target.value,
                      }))
                    }
                    placeholder="Напишите вежливый ответ от имени NOIR CUT…"
                    className="flex-1 rounded-lg border border-white/[0.1] bg-canvas px-3 py-2 text-xs text-ivory focus:border-brass focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => void handleSaveReply(review.id)}
                    className="rounded-full bg-brass px-5 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#080808] hover:bg-brass-hover"
                  >
                    Сохранить ответ
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
