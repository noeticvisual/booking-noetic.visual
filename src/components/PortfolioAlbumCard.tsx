import { useState } from 'react';
import { ArrowUpRight, ChevronLeft, ChevronRight, Images } from 'lucide-react';
import type { PortfolioShowcaseItem } from '../types/studio';
import {
  MAX_ALBUM_PHOTOS_PER_SESSION,
  formatSlideCounter,
  getAlbumPhotos,
  getNextSlideIndex,
} from '../utils/portfolioAlbum';
import { EditorialImage } from './EditorialImage';

interface PortfolioAlbumCardProps {
  item: PortfolioShowcaseItem;
  featured?: boolean;
  onOpenAlbum: (item: PortfolioShowcaseItem, initialIndex?: number) => void;
  onBookService: (category: string) => void;
}

export function PortfolioAlbumCard({
  item,
  featured = false,
  onOpenAlbum,
  onBookService,
}: PortfolioAlbumCardProps) {
  const photos = getAlbumPhotos(item);
  const totalPhotos = photos.length;
  const hasSlides = totalPhotos > 1;
  const [previewIdx, setPreviewIdx] = useState(0);

  const safeIdx = previewIdx < totalPhotos ? previewIdx : 0;
  const progressRatio = totalPhotos > 0 ? (safeIdx + 1) / totalPhotos : 1;

  const stepSlide = (delta: number) => {
    if (!hasSlides) return;
    setPreviewIdx((prev) => getNextSlideIndex(prev, totalPhotos, delta));
  };

  if (featured) {
    return (
      <article className="group/folio relative grid grid-cols-1 min-w-0 gap-8 border border-[#F5F5F5]/12 bg-[#141414] p-5 sm:p-8 lg:grid-cols-12 lg:items-center lg:gap-10 rounded-[2px]">
        {/* Stacked editorial folio frame */}
        <div className="relative min-w-0 lg:col-span-7 pb-3 pr-3 sm:pb-4 sm:pr-4">
          {hasSlides && (
            <>
              <div
                aria-hidden="true"
                className="album-sheet-back pointer-events-none absolute top-3 left-3 right-0 bottom-0 border border-[#F5F5F5]/10 bg-[#1B1B1B] group-hover/folio:translate-x-1 group-hover/folio:translate-y-1"
              />
              <div
                aria-hidden="true"
                className="album-sheet-back pointer-events-none absolute top-1.5 left-1.5 right-1.5 bottom-1.5 border border-[#F5F5F5]/12 bg-[#222222] group-hover/folio:translate-x-0.5 group-hover/folio:translate-y-0.5"
              />
            </>
          )}

          <div className="relative overflow-hidden border border-[#F5F5F5]/14 bg-[#0D0D0D]">
            <div
              role="button"
              tabIndex={0}
              onClick={() => onOpenAlbum(item, safeIdx)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onOpenAlbum(item, safeIdx);
                }
              }}
              aria-label={`Buka slide album ${item.title}`}
              className="relative aspect-[4/3] sm:aspect-[16/11] w-full overflow-hidden cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9A982]"
            >
              <div
                className="album-track flex h-full w-full"
                style={{ transform: `translate3d(-${safeIdx * 100}%, 0, 0)` }}
              >
                {photos.map((src, idx) => (
                  <div key={`${item.id}-feat-${idx}`} className="h-full w-full shrink-0">
                    <EditorialImage
                      src={src}
                      alt={`${item.title} — Lembar ${idx + 1}`}
                      className="h-full transition-transform duration-700 ease-out group-hover/folio:scale-[1.018]"
                      aspectClassName="aspect-[16/11]"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Slide hairline progress bar */}
            <div className="h-[2px] w-full bg-[#F5F5F5]/10">
              <div
                className="album-progress-fill h-full w-full bg-[#C9A982]"
                style={{ transform: `scaleX(${progressRatio})` }}
              />
            </div>

            {hasSlides && (
              <div className="flex items-center justify-between gap-3 border-t border-[#F5F5F5]/10 bg-[#141414] px-3.5 py-2.5">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => stepSlide(-1)}
                    aria-label={`Slide sebelumnya untuk ${item.title}`}
                    className="flex h-7 w-7 items-center justify-center border border-[#F5F5F5]/18 bg-[#0D0D0D] text-[#F5F5F5] rounded-[2px] transition-colors hover:border-[#C9A982] cursor-pointer"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => stepSlide(1)}
                    aria-label={`Slide berikutnya untuk ${item.title}`}
                    className="flex h-7 w-7 items-center justify-center border border-[#F5F5F5]/18 bg-[#0D0D0D] text-[#F5F5F5] rounded-[2px] transition-colors hover:border-[#C9A982] cursor-pointer"
                  >
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                <span className="tabular-nums-mono text-[11px] font-medium text-[#F5F5F5]">
                  {formatSlideCounter(safeIdx, totalPhotos)}
                </span>

                <button
                  type="button"
                  onClick={() => onOpenAlbum(item, safeIdx)}
                  className="text-[11px] font-medium text-[#C9A982] underline underline-offset-4 hover:text-[#F5F5F5] whitespace-nowrap cursor-pointer"
                >
                  Tampilan Penuh
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Editorial metadata column */}
        <div className="flex min-w-0 flex-col justify-between gap-6 lg:col-span-5">
          <div>
            <p className="font-mono text-[10px] font-medium tracking-[0.18em] uppercase text-[#C9A982]">
              Album Pilihan · {item.eyebrow} · {item.category}
            </p>
            <h3 className="mt-3 font-editorial text-3xl sm:text-4xl font-normal leading-[1.08] text-[#F5F5F5]">
              {item.title}
            </h3>
            {item.caption && (
              <p className="mt-4 text-sm leading-relaxed text-[#9A9893] max-w-prose">
                {item.caption}
              </p>
            )}

            <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-b border-[#F5F5F5]/10 py-4 text-xs">
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#9A9893]">
                  Lembar Tersimpan
                </dt>
                <dd className="tabular-nums-mono mt-1 text-sm font-medium text-[#F5F5F5]">
                  {totalPhotos} / {MAX_ALBUM_PHOTOS_PER_SESSION} Foto
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#9A9893]">
                  Kategori Sesi
                </dt>
                <dd className="mt-1 text-sm font-medium text-[#F5F5F5]">{item.category}</dd>
              </div>
            </dl>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onOpenAlbum(item, safeIdx)}
              className="inline-flex items-center gap-2 bg-[#F5F5F5] px-5 py-2.5 text-xs font-medium text-[#0D0D0D] rounded-[2px] whitespace-nowrap transition-colors hover:bg-[#C9A982] cursor-pointer"
            >
              <Images className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{hasSlides ? `Buka Slide Album (${totalPhotos})` : 'Lihat Foto Penuh'}</span>
            </button>
            <button
              type="button"
              onClick={() => onBookService(item.category)}
              className="inline-flex items-center gap-1.5 border border-[#F5F5F5]/20 px-4 py-2.5 text-xs font-medium text-[#F5F5F5] rounded-[2px] whitespace-nowrap transition-colors hover:border-[#C9A982] cursor-pointer"
            >
              <span>Booking Layanan</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-[#C9A982]" aria-hidden="true" />
            </button>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="group/folio flex min-w-0 flex-col justify-between">
      <div className="min-w-0">
        {/* Physical layered print stack */}
        <div className="relative pb-2.5 pr-2.5">
          {hasSlides && (
            <>
              <div
                aria-hidden="true"
                className="album-sheet-back pointer-events-none absolute top-2.5 left-2.5 right-0 bottom-0 border border-[#F5F5F5]/10 bg-[#1B1B1B] group-hover/folio:translate-x-1 group-hover/folio:translate-y-1"
              />
              <div
                aria-hidden="true"
                className="album-sheet-back pointer-events-none absolute top-1 left-1 right-1.5 bottom-1.5 border border-[#F5F5F5]/12 bg-[#222222] group-hover/folio:translate-x-0.5 group-hover/folio:translate-y-0.5"
              />
            </>
          )}

          <div className="relative overflow-hidden border border-[#F5F5F5]/14 bg-[#0D0D0D]">
            <div
              role="button"
              tabIndex={0}
              onClick={() => onOpenAlbum(item, safeIdx)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onOpenAlbum(item, safeIdx);
                }
              }}
              aria-label={`Buka album ${item.title}`}
              className="relative aspect-[4/5] w-full overflow-hidden cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9A982]"
            >
              <div
                className="album-track flex h-full w-full"
                style={{ transform: `translate3d(-${safeIdx * 100}%, 0, 0)` }}
              >
                {photos.map((src, idx) => (
                  <div key={`${item.id}-slide-${idx}`} className="h-full w-full shrink-0">
                    <EditorialImage
                      src={src}
                      alt={`${item.title} — Foto ${idx + 1}`}
                      className="h-full transition-transform duration-700 ease-out group-hover/folio:scale-[1.022]"
                      aspectClassName="aspect-[4/5]"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Thin slide progress hairline */}
            <div className="h-[2px] w-full bg-[#F5F5F5]/10">
              <div
                className="album-progress-fill h-full w-full bg-[#C9A982]"
                style={{ transform: `scaleX(${progressRatio})` }}
              />
            </div>

            {/* Consistent footer bar so every card aligns vertically across the shelf */}
            <div className="flex min-h-[41px] items-center justify-between border-t border-[#F5F5F5]/10 bg-[#141414] px-3 py-2">
              {hasSlides ? (
                <>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => stepSlide(-1)}
                      aria-label={`Foto sebelumnya dari ${item.title}`}
                      className="flex h-6 w-6 items-center justify-center border border-[#F5F5F5]/18 bg-[#0D0D0D] text-[#F5F5F5] rounded-[2px] transition-colors hover:border-[#C9A982] cursor-pointer"
                    >
                      <ChevronLeft className="h-3 w-3" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => stepSlide(1)}
                      aria-label={`Foto berikutnya dari ${item.title}`}
                      className="flex h-6 w-6 items-center justify-center border border-[#F5F5F5]/18 bg-[#0D0D0D] text-[#F5F5F5] rounded-[2px] transition-colors hover:border-[#C9A982] cursor-pointer"
                    >
                      <ChevronRight className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>

                  <span className="tabular-nums-mono text-[11px] font-medium text-[#F5F5F5]">
                    {formatSlideCounter(safeIdx, totalPhotos)}
                  </span>

                  <span className="font-mono text-[9px] tracking-[0.12em] uppercase text-[#9A9893]">
                    Album
                  </span>
                </>
              ) : (
                <>
                  <span className="tabular-nums-mono text-[11px] font-medium text-[#9A9893]">
                    01 / 01
                  </span>
                  <span className="font-mono text-[9px] tracking-[0.12em] uppercase text-[#9A9893]">
                    Foto
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Unboxed editorial caption below frame */}
        <div className="mt-4 pr-2.5">
          <div className="flex items-baseline justify-between gap-3 text-[11px] text-[#9A9893]">
            <span className="min-w-0 truncate font-mono text-[10px] tracking-[0.14em] uppercase text-[#C9A982]">
              {item.eyebrow} · {item.category}
            </span>
            <span className="tabular-nums-mono shrink-0 whitespace-nowrap text-[10px]">
              {totalPhotos}/{MAX_ALBUM_PHOTOS_PER_SESSION}
            </span>
          </div>

          <h3 className="mt-1.5 font-editorial text-2xl font-normal leading-snug text-[#F5F5F5]">
            <button
              type="button"
              onClick={() => onOpenAlbum(item, safeIdx)}
              className="text-left transition-colors hover:text-[#C9A982] cursor-pointer"
            >
              {item.title}
            </button>
          </h3>

          {item.caption && (
            <p className="mt-1.5 text-xs leading-relaxed text-[#9A9893] line-clamp-2">
              {item.caption}
            </p>
          )}
        </div>
      </div>

      <div className="mt-4 mr-2.5 flex items-center justify-between gap-3 border-t border-[#F5F5F5]/10 pt-3">
        <button
          type="button"
          onClick={() => onOpenAlbum(item, safeIdx)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F5F5F5] transition-colors hover:text-[#C9A982] cursor-pointer"
        >
          <Images className="h-3.5 w-3.5 text-[#C9A982]" aria-hidden="true" />
          <span>{hasSlides ? `Buka Album (${totalPhotos})` : 'Perbesar'}</span>
        </button>

        <button
          type="button"
          onClick={() => onBookService(item.category)}
          className="text-xs font-medium text-[#9A9893] underline decoration-[#C9A982]/60 underline-offset-4 transition-colors hover:text-[#F5F5F5] cursor-pointer"
        >
          Booking →
        </button>
      </div>
    </article>
  );
}
