import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { PortfolioShowcaseItem } from '../types/studio';
import { EditorialImage } from './EditorialImage';

interface PortfolioAlbumModalProps {
  item: PortfolioShowcaseItem;
  onClose: () => void;
  onBookService: (category: string) => void;
}

export function PortfolioAlbumModal({
  item,
  onClose,
  onBookService,
}: PortfolioAlbumModalProps) {
  const allPhotos = [item.image_src, ...(item.album_images ?? [])].filter(Boolean);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    setActiveIndex(0);
  }, [item.id]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight' && allPhotos.length > 1) {
        setActiveIndex((prev) => (prev + 1) % allPhotos.length);
      } else if (e.key === 'ArrowLeft' && allPhotos.length > 1) {
        setActiveIndex((prev) => (prev - 1 + allPhotos.length) % allPhotos.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [allPhotos.length, onClose]);

  const currentSrc = allPhotos[activeIndex] ?? item.image_src;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Album foto ${item.title}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#141413]/85 p-4 md:p-8"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-[980px] flex-col border border-[#F7F5F0]/15 bg-[#F7F5F0] text-[#141413]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="flex items-start justify-between gap-4 border-b border-[#141413]/12 px-5 py-4">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#8C5E3C]">
              {item.eyebrow} · {item.category}
            </p>
            <h2 className="mt-0.5 font-editorial text-2xl font-normal text-[#141413]">
              {item.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup album"
            className="flex h-9 w-9 shrink-0 items-center justify-center border border-[#141413]/20 text-[#141413] rounded-[2px] hover:bg-[#EFECE4] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Main Image Stage */}
        <div className="relative flex-1 overflow-hidden bg-[#141413]">
          <div className="mx-auto flex h-[52vh] min-h-[300px] max-h-[540px] items-center justify-center">
            <img
              src={currentSrc}
              alt={`${item.title} — Foto ${activeIndex + 1}`}
              className="h-full w-full object-contain"
            />
          </div>

          {allPhotos.length > 1 && (
            <>
              <button
                type="button"
                onClick={() =>
                  setActiveIndex((prev) => (prev - 1 + allPhotos.length) % allPhotos.length)
                }
                aria-label="Foto sebelumnya"
                className="absolute top-1/2 left-3 -translate-y-1/2 flex h-10 w-10 items-center justify-center bg-[#F7F5F0]/90 text-[#141413] rounded-[2px] hover:bg-[#F7F5F0] cursor-pointer"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => setActiveIndex((prev) => (prev + 1) % allPhotos.length)}
                aria-label="Foto berikutnya"
                className="absolute top-1/2 right-3 -translate-y-1/2 flex h-10 w-10 items-center justify-center bg-[#F7F5F0]/90 text-[#141413] rounded-[2px] hover:bg-[#F7F5F0] cursor-pointer"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}
        </div>

        {/* Thumbnails + Footer CTA */}
        <div className="border-t border-[#141413]/12 bg-[#FAF9F6] px-5 py-4 space-y-3">
          {allPhotos.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {allPhotos.map((src, idx) => (
                <button
                  key={`${src.slice(0, 24)}-${idx}`}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`Pilih foto ${idx + 1}`}
                  className={`h-14 w-14 shrink-0 overflow-hidden border-2 cursor-pointer ${
                    idx === activeIndex ? 'border-[#8C5E3C]' : 'border-transparent opacity-70 hover:opacity-100'
                  }`}
                >
                  <EditorialImage
                    src={src}
                    alt={`${item.title} ${idx + 1}`}
                    className="h-full"
                    aspectClassName="aspect-square"
                  />
                </button>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#5C5A55]">
              <span className="tabular-nums-mono font-medium text-[#141413]">
                {activeIndex + 1} / {allPhotos.length}
              </span>{' '}
              — {item.caption}
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                onBookService(item.category);
              }}
              className="bg-[#141413] px-4 py-2 text-xs font-medium text-[#F7F5F0] rounded-[2px] hover:bg-[#8C5E3C] whitespace-nowrap cursor-pointer"
            >
              Booking Layanan {item.category}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
