import { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, ExternalLink } from 'lucide-react';
import {
  PORTAL_STUDIO_COVER_IMAGE,
  PORTFOLIO_EDITORIAL,
} from '../data/defaultSeed';
import {
  SERVICE_CATEGORIES,
  type PhotographyPackage,
  type PortfolioShowcaseItem,
  type PortalMode,
  type ServiceCategory,
  type SiteSettings,
} from '../types/studio';
import { formatIdrCurrency } from '../utils/dates';
import {
  MAX_ALBUM_PHOTOS_PER_SESSION,
  RECOMMENDED_MIN_ALBUM_PHOTOS,
  getAlbumPhotos,
} from '../utils/portfolioAlbum';
import { normalizePortalUrl } from '../utils/urlNormalizer';
import { EditorialImage } from './EditorialImage';
import { EDITORIAL_EASE } from './MotionPrimitives';
import { PortfolioAlbumCard } from './PortfolioAlbumCard';
import { PortfolioAlbumModal } from './PortfolioAlbumModal';

interface PortalViewProps {
  kind: 'portfolio' | 'pricelist' | 'sorting';
  settings: SiteSettings;
  packages: PhotographyPackage[];
  portfolioPhotos?: PortfolioShowcaseItem[];
  onBookPackage: (pkgId?: string, serviceCategory?: string) => void;
}

const PORTAL_META = {
  portfolio: {
    eyebrow: 'storynv · nv.grads',
    title: 'Portofolio',
    subtitle: 'Arsip album foto terkurasi per layanan.',
    ctaLabel: 'Buka Canva',
  },
  pricelist: {
    eyebrow: 'Pricelist Resmi',
    title: 'Paket & Tarif',
    subtitle: 'Transparan per kategori layanan studio.',
    ctaLabel: 'Buka Pricelist Canva',
  },
  sorting: {
    eyebrow: 'Ruang Klien',
    title: 'Sortir Foto',
    subtitle: 'Pilih bingkai favorit sebelum tahap editing.',
    ctaLabel: 'Buka Portal Sortir',
  },
};

