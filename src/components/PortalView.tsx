import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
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
import { EDITORIAL_EASE, MaskedTextReveal, Reveal } from './MotionPrimitives';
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
    ctaLabel: 'Pricelist',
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
    kind === 'sorting' &&
    configuredMode === 'embed' &&
    normalized.valid &&
    normalized.canEmbed &&
    Boolean(normalized.embedUrl);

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
    <main className="min-h-[75vh] bg-[#FFFFFF] text-[#141312]">
      <div className="mx-auto max-w-[1240px] px-5 py-12 md:px-8 md:py-16">
        <div className="flex flex-wrap items-end justify-between gap-6 border-b border-[#141312]/10 pb-6">
          <div className="max-w-xl">
            <Reveal delay={0.03} y={8}>
              <p className="font-mono text-[10px] font-medium tracking-[0.2em] uppercase text-[#8C683D]">
                {meta.eyebrow}
              </p>
            </Reveal>
            <MaskedTextReveal delay={0.08} className="mt-2">
              <h1 className="font-editorial text-4xl font-normal text-[#141312] sm:text-5xl">
                {meta.title}
              </h1>
            </MaskedTextReveal>
            <Reveal delay={0.14} y={8}>
              <p className="mt-2 text-xs text-[#5F5B54]">{meta.subtitle}</p>
            </Reveal>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {kind === 'sorting' && normalized.valid && (
              <motion.a
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.97 }}
                href={normalized.originalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 border border-[#141312]/18 bg-[#FFFFFF] px-4 py-2.5 text-xs font-medium text-[#141312] rounded-[2px] whitespace-nowrap transition-colors hover:border-[#141312]"
              >
                <span>{meta.ctaLabel}</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </motion.a>
            )}
            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.97 }}
              onClick={() =>
                onBookPackage(
                  undefined,
                  kind === 'pricelist' && pricelistCategory !== 'Semua'
                    ? pricelistCategory
                    : undefined
                )
              }
              className="inline-flex items-center gap-2 bg-[#141312] px-5 py-2.5 text-xs font-medium text-[#FFFFFF] rounded-[2px] whitespace-nowrap transition-colors hover:bg-[#8C683D] cursor-pointer"
            >
              <span>Booking</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </motion.button>
          </div>
        </div>

        {canRenderIframe ? (
          <div className="mt-8 border border-[#141312]/12 bg-[#F8F7F4] rounded-[4px] overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#141312]/10 px-4 py-3 text-xs text-[#5F5B54]">
              <span>{settings.vendor_name}</span>
              <a
                href={normalized.originalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[#141312] underline decoration-[#8C683D] underline-offset-4"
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
                    <div className="flex flex-wrap items-center justify-between gap-4 border border-[#141312]/10 bg-[#F8F7F4] px-5 py-4 rounded-[4px]">
                      <div className="min-w-0">
                        <p className="font-editorial text-xl text-[#141312]">
                          {PORTFOLIO_EDITORIAL.aboutHeadline}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 font-mono text-[11px] text-[#5F5B54]">
                        <span>
                          <strong className="text-[#141312]">{visibleShowcase.length}</strong> Album
                        </span>
                        <span>
                          <strong className="text-[#141312]">{totalCuratedFrames}</strong> Foto
                        </span>
                        <span>
                          Batas{' '}
                          <strong className="text-[#8C683D]">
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
                        className="flex flex-wrap gap-x-5 gap-y-2 border-b border-[#141312]/10"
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
                              className={`relative pb-3 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                                active ? 'text-[#141312]' : 'text-[#5F5B54] hover:text-[#141312]'
                              }`}
                            >
                              {cat}
                              {active && (
                                <motion.span
                                  layoutId="portfolio-tab-underline"
                                  transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
                                  className="absolute right-0 -bottom-[1px] left-0 h-[1.5px] bg-[#141312]"
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>

                      <AnimatePresence mode="wait">
                        <motion.div
                          key={portfolioFilter}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          transition={{ duration: 0.26, ease: EDITORIAL_EASE }}
                        >
                          {visibleShowcase.length === 0 ? (
                            <div className="mt-8 border border-[#141312]/10 bg-[#F8F7F4] p-12 text-center text-xs text-[#5F5B54] rounded-[4px]">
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
                                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#141312]/10 pb-3">
                                    <h3 className="font-editorial text-2xl font-normal text-[#141312]">
                                      Koleksi Album
                                    </h3>
                                    <p className="text-[11px] text-[#5F5B54]">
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
                        </motion.div>
                      </AnimatePresence>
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
                  className="flex flex-wrap gap-x-5 gap-y-2 border-b border-[#141312]/10"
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
                        className={`relative pb-3 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                          active ? 'text-[#141312]' : 'text-[#5F5B54] hover:text-[#141312]'
                        }`}
                      >
                        {cat}
                        {active && (
                          <motion.span
                            layoutId="portal-pricelist-underline"
                            transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
                            className="absolute right-0 -bottom-[1px] left-0 h-[1.5px] bg-[#141312]"
                          />
                        )}
                      </button>
                    );
                  })}
                  <button
                    role="tab"
                    type="button"
                    aria-selected={pricelistCategory === 'Semua'}
                    onClick={() => setPricelistCategory('Semua')}
                    className={`relative pb-3 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      pricelistCategory === 'Semua'
                        ? 'text-[#8C683D]'
                        : 'text-[#5F5B54] hover:text-[#141312]'
                    }`}
                  >
                    Semua ({packages.length})
                    {pricelistCategory === 'Semua' && (
                      <motion.span
                        layoutId="portal-pricelist-underline"
                        transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
                        className="absolute right-0 -bottom-[1px] left-0 h-[1.5px] bg-[#8C683D]"
                      />
                    )}
                  </button>
                </div>

                <AnimatePresence mode="wait">
                  <motion.div
                    key={pricelistCategory}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.24, ease: EDITORIAL_EASE }}
                    className="border border-[#141312]/10 bg-[#FFFFFF] p-6 sm:p-8 rounded-[4px]"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#141312]/10 pb-4">
                      <h2 className="font-editorial text-2xl font-normal text-[#141312]">
                        {pricelistCategory === 'Semua' ? 'Semua Paket' : pricelistCategory}
                      </h2>
                      <span className="font-mono text-xs text-[#5F5B54]">
                        {visiblePackages.length} paket
                      </span>
                    </div>

                    <div className="divide-y divide-[#141312]/10">
                      {visiblePackages.map((pkg) => (
                        <div
                          key={pkg.id}
                          className="grid grid-cols-1 gap-4 py-5 md:grid-cols-12 md:items-center transition-colors hover:bg-[#F8F7F4]/60 -mx-3 px-3 rounded-[2px]"
                        >
                          <div className="md:col-span-5 min-w-0">
                            <div className="flex items-center gap-2 text-[11px] text-[#5F5B54]">
                              <span>{pkg.category}</span>
                              <span>·</span>
                              <span className="font-mono text-[10px]">{pkg.duration_label}</span>
                            </div>
                            <h3 className="mt-1 font-editorial text-2xl text-[#141312]">
                              {pkg.name}
                            </h3>
                          </div>
                          <div className="md:col-span-4 text-xs leading-relaxed text-[#5F5B54]">
                            {pkg.deliverables}
                          </div>
                          <div className="flex items-center justify-between gap-4 md:col-span-3 md:justify-end">
                            <span className="font-mono text-sm font-medium tabular-nums text-[#141312]">
                              {formatIdrCurrency(pkg.price_idr)}
                            </span>
                            <motion.button
                              type="button"
                              whileHover={{ y: -1 }}
                              whileTap={{ scale: 0.96 }}
                              onClick={() => onBookPackage(pkg.id, pkg.category)}
                              className="border border-[#141312]/20 bg-[#FFFFFF] px-4 py-2 text-xs font-medium text-[#141312] rounded-[2px] whitespace-nowrap transition-colors hover:border-[#141312] hover:bg-[#141312] hover:text-[#FFFFFF] cursor-pointer"
                            >
                              Pilih
                            </motion.button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                </AnimatePresence>
              </>
            )}

            {/* SORTING VIEW */}
            {kind === 'sorting' && (
              <div className="grid grid-cols-1 gap-0 border border-[#141312]/10 bg-[#F8F7F4] md:grid-cols-12 rounded-[4px] overflow-hidden">
                <div className="md:col-span-6 bg-[#ECE9E2]">
                  <EditorialImage
                    src={PORTAL_STUDIO_COVER_IMAGE}
                    alt={meta.title}
                    className="h-64 md:h-full md:min-h-[340px]"
                    aspectClassName="aspect-[16/9]"
                  />
                </div>
                <div className="flex flex-col justify-between p-6 sm:p-10 md:col-span-6">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#8C683D]">
                      {normalized.valid ? 'Portal Aktif' : 'Tautan Privat'}
                    </p>
                    <h2 className="mt-2 font-editorial text-3xl font-normal text-[#141312]">
                      {normalized.valid ? meta.ctaLabel : 'Minta Tautan Galeri Anda'}
                    </h2>
                    <p className="mt-3 text-xs leading-relaxed text-[#5F5B54]">
                      {normalized.valid
                        ? 'Pilih foto favorit langsung melalui ruang sortir daring.'
                        : 'Sertakan kode booking saat menghubungi studio via WhatsApp.'}
                    </p>
                  </div>
                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    {normalized.valid ? (
                      <motion.a
                        whileHover={{ y: -1 }}
                        whileTap={{ scale: 0.97 }}
                        href={normalized.originalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 bg-[#141312] px-5 py-3 text-xs font-medium text-[#FFFFFF] rounded-[2px] transition-colors hover:bg-[#8C683D]"
                      >
                        <span>{meta.ctaLabel}</span>
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </motion.a>
                    ) : (
                      <motion.a
                        whileHover={{ y: -1 }}
                        whileTap={{ scale: 0.97 }}
                        href={`https://wa.me/${settings.admin_whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(
                          `Halo tim ${settings.vendor_name}, saya ingin meminta tautan galeri sortir foto untuk sesi saya.`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 bg-[#141312] px-5 py-3 text-xs font-medium text-[#FFFFFF] rounded-[2px] hover:bg-[#8C683D] transition-colors"
                      >
                        <span>Hubungi WhatsApp</span>
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </motion.a>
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
