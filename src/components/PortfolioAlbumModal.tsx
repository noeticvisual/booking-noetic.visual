import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, X } from 'lucide-react';
import type { PortfolioShowcaseItem } from '../types/studio';
import {
  formatSlideCounter,
  formatSlideNumber,
  getAlbumPhotos,
  getNextSlideIndex,
} from '../utils/portfolioAlbum';
import { EditorialImage } from './EditorialImage';

interface PortfolioAlbumModalProps {
  item: PortfolioShowcaseItem;
  initialIndex?: number;
  onClose: () => void;
  onBookService: (category: string) => void;
}

const AUTO_SLIDE_INTERVAL_MS = 4200;
const SWIPE_THRESHOLD_PX = 52;

export function PortfolioAlbumModal({
  item,
  initialIndex = 0,
  onClose,
  onBookService,
}: PortfolioAlbumModalProps) {
  const allPhotos = getAlbumPhotos(item);
  const totalPhotos = allPhotos.length;
  const hasMultiple = totalPhotos > 1;

  const clampedInitial = Math.min(Math.max(0, initialIndex), Math.max(0, totalPhotos - 1));
  const [activeIndex, setActiveIndex] = useState(clampedInitial);
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);
  const [isStageHovered, setIsStageHovered] = useState(false);
  const [dragOffsetPx, setDragOffsetPx] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const dragStartXRef = useRef<number | null>(null);
  const dragMovedRef = useRef(false);
  const thumbRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    setActiveIndex(clampedInitial);
    setIsAutoPlaying(false);
  }, [item.id, clampedInitial]);

  useEffect(() => {
    closeButtonRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  const goRelative = useCallback(
    (delta: number) => {
      if (!hasMultiple) return;
      setActiveIndex((prev) => getNextSlideIndex(prev, totalPhotos, delta));
    },
    [hasMultiple, totalPhotos]
  );

  // Auto-slide respects hover & reduced motion preference
  useEffect(() => {
    if (!isAutoPlaying || !hasMultiple || isStageHovered || isDragging) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => getNextSlideIndex(prev, totalPhotos, 1));
    }, AUTO_SLIDE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [isAutoPlaying, hasMultiple, isStageHovered, isDragging, totalPhotos]);

  // Keep active thumbnail smoothly centered in contact-sheet strip
  useEffect(() => {
    const activeThumb = thumbRefs.current[activeIndex];
    if (activeThumb && typeof activeThumb.scrollIntoView === 'function') {
      activeThumb.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
  }, [activeIndex]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInteractiveTarget =
        target?.tagName === 'BUTTON' || target?.tagName === 'A' || target?.tagName === 'INPUT';

      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight' && hasMultiple) {
        e.preventDefault();
        setIsAutoPlaying(false);
        goRelative(1);
      } else if (e.key === 'ArrowLeft' && hasMultiple) {
        e.preventDefault();
        setIsAutoPlaying(false);
        goRelative(-1);
      } else if (e.key === ' ' && hasMultiple && !isInteractiveTarget) {
        e.preventDefault();
        setIsAutoPlaying((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goRelative, hasMultiple, onClose]);

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!hasMultiple || e.button !== 0) return;
    dragStartXRef.current = e.clientX;
    dragMovedRef.current = false;
    setIsDragging(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!isDragging || dragStartXRef.current === null) return;
    const deltaX = e.clientX - dragStartXRef.current;
    if (Math.abs(deltaX) > 6) {
      dragMovedRef.current = true;
    }
    const maxResistance = 180;
    const clamped = Math.max(-maxResistance, Math.min(maxResistance, deltaX));
    setDragOffsetPx(clamped);
  };

  const finishDrag = (e: PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    const deltaX = dragOffsetPx;
    setIsDragging(false);
    setDragOffsetPx(0);
    dragStartXRef.current = null;
    e.currentTarget.releasePointerCapture?.(e.pointerId);

    if (Math.abs(deltaX) >= SWIPE_THRESHOLD_PX) {
      setIsAutoPlaying(false);
      goRelative(deltaX < 0 ? 1 : -1);
    }
  };

  const progressRatio = totalPhotos > 0 ? (activeIndex + 1) / totalPhotos : 1;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Slide album foto ${item.title}`}
      className="album-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-[#141413]/88 p-3 sm:p-5 md:p-8"
      onClick={onClose}
    >
      <div
        className="album-modal-sheet flex max-h-[94vh] w-full max-w-[1120px] flex-col overflow-hidden border border-[#F7F5F0]/18 bg-[#F7F5F0] text-[#141413]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Editorial Album Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#141413]/12 bg-[#FAF9F6] px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#8C5E3C]">
              {item.eyebrow} · {item.category}
            </p>
            <h2 className="mt-0.5 truncate font-editorial text-2xl sm:text-3xl font-normal leading-tight text-[#141413]">
              {item.title}
            </h2>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <span className="tabular-nums-mono text-xs font-medium text-[#141413] whitespace-nowrap">
              {formatSlideCounter(activeIndex, totalPhotos)}
            </span>

            {hasMultiple && (
              <button
                type="button"
                onClick={() => setIsAutoPlaying((prev) => !prev)}
                aria-label={isAutoPlaying ? 'Jeda slide otomatis' : 'Putar slide otomatis'}
                aria-pressed={isAutoPlaying}
                className={`inline-flex items-center gap-1.5 border px-3 py-1.5 text-xs font-medium rounded-[2px] whitespace-nowrap transition-colors cursor-pointer ${
                  isAutoPlaying
                    ? 'border-[#8C5E3C] bg-[#8C5E3C] text-[#F7F5F0]'
                    : 'border-[#141413]/22 bg-[#F7F5F0] text-[#141413] hover:bg-[#EFECE4]'
                }`}
              >
                {isAutoPlaying ? (
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span className="hidden sm:inline">{isAutoPlaying ? 'Jeda' : 'Putar Slide'}</span>
              </button>
            )}

            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label="Tutup album"
              className="inline-flex h-9 items-center justify-center gap-1.5 border border-[#141413]/25 bg-[#F7F5F0] px-2.5 text-xs font-medium text-[#141413] rounded-[2px] outline-none transition-colors hover:bg-[#141413] hover:text-[#F7F5F0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C5E3C] cursor-pointer"
            >
              <span className="tabular-nums-mono hidden md:inline text-[10px] tracking-wider uppercase opacity-75">
                ESC
              </span>
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Museum Exhibition Slide Track Stage */}
        <div
          className="relative flex-1 overflow-hidden bg-[#141413] select-none touch-pan-y"
          onMouseEnter={() => setIsStageHovered(true)}
          onMouseLeave={() => setIsStageHovered(false)}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
        >
          <div
            className={`flex h-[50vh] min-h-[280px] max-h-[560px] w-full ${
              isDragging ? 'album-track-dragging cursor-grabbing' : 'album-track cursor-grab'
            }`}
            style={{
              transform: `translate3d(calc(-${activeIndex * 100}% + ${dragOffsetPx}px), 0, 0)`,
            }}
          >
            {allPhotos.map((src, idx) => (
              <div
                key={`${item.id}-modal-slide-${idx}`}
                className="flex h-full w-full shrink-0 items-center justify-center p-4 sm:p-6 md:p-8"
              >
                <figure className="flex h-full w-full items-center justify-center">
                  <img
                    src={src}
                    alt={`${item.title} — Lembar ${idx + 1} dari ${totalPhotos}`}
                    draggable={false}
                    className={`max-h-full max-w-full object-contain border border-[#F7F5F0]/14 bg-[#1B1A18] transition-opacity duration-300 ${
                      idx === activeIndex ? 'opacity-100' : 'opacity-55'
                    }`}
                  />
                </figure>
              </div>
            ))}
          </div>

          {hasMultiple && (
            <>
              <button
                type="button"
                onClick={() => {
                  setIsAutoPlaying(false);
                  goRelative(-1);
                }}
                aria-label="Slide sebelumnya"
                className="absolute top-1/2 left-3 sm:left-5 -translate-y-1/2 flex h-10 w-10 items-center justify-center border border-[#F7F5F0]/25 bg-[#141413]/80 text-[#F7F5F0] rounded-[2px] transition-colors hover:bg-[#F7F5F0] hover:text-[#141413] cursor-pointer"
              >
                <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsAutoPlaying(false);
                  goRelative(1);
                }}
                aria-label="Slide berikutnya"
                className="absolute top-1/2 right-3 sm:right-5 -translate-y-1/2 flex h-10 w-10 items-center justify-center border border-[#F7F5F0]/25 bg-[#141413]/80 text-[#F7F5F0] rounded-[2px] transition-colors hover:bg-[#F7F5F0] hover:text-[#141413] cursor-pointer"
              >
                <ChevronRight className="h-5 w-5" aria-hidden="true" />
              </button>
            </>
          )}

          {/* Hairline bronze progress indicator */}
          <div className="absolute right-0 bottom-0 left-0 h-[3px] bg-[#F7F5F0]/15">
            <div
              className="album-progress-fill h-full w-full bg-[#C09470]"
              style={{ transform: `scaleX(${progressRatio})` }}
            />
          </div>
        </div>

        {/* Contact-Sheet Thumbnail Filmstrip + Caption */}
        <footer className="border-t border-[#141413]/12 bg-[#FAF9F6] px-4 py-3.5 sm:px-6 sm:py-4 space-y-3">
          {hasMultiple && (
            <div
              role="tablist"
              aria-label="Daftar lembar foto dalam album"
              className="flex gap-2 overflow-x-auto pb-1.5"
            >
              {allPhotos.map((src, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <button
                    key={`${item.id}-thumb-${idx}`}
                    ref={(el) => {
                      thumbRefs.current[idx] = el;
                    }}
                    role="tab"
                    type="button"
                    aria-selected={isActive}
                    aria-label={`Lihat lembar ${idx + 1}`}
                    onClick={() => {
                      setIsAutoPlaying(false);
                      setActiveIndex(idx);
                    }}
                    className={`group/thumb relative h-14 w-16 sm:h-16 sm:w-20 shrink-0 overflow-hidden border transition-all rounded-[2px] cursor-pointer ${
                      isActive
                        ? 'border-[#8C5E3C] ring-1 ring-[#8C5E3C] opacity-100'
                        : 'border-[#141413]/15 opacity-60 hover:opacity-100'
                    }`}
                  >
                    <EditorialImage
                      src={src}
                      alt={`${item.title} mini ${idx + 1}`}
                      className="h-full"
                      aspectClassName="aspect-[5/4]"
                    />
                    <span
                      className={`tabular-nums-mono absolute right-1 bottom-0.5 px-1 text-[9px] font-medium ${
                        isActive
                          ? 'bg-[#8C5E3C] text-[#F7F5F0]'
                          : 'bg-[#141413]/75 text-[#F7F5F0]'
                      }`}
                    >
                      {formatSlideNumber(idx)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-xs leading-relaxed text-[#5C5A55]">
                <span className="tabular-nums-mono font-medium text-[#141413]">
                  Lembar {formatSlideCounter(activeIndex, totalPhotos)}
                </span>
                {item.caption ? ` — ${item.caption}` : ''}
              </p>
              {hasMultiple && (
                <p className="mt-0.5 hidden sm:block text-[11px] text-[#5C5A55]/85">
                  Geser foto kiri/kanan atau gunakan tombol panah keyboard untuk berpindah lembar.
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                onClose();
                onBookService(item.category);
              }}
              className="bg-[#141413] px-4 py-2 text-xs font-medium text-[#F7F5F0] rounded-[2px] transition-colors hover:bg-[#8C5E3C] whitespace-nowrap cursor-pointer"
            >
              Booking Layanan {item.category}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