export function PortalView({
  kind,
  settings,
  packages,
  portfolioPhotos = [],
  onBookPackage,
}: PortalViewProps) {
  const meta = PORTAL_META[kind];
  const [portfolioFilter, setPortfolioFilter] = useState<'Semua' | ServiceCategory>('Semua');
  const [pricelistCategory, setPricelistCategory] = useState<'Semua' | string>('Graduation');
  const [activeAlbum, setActiveAlbum] = useState<{
    item: PortfolioShowcaseItem;
    initialIndex: number;
  } | null>(null);

  let rawUrl = '';
  let configuredMode: PortalMode = 'card';
  if (kind === 'portfolio') {
    rawUrl = settings.portfolio_url;
    configuredMode = settings.portfolio_mode;
  } else if (kind === 'pricelist') {
    rawUrl = settings.pricelist_url;
    configuredMode = settings.pricelist_mode;
  } else {
    rawUrl = settings.photo_sorting_url;
    configuredMode = settings.photo_sorting_mode;
  }

  const normalized = normalizePortalUrl(rawUrl);
  const canRenderIframe =
    configuredMode === 'embed' && normalized.valid && normalized.canEmbed && Boolean(normalized.embedUrl);

  const availablePricelistCategories = Array.from(
    new Set([
      ...SERVICE_CATEGORIES,
      ...packages.map((p) => p.category).filter((c) => Boolean(c.trim())),
    ])
  ).filter((cat) => packages.some((p) => p.category === cat));

  const visiblePackages =
    pricelistCategory === 'Semua'
      ? packages
      : packages.filter((pkg) => pkg.category === pricelistCategory);

  const visibleShowcase =
    portfolioFilter === 'Semua'
      ? portfolioPhotos
      : portfolioPhotos.filter((item) => item.category === portfolioFilter);

  return (
    <main className="min-h-[75vh] bg-[#0D0D0D] text-[#F5F5F5]">
      <div className="mx-auto max-w-[1240px] px-5 py-12 md:px-8 md:py-16">
        <div className="flex flex-wrap items-end justify-between gap-6 border-b border-[#F5F5F5]/10 pb-6">
          <div className="max-w-xl">
            <p className="font-mono text-[10px] font-medium tracking-[0.2em] uppercase text-[#C9A982]">
              {meta.eyebrow}
            </p>
            <h1 className="mt-2 font-editorial text-4xl font-normal text-[#F5F5F5] sm:text-5xl">
              {meta.title}
            </h1>
            <p className="mt-2 text-xs text-[#9A9893]">{meta.subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {normalized.valid && (
              <a
                href={normalized.originalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 border border-[#F5F5F5]/18 px-4 py-2.5 text-xs font-medium text-[#F5F5F5] rounded-[2px] whitespace-nowrap transition-colors hover:border-[#C9A982]"
              >
                <span>{meta.ctaLabel}</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            )}
            <button
              type="button"
              onClick={() =>
                onBookPackage(
                  undefined,
                  kind === 'pricelist' && pricelistCategory !== 'Semua'
                    ? pricelistCategory
                    : undefined
                )
              }
              className="inline-flex items-center gap-2 bg-[#F5F5F5] px-5 py-2.5 text-xs font-medium text-[#0D0D0D] rounded-[2px] whitespace-nowrap transition-colors hover:bg-[#C9A982] cursor-pointer"
            >
              <span>Booking</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {canRenderIframe ? (
          <div className="mt-8 border border-[#F5F5F5]/12 bg-[#141414] rounded-[2px] overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F5F5F5]/10 px-4 py-3 text-xs text-[#9A9893]">
              <span>{settings.vendor_name}</span>
              <a
                href={normalized.originalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[#F5F5F5] underline decoration-[#C9A982] underline-offset-4"
              >
                Buka tab baru
              </a>
            </div>
            <iframe
              src={normalized.embedUrl}
              title={meta.title}
              className="h-[72vh] min-h-[540px] w-full bg-white"
              loading="lazy"
              allowFullScreen
            />
          </div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: EDITORIAL_EASE }}
            className="mt-8 space-y-10"
          >
            {/* PORTFOLIO VIEW */}
            {kind === 'portfolio' &&
              (() => {
                const totalCuratedFrames = visibleShowcase.reduce(
                  (sum, item) => sum + getAlbumPhotos(item).length,
                  0
                );
                const featuredAlbum = visibleShowcase[0] ?? null;
                const remainingAlbums = featuredAlbum ? visibleShowcase.slice(1) : [];

                return (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-4 border border-[#F5F5F5]/10 bg-[#141414] px-5 py-4 rounded-[2px]">
                      <div className="min-w-0">
                        <p className="font-editorial text-xl text-[#F5F5F5]">
                          {PORTFOLIO_EDITORIAL.aboutHeadline}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 font-mono text-[11px] text-[#9A9893]">
                        <span>
                          <strong className="text-[#F5F5F5]">{visibleShowcase.length}</strong> Album
                        </span>
                        <span>
                          <strong className="text-[#F5F5F5]">{totalCuratedFrames}</strong> Foto
                        </span>
                        <span>
                          Batas{' '}
                          <strong className="text-[#C9A982]">
                            {RECOMMENDED_MIN_ALBUM_PHOTOS}–{MAX_ALBUM_PHOTOS_PER_SESSION}
                          </strong>{' '}
                          foto/sesi
                        </span>
                      </div>
                    </div>

                    <div>
                      <div
                        role="tablist"
                        aria-label="Filter kategori portofolio"
                        className="flex flex-wrap gap-2 border-b border-[#F5F5F5]/10 pb-4"
                      >
                        {(['Semua', ...SERVICE_CATEGORIES] as const).map((cat) => {
                          const active = portfolioFilter === cat;
                          return (
                            <button
                              key={cat}
                              role="tab"
                              type="button"
                              aria-selected={active}
                              onClick={() => setPortfolioFilter(cat)}
                              className={`border px-3.5 py-2 text-xs font-medium rounded-[2px] whitespace-nowrap transition-colors cursor-pointer ${
                                active
                                  ? 'border-[#F5F5F5] bg-[#F5F5F5] text-[#0D0D0D]'
                                  : 'border-[#F5F5F5]/14 bg-[#141414] text-[#9A9893] hover:border-[#F5F5F5]/35 hover:text-[#F5F5F5]'
                              }`}
                            >
                              {cat}
                            </button>
                          );
                        })}
                      </div>

                      {visibleShowcase.length === 0 ? (
                        <div className="mt-8 border border-[#F5F5F5]/10 bg-[#141414] p-12 text-center text-xs text-[#9A9893] rounded-[2px]">
                          Belum ada album pada kategori ini.
                        </div>
                      ) : (
                        <div className="mt-8 space-y-12">
                          {featuredAlbum && (
                            <PortfolioAlbumCard
                              item={featuredAlbum}
                              featured
                              onOpenAlbum={(item, idx = 0) =>
                                setActiveAlbum({ item, initialIndex: idx })
                              }
                              onBookService={(cat) => onBookPackage(undefined, cat)}
                            />
                          )}

                          {remainingAlbums.length > 0 && (
                            <div className="space-y-6">
                              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#F5F5F5]/10 pb-3">
                                <h3 className="font-editorial text-2xl font-normal text-[#F5F5F5]">
                                  Koleksi Album
                                </h3>
                                <p className="text-[11px] text-[#9A9893]">
                                  Klik sampul untuk tampilan penuh.
                                </p>
                              </div>

                              <div className="grid grid-cols-1 gap-x-8 gap-y-12 md:grid-cols-2 lg:grid-cols-3">
                                {remainingAlbums.map((item) => (
                                  <PortfolioAlbumCard
                                    key={item.id}
                                    item={item}
                                    onOpenAlbum={(targetItem, idx = 0) =>
                                      setActiveAlbum({ item: targetItem, initialIndex: idx })
                                    }
                                    onBookService={(cat) => onBookPackage(undefined, cat)}
                                  />
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </>
                );
              })()}

            {/* PRICELIST VIEW */}
            {kind === 'pricelist' && (
              <>
                <div
                  role="tablist"
                  aria-label="Kategori layanan pricelist"
                  className="flex flex-wrap gap-2 border-b border-[#F5F5F5]/10 pb-4"
                >
                  {availablePricelistCategories.map((cat) => {
                    const active = pricelistCategory === cat;
                    return (
                      <button
                        key={cat}
                        role="tab"
                        type="button"
                        aria-selected={active}
                        onClick={() => setPricelistCategory(cat)}
                        className={`border px-3.5 py-2 text-xs font-medium rounded-[2px] whitespace-nowrap transition-colors cursor-pointer ${
                          active
                            ? 'border-[#F5F5F5] bg-[#F5F5F5] text-[#0D0D0D]'
                            : 'border-[#F5F5F5]/14 bg-[#141414] text-[#9A9893] hover:border-[#F5F5F5]/35 hover:text-[#F5F5F5]'
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                  <button
                    role="tab"
                    type="button"
                    aria-selected={pricelistCategory === 'Semua'}
                    onClick={() => setPricelistCategory('Semua')}
                    className={`border px-3.5 py-2 text-xs font-medium rounded-[2px] whitespace-nowrap transition-colors cursor-pointer ${
                      pricelistCategory === 'Semua'
                        ? 'border-[#C9A982] bg-[#C9A982] text-[#0D0D0D]'
                        : 'border-[#F5F5F5]/14 bg-[#141414] text-[#9A9893] hover:border-[#F5F5F5]/35 hover:text-[#F5F5F5]'
                    }`}
                  >
                    Semua ({packages.length})
                  </button>
                </div>

                <div className="border border-[#F5F5F5]/12 bg-[#141414] p-6 sm:p-8 rounded-[2px]">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#F5F5F5]/10 pb-4">
                    <h2 className="font-editorial text-2xl font-normal text-[#F5F5F5]">
                      {pricelistCategory === 'Semua' ? 'Semua Paket' : pricelistCategory}
                    </h2>
                    <span className="font-mono text-xs text-[#9A9893]">
                      {visiblePackages.length} paket
                    </span>
                  </div>

                  <div className="divide-y divide-[#F5F5F5]/10">
                    {visiblePackages.map((pkg) => (
                      <div
                        key={pkg.id}
                        className="grid grid-cols-1 gap-4 py-5 md:grid-cols-12 md:items-center"
                      >
                        <div className="md:col-span-5 min-w-0">
                          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[#9A9893]">
                            <span>{pkg.category}</span>
                            <span>·</span>
                            <span>{pkg.duration_label}</span>
                          </div>
                          <h3 className="mt-1 font-editorial text-2xl text-[#F5F5F5]">
                            {pkg.name}
                          </h3>
                        </div>
                        <div className="md:col-span-4 text-xs leading-relaxed text-[#9A9893]">
                          {pkg.deliverables}
                        </div>
                        <div className="flex items-center justify-between gap-4 md:col-span-3 md:justify-end">
                          <span className="font-mono text-sm font-medium tabular-nums text-[#C9A982]">
                            {formatIdrCurrency(pkg.price_idr)}
                          </span>
                          <button
                            type="button"
                            onClick={() => onBookPackage(pkg.id, pkg.category)}
                            className="border border-[#F5F5F5]/20 px-4 py-2 text-xs font-medium text-[#F5F5F5] rounded-[2px] whitespace-nowrap transition-colors hover:border-[#F5F5F5] hover:bg-[#F5F5F5] hover:text-[#0D0D0D] cursor-pointer"
                          >
                            Pilih
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* SORTING VIEW */}
            {kind === 'sorting' && (
              <div className="grid grid-cols-1 gap-6 border border-[#F5F5F5]/12 bg-[#141414] md:grid-cols-12 rounded-[2px] overflow-hidden">
                <div className="md:col-span-6 bg-[#0D0D0D]">
                  <EditorialImage
                    src={PORTAL_STUDIO_COVER_IMAGE}
                    alt={meta.title}
                    className="h-64 md:h-full md:min-h-[320px]"
                    aspectClassName="aspect-[16/9]"
                  />
                </div>
                <div className="flex flex-col justify-between p-6 sm:p-8 md:col-span-6">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#C9A982]">
                      {normalized.valid ? 'Portal Aktif' : 'Tautan Privat'}
                    </p>
                    <h2 className="mt-2 font-editorial text-3xl font-normal text-[#F5F5F5]">
                      {normalized.valid ? meta.ctaLabel : 'Minta Tautan Galeri Anda'}
                    </h2>
                    <p className="mt-3 text-xs leading-relaxed text-[#9A9893]">
                      {normalized.valid
                        ? 'Pilih foto favorit langsung melalui ruang sortir daring.'
                        : 'Sertakan kode booking saat menghubungi studio via WhatsApp.'}
                    </p>
                  </div>
                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    {normalized.valid ? (
                      <a
                        href={normalized.originalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 bg-[#F5F5F5] px-5 py-3 text-xs font-medium text-[#0D0D0D] rounded-[2px] transition-colors hover:bg-[#C9A982]"
                      >
                        <span>{meta.ctaLabel}</span>
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    ) : (
                      <a
                        href={`https://wa.me/${settings.admin_whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(
                          `Halo tim ${settings.vendor_name}, saya ingin meminta tautan galeri sortir foto untuk sesi saya.`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 bg-[#F5F5F5] px-5 py-3 text-xs font-medium text-[#0D0D0D] rounded-[2px] hover:bg-[#C9A982]"
                      >
                        <span>Hubungi WhatsApp</span>
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </div>

      {activeAlbum && (
        <PortfolioAlbumModal
          item={activeAlbum.item}
          initialIndex={activeAlbum.initialIndex}
          onClose={() => setActiveAlbum(null)}
          onBookService={(cat) => onBookPackage(undefined, cat)}
        />
      )}
    </main>
  );
}
