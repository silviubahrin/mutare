import React, { useEffect } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

export interface LightboxPhoto {
  src: string;
  title: string;
  caption?: string;
}

interface PhotoLightboxProps {
  photos: LightboxPhoto[];
  activeIndex: number | null;
  onClose: () => void;
  onChangeIndex: (index: number) => void;
}

export const PhotoLightbox: React.FC<PhotoLightboxProps> = ({
  photos,
  activeIndex,
  onClose,
  onChangeIndex,
}) => {
  useEffect(() => {
    if (activeIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") onChangeIndex((activeIndex + 1) % photos.length);
      if (e.key === "ArrowLeft") onChangeIndex((activeIndex - 1 + photos.length) % photos.length);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeIndex, photos.length, onClose, onChangeIndex]);

  if (activeIndex === null || !photos[activeIndex]) return null;
  const current = photos[activeIndex];
  const base = import.meta.env.BASE_URL;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col justify-between bg-[#141517]/92 p-4 backdrop-blur-sm sm:p-8"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={current.title}
    >
      <div
        className="flex items-center justify-between text-[#F4F2ED]"
        onClick={(e) => e.stopPropagation()}
      >
        <div>
          <p className="text-sm font-semibold">{current.title}</p>
          {current.caption && <p className="text-xs text-[#C7C2B8]">{current.caption}</p>}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-full bg-white/12 p-2 text-[#F4F2ED] hover:bg-white/22"
          aria-label="Închide poza"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div
        className="relative mx-auto my-4 flex max-h-[75dvh] w-full max-w-5xl flex-1 items-center justify-center"
        onClick={(e) => e.stopPropagation()}
      >
        {photos.length > 1 && (
          <button
            type="button"
            onClick={() => onChangeIndex((activeIndex - 1 + photos.length) % photos.length)}
            className="absolute left-1 z-10 rounded-full bg-black/55 p-2.5 text-white hover:bg-black/75 sm:left-3"
            aria-label="Poza anterioară"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
        )}

        <img
          src={`${base}${current.src}`}
          alt={current.title}
          className="max-h-[74dvh] w-auto max-w-full rounded-xl object-contain shadow-2xl"
        />

        {photos.length > 1 && (
          <button
            type="button"
            onClick={() => onChangeIndex((activeIndex + 1) % photos.length)}
            className="absolute right-1 z-10 rounded-full bg-black/55 p-2.5 text-white hover:bg-black/75 sm:right-3"
            aria-label="Poza următoare"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        )}
      </div>

      {photos.length > 1 && (
        <div
          className="mx-auto flex max-w-full gap-2 overflow-x-auto pb-1 no-scrollbar"
          onClick={(e) => e.stopPropagation()}
        >
          {photos.map((p, idx) => (
            <button
              key={p.src}
              type="button"
              onClick={() => onChangeIndex(idx)}
              className={`h-12 w-16 shrink-0 overflow-hidden rounded-lg border-2 transition ${
                idx === activeIndex ? "border-[#D8A13B] opacity-100" : "border-transparent opacity-55 hover:opacity-85"
              }`}
            >
              <img src={`${base}${p.src}`} alt={p.title} className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
