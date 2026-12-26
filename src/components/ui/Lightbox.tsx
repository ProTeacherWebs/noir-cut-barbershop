"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import Image from "next/image";
import { useEffect } from "react";

export interface LightboxSlide {
  imageUrl: string;
  caption: string;
}

interface LightboxProps {
  slides: LightboxSlide[];
  activeIndex: number | null;
  onClose: () => void;
  onChangeIndex: (nextIndex: number) => void;
}

export function Lightbox({
  slides,
  activeIndex,
  onClose,
  onChangeIndex,
}: LightboxProps) {
  const isOpen = activeIndex !== null && slides.length > 0;
  const currentSlide = isOpen ? slides[activeIndex] : null;

  useEffect(() => {
    if (!isOpen || activeIndex === null) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      } else if (event.key === "ArrowRight") {
        onChangeIndex((activeIndex + 1) % slides.length);
      } else if (event.key === "ArrowLeft") {
        onChangeIndex((activeIndex - 1 + slides.length) % slides.length);
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [activeIndex, isOpen, onChangeIndex, onClose, slides.length]);

  return (
    <AnimatePresence>
      {isOpen && currentSlide && activeIndex !== null ? (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Просмотр фотографии"
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#050505]/95 p-4 backdrop-blur-md sm:p-8"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          onClick={onClose}
        >
          <div
            className="flex w-full max-w-5xl items-center justify-between pb-4 text-xs uppercase tracking-[0.2em] text-ash"
            onClick={(event) => event.stopPropagation()}
          >
            <span className="font-mono font-tabular text-ivory/80">
              {String(activeIndex + 1).padStart(2, "0")} /{" "}
              {String(slides.length).padStart(2, "0")}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 text-ivory transition hover:border-brass hover:text-brass"
              aria-label="Закрыть просмотр"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div
            className="relative flex w-full max-w-5xl flex-1 items-center justify-center"
            onClick={(event) => event.stopPropagation()}
          >
            {slides.length > 1 ? (
              <button
                type="button"
                onClick={() =>
                  onChangeIndex((activeIndex - 1 + slides.length) % slides.length)
                }
                className="absolute left-2 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-black/60 text-ivory backdrop-blur-sm transition hover:border-brass hover:text-brass sm:-left-6"
                aria-label="Предыдущее фото"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            ) : null}

            <motion.div
              key={currentSlide.imageUrl}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="relative aspect-[4/3] w-full max-w-4xl overflow-hidden border border-white/10 bg-elevated"
            >
              <Image
                src={currentSlide.imageUrl}
                alt={currentSlide.caption}
                fill
                sizes="(max-width: 1024px) 95vw, 900px"
                className="object-cover"
              />
            </motion.div>

            {slides.length > 1 ? (
              <button
                type="button"
                onClick={() => onChangeIndex((activeIndex + 1) % slides.length)}
                className="absolute right-2 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-black/60 text-ivory backdrop-blur-sm transition hover:border-brass hover:text-brass sm:-right-6"
                aria-label="Следующее фото"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            ) : null}
          </div>

          <p
            className="mt-4 max-w-2xl text-center text-sm text-stone"
            onClick={(event) => event.stopPropagation()}
          >
            {currentSlide.caption}
          </p>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
