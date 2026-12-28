"use client";

import {
  Loader2,
  Lock,
  Phone,
  Save,
  Send,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { BOOKING_STATUS_META } from "@/components/admin/admin-types";
import { formatPriceUzs } from "@/config/site";
import { cn } from "@/lib/cn";
import { formatSalonDateRu } from "@/lib/time";

interface ClientHistoryResponse {
  client: {
    id: string;
    name: string;
    phone: string;
    telegramUsername: string | null;
  };
  note: string;
  noteUpdatedAt: string | null;
  summary: {
    totalVisits: number;
    completedVisits: number;
    noShowCount: number;
    totalSpentUzs: number;
  };
  bookings: {
    id: string;
    publicCode: string;
    date: string;
    time: string;
    serviceName: string;
    durationMinutes: number;
    priceUzs: number;
    status: string;
    comment: string | null;
  }[];
}

interface ClientCardDrawerProps {
  clientId: string | null;
  onClose: () => void;
  onNoteSaved: (clientId: string, note: string) => void;
}

export function ClientCardDrawer({
  clientId,
  onClose,
  onNoteSaved,
}: ClientCardDrawerProps) {
  const [data, setData] = useState<ClientHistoryResponse | null>(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!clientId) return;
    let active = true;
    async function run() {
      setLoading(true);
      setError(null);
      setSavedMsg(null);
      try {
        const res = await fetch(`/api/barber/clients/${clientId}`);
        const json = (await res.json()) as ClientHistoryResponse & { error?: string };
        if (!active) return;
        if (!res.ok) {
          setError(json.error ?? "Не удалось загрузить карточку клиента");
          setData(null);
          return;
        }
        setData(json);
        setNoteDraft(json.note ?? "");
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
  }, [clientId]);

  if (!clientId) return null;

  async function handleSaveNote() {
    if (!clientId) return;
    setSaving(true);
    setSavedMsg(null);
    setError(null);
    try {
      const res = await fetch(`/api/barber/clients/${clientId}/notes`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note: noteDraft }),
      });
      const json = (await res.json()) as {
        note?: string;
        updatedAt?: string | null;
        error?: string;
      };
      if (!res.ok) {
        setError(json.error ?? "Не удалось сохранить заметку");
        return;
      }
      const nextNote = json.note ?? "";
      setNoteDraft(nextNote);
      setData((prev) =>
        prev ? { ...prev, note: nextNote, noteUpdatedAt: json.updatedAt ?? null } : prev,
      );
      onNoteSaved(clientId, nextNote);
      setSavedMsg("Приватная заметка сохранена");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-white/[0.1] bg-surface shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/[0.08] px-6 py-5">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-brass">
              Карточка клиента
            </p>
            <h2 className="mt-0.5 font-display text-2xl font-normal text-ivory">
              {data?.client.name ?? "Загрузка…"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-ash transition hover:bg-white/[0.06] hover:text-ivory"
            aria-label="Закрыть карточку"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {loading ? (
            <div className="flex min-h-[220px] items-center justify-center">
              <Loader2 className="h-5 w-5 animate-spin text-brass" />
            </div>
          ) : error && !data ? (
            <div className="rounded-xl border border-[#b4534e]/40 bg-[#b4534e]/10 p-4 text-sm text-[#e69e9a]">
              {error}
            </div>
          ) : data ? (
            <div className="space-y-6">
              {/* Contacts */}
              <div className="flex flex-wrap gap-3 font-mono text-xs text-stone">
                <a
                  href={`tel:${data.client.phone}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-elevated px-3.5 py-1.5 hover:border-brass hover:text-ivory"
                >
                  <Phone className="h-3.5 w-3.5 text-brass" />
                  <span>{data.client.phone}</span>
                </a>
                {data.client.telegramUsername ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-elevated px-3.5 py-1.5">
                    <Send className="h-3.5 w-3.5 text-brass" />
                    <span>@{data.client.telegramUsername}</span>
                  </span>
                ) : null}
              </div>

              {/* Summary */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-white/[0.07] bg-elevated/60 p-3">
                  <p className="font-mono text-[10px] uppercase text-ash">Визитов</p>
                  <p className="mt-1 font-mono text-xl text-ivory font-tabular">
                    {data.summary.totalVisits}
                  </p>
                </div>
                <div className="rounded-xl border border-white/[0.07] bg-elevated/60 p-3">
                  <p className="font-mono text-[10px] uppercase text-ash">Завершено</p>
                  <p className="mt-1 font-mono text-xl text-[#8ccba9] font-tabular">
                    {data.summary.completedVisits}
                  </p>
                </div>
                <div className="rounded-xl border border-white/[0.07] bg-elevated/60 p-3">
                  <p className="font-mono text-[10px] uppercase text-ash">Неявок</p>
                  <p className="mt-1 font-mono text-xl text-[#e69e9a] font-tabular">
                    {data.summary.noShowCount}
                  </p>
                </div>
                <div className="rounded-xl border border-white/[0.07] bg-elevated/60 p-3">
                  <p className="font-mono text-[10px] uppercase text-ash">Чек</p>
                  <p className="mt-1 font-mono text-xs text-brass font-tabular">
                    {formatPriceUzs(data.summary.totalSpentUzs)}
                  </p>
                </div>
              </div>

              {/* Private note */}
              <div className="rounded-2xl border border-brass/25 bg-brass/[0.04] p-4">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-brass">
                    <Lock className="h-3 w-3" />
                    <span>Приватная заметка о стрижке</span>
                  </span>
                  <span className="font-mono text-[10px] text-ash">
                    Видна только вам
                  </span>
                </div>

                <textarea
                  rows={4}
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  placeholder="Например: фейд с 0.5, верх не снимать ножницами, вихрь справа, предпочитает матовую глину и эспрессо без сахара…"
                  className="w-full rounded-xl border border-white/[0.1] bg-canvas p-3 text-xs leading-relaxed text-ivory placeholder:text-ash/60 focus:border-brass focus:outline-none"
                />

                {error ? (
                  <p className="mt-2 text-xs text-[#e69e9a]">{error}</p>
                ) : null}
                {savedMsg ? (
                  <p className="mt-2 text-xs text-[#8ccba9]">{savedMsg}</p>
                ) : null}

                <div className="mt-3 flex items-center justify-between gap-3">
                  <span className="font-mono text-[10px] text-ash">
                    {data.noteUpdatedAt
                      ? `Обновлено: ${new Intl.DateTimeFormat("ru-RU", {
                          day: "2-digit",
                          month: "2-digit",
                          hour: "2-digit",
                          minute: "2-digit",
                          timeZone: "Asia/Tashkent",
                        }).format(new Date(data.noteUpdatedAt))}`
                      : "Заметка пока пуста"}
                  </span>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSaveNote()}
                    className="inline-flex items-center gap-1.5 rounded-full bg-brass px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#080808] hover:bg-brass-hover disabled:opacity-50"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>{saving ? "Сохраняем…" : "Сохранить"}</span>
                  </button>
                </div>
              </div>

              {/* Visit history */}
              <div>
                <h3 className="mb-3 font-mono text-[11px] uppercase tracking-[0.18em] text-stone">
                  История визитов к вам
                </h3>
                <div className="space-y-2.5">
                  {data.bookings.map((bk) => {
                    const meta =
                      BOOKING_STATUS_META[bk.status] ?? BOOKING_STATUS_META.CONFIRMED;
                    return (
                      <div
                        key={bk.id}
                        className="rounded-xl border border-white/[0.07] bg-elevated/60 p-3.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs text-ivory font-tabular">
                            {formatSalonDateRu(bk.date)} · {bk.time}
                          </span>
                          <span
                            className={cn(
                              "rounded-full border px-2 py-0.5 font-mono text-[10px]",
                              meta.className,
                            )}
                          >
                            {meta.label}
                          </span>
                        </div>
                        <div className="mt-1.5 flex items-center justify-between gap-2 text-xs">
                          <span className="text-stone">{bk.serviceName}</span>
                          <span className="font-mono text-ash font-tabular">
                            {formatPriceUzs(bk.priceUzs)}
                          </span>
                        </div>
                        {bk.comment ? (
                          <p className="mt-1.5 text-[11px] text-ash">
                            Комментарий: {bk.comment}
                          </p>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </aside>
    </div>
  );
}
