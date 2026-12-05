import { useState } from 'react';
import { ArrowRight, ExternalLink, Images } from 'lucide-react';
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
import { normalizePortalUrl } from '../utils/urlNormalizer';
import { EditorialImage } from './EditorialImage';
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
    eyebrow: 'STORY BY NOETIC · ARSIP KARYA',
    title: 'Portofolio noetic.visual',
    description:
      'Kumpulan cerita visual jujur meliputi Graduation, Wedding, Prewedding, Candid Wedding, Couple Session, Self Potret, Event/Grup, Produk & Architecture, serta Editing Services.',
    ctaLabel: 'Buka Portofolio di Canva',
    emptyHint: 'Menampilkan seluruh kategori karya terkurasi noetic.visual.',
  },
  pricelist: {
    eyebrow: 'INVESTASI & PAKET LAYANAN',
    title: 'Pricelist Resmi noetic.visual',
    description:
      'Daftar tarif dan cakupan paket untuk 9 kategori layanan studio. Pilih langsung paket yang sesuai untuk mengisi formulir reservasi.',
    ctaLabel: 'Buka Pricelist Canva',
    emptyHint: 'Menampilkan daftar paket aktif langsung dari studio.',
  },
  sorting: {
    eyebrow: 'RUANG KURASI KLIEN',
    title: 'Portal Sortir Foto & Seleksi Cetak',
    description:
      'Masuk ke ruang sortir daring untuk menandai foto favorit Anda sebelum proses penyuntingan akhir dan penyusunan album.',
    ctaLabel: 'Buka Portal Sortir Foto',
    emptyHint:
      'Tautan galeri sortir umum belum diisi oleh admin, atau Anda dapat meminta tautan galeri pribadi langsung melalui WhatsApp studio.',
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
  const [activeAlbumItem, setActiveAlbumItem] = useState<PortfolioShowcaseItem | null>(null);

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
    <main className="min-h-[75vh] bg-[#F7F5F0]">
      <div className="mx-auto max-w-[1200px] px-5 py-12 md:px-8 md:py-16">
        <div className="flex flex-wrap items-end justify-between gap-6 border-b border-[#141413]/12 pb-6">
          <div className="max-w-2xl">
            <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#8C5E3C]">
              {meta.eyebrow}
            </p>
            <h1 className="mt-2 font-editorial text-4xl font-normal text-[#141413] sm:text-5xl">
              {meta.title}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#5C5A55]">{meta.description}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {normalized.valid && (
              <a
                href={normalized.originalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 border border-[#141413]/25 px-4 py-2.5 text-xs font-medium text-[#141413] rounded-[2px] whitespace-nowrap transition-colors hover:bg-[#EFECE4]"
              >
                <span>{meta.ctaLabel}</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            )}
            <button
              type="button"
              onClick={() => onBookPackage(undefined, kind === 'pricelist' && pricelistCategory !== 'Semua' ? pricelistCategory : undefined)}
              className="inline-flex items-center gap-2 bg-[#141413] px-5 py-2.5 text-xs font-medium text-[#F7F5F0] rounded-[2px] whitespace-nowrap transition-colors hover:bg-[#8C5E3C] cursor-pointer"
            >
              <span>Ajukan Booking</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Mode 1: Smart Embed inside Studio Frame (only when Canva /view?embed or embeddable host is used) */}
        {canRenderIframe ? (
          <div className="mt-8">
            <div className="border border-[#141413]/15 bg-[#FAF9F6]">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#141413]/12 px-4 py-3 text-xs text-[#5C5A55]">
                <span>Tampilan Terintegrasi · {settings.vendor_name}</span>
                <a
                  href={normalized.originalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-[#141413] underline decoration-[#8C5E3C] underline-offset-4"
                >
                  Jika bingkai tidak termuat penuh, buka di tab baru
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
          </div>
        ) : (
          <div className="mt-8 space-y-10">
            {/* PORTFOLIO VIEW */}
            {kind === 'portfolio' && (
              <>
                <section className="grid gap-6 border border-[#141413]/15 bg-[#FAF9F6] p-6 sm:p-8 lg:grid-cols-12 lg:items-center">
                  <div className="lg:col-span-5">
                    <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#8C5E3C]">
                      {PORTFOLIO_EDITORIAL.aboutEyebrow}
                    </p>
                    <h2 className="mt-2 font-editorial text-3xl font-normal leading-tight text-[#141413]">
                      {PORTFOLIO_EDITORIAL.aboutHeadline}
                    </h2>
                  </div>
                  <div className="lg:col-span-7 space-y-3 border-t border-[#141413]/12 pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
                    <p className="text-sm leading-relaxed text-[#141413]">
                      {PORTFOLIO_EDITORIAL.aboutBody}
                    </p>
                    <p className="text-xs text-[#5C5A55]">{PORTFOLIO_EDITORIAL.closingLine}</p>
                  </div>
                </section>

                {/* Category filter bar (sharp 2px tabs, zero pills) */}
                <div>
                  <div
                    role="tablist"
                    aria-label="Filter kategori portofolio"
                    className="flex flex-wrap gap-2 border-b border-[#141413]/12 pb-4"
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
                              ? 'border-[#141413] bg-[#141413] text-[#F7F5F0]'
                              : 'border-[#141413]/20 bg-[#FAF9F6] text-[#5C5A55] hover:border-[#141413]/50 hover:text-[#141413]'
                          }`}
                        >
                          {cat}
                        </button>
                      );
                    })}
                  </div>

                  {visibleShowcase.length === 0 ? (
                    <div className="mt-6 border border-[#141413]/12 bg-[#FAF9F6] p-10 text-center text-sm text-[#5C5A55]">
                      Belum ada foto yang ditampilkan pada kategori ini.
                    </div>
                  ) : (
                    <div className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                      {visibleShowcase.map((item) => {
                        const totalPhotos = 1 + (item.album_images?.length ?? 0);
                        return (
                          <article
                            key={item.id}
                            className="flex flex-col justify-between border border-[#141413]/15 bg-[#FAF9F6]"
                          >
                            <div>
                              <button
                                type="button"
                                onClick={() => setActiveAlbumItem(item)}
                                aria-label={`Buka album ${item.title}`}
                                className="group relative block h-72 w-full overflow-hidden bg-[#EFECE4] text-left cursor-pointer"
                              >
                                <EditorialImage
                                  src={item.image_src}
                                  alt={item.image_alt || item.title}
                                  className="h-full transition-transform duration-300 group-hover:scale-[1.02]"
                                />
                                {totalPhotos > 1 && (
                                  <span className="tabular-nums-mono absolute right-3 bottom-3 inline-flex items-center gap-1.5 bg-[#141413]/85 px-2.5 py-1 text-[11px] font-medium text-[#F7F5F0] rounded-[2px]">
                                    <Images className="h-3 w-3 text-[#E3C1A3]" aria-hidden="true" />
                                    <span>{totalPhotos} Foto Album</span>
                                  </span>
                                )}
                              </button>
                              <div className="p-5">
                                <p className="text-[11px] font-medium tracking-[0.12em] uppercase text-[#8C5E3C]">
                                  {item.eyebrow}
                                </p>
                                <h3 className="mt-1.5 font-editorial text-2xl font-normal text-[#141413]">
                                  {item.title}
                                </h3>
                                <p className="mt-2 text-xs leading-relaxed text-[#5C5A55]">
                                  {item.caption}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center justify-between gap-2 border-t border-[#141413]/10 px-5 py-3.5">
                              <button
                                type="button"
                                onClick={() => setActiveAlbumItem(item)}
                                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5C5A55] hover:text-[#141413] cursor-pointer"
                              >
                                <Images className="h-3.5 w-3.5 text-[#8C5E3C]" aria-hidden="true" />
                                <span>
                                  {totalPhotos > 1 ? `Lihat Album (${totalPhotos})` : 'Perbesar Foto'}
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onBookPackage(undefined, item.category)}
                                className="text-xs font-medium text-[#141413] underline decoration-[#8C5E3C] underline-offset-4 hover:text-[#8C5E3C] cursor-pointer"
                              >
                                Booking Layanan →
                              </button>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            )}

            {/* PRICELIST VIEW */}
            {kind === 'pricelist' && (
              <>
                <div
                  role="tablist"
                  aria-label="Kategori layanan pricelist"
                  className="flex flex-wrap gap-2 border-b border-[#141413]/12 pb-4"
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
                            ? 'border-[#141413] bg-[#141413] text-[#F7F5F0]'
                            : 'border-[#141413]/20 bg-[#FAF9F6] text-[#5C5A55] hover:border-[#141413]/50 hover:text-[#141413]'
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
                        ? 'border-[#8C5E3C] bg-[#8C5E3C] text-[#F7F5F0]'
                        : 'border-[#141413]/20 bg-[#FAF9F6] text-[#5C5A55] hover:border-[#141413]/50 hover:text-[#141413]'
                    }`}
                  >
                    Semua Kategori ({packages.length})
                  </button>
                </div>

                <div className="border border-[#141413]/15 bg-[#FAF9F6] p-6 sm:p-8">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#141413]/12 pb-4">
                    <h2 className="font-editorial text-2xl font-normal text-[#141413]">
                      {pricelistCategory === 'Semua'
                        ? 'Seluruh Daftar Paket Studio'
                        : `Paket Layanan · ${pricelistCategory}`}
                    </h2>
                    <span className="tabular-nums-mono text-xs text-[#5C5A55]">
                      {visiblePackages.length} paket tersedia
                    </span>
                  </div>

                  <div className="divide-y divide-[#141413]/12">
                    {visiblePackages.map((pkg) => (
                      <div
                        key={pkg.id}
                        className="grid gap-4 py-5 md:grid-cols-12 md:items-center"
                      >
                        <div className="md:col-span-5">
                          <div className="flex items-center gap-2 text-xs text-[#5C5A55]">
                            <span>{pkg.category}</span>
                            <span aria-hidden="true">·</span>
                            <span>{pkg.duration_label}</span>
                          </div>
                          <h3 className="mt-1 font-editorial text-2xl text-[#141413]">{pkg.name}</h3>
                        </div>
                        <div className="md:col-span-4 text-xs leading-relaxed text-[#5C5A55]">
                          {pkg.deliverables}
                        </div>
                        <div className="flex items-center justify-between gap-4 md:col-span-3 md:justify-end">
                          <span className="tabular-nums-mono text-base font-medium text-[#141413]">
                            {formatIdrCurrency(pkg.price_idr)}
                          </span>
                          <button
                            type="button"
                            onClick={() => onBookPackage(pkg.id, pkg.category)}
                            className="border border-[#141413]/25 px-4 py-2 text-xs font-medium text-[#141413] rounded-[2px] whitespace-nowrap transition-colors hover:bg-[#141413] hover:text-[#F7F5F0] cursor-pointer"
                          >
                            Pilih Paket
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Official studio notes from pricelistnoeticvisual */}
                <div className="grid gap-4 border border-[#141413]/12 bg-[#EFECE4]/70 p-6 md:grid-cols-3">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-[#141413]">
                      Akomodasi &amp; Transportasi
                    </p>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#5C5A55]">
                      Tarif paket belum termasuk biaya akomodasi dan transportasi untuk sesi di luar
                      area Batusangkar (syarat &amp; ketentuan berlaku).
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-[#141413]">
                      Pengiriman File Google Drive
                    </p>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#5C5A55]">
                      Seluruh soft file dokumentasi diserahkan melalui tautan Google Drive dan aktif
                      diakses selama 1 bulan penuh.
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-[#141413]">
                      Referensi Visual Klien
                    </p>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#5C5A55]">
                      Studio terbuka terhadap referensi konsep atau moodboard visual dari klien agar
                      hasil tetap personal dan sesuai keinginan.
                    </p>
                  </div>
                </div>
              </>
            )}

            {/* SORTING VIEW */}
            {kind === 'sorting' && (
              <>
                {normalized.valid ? (
                  <div className="grid gap-6 border border-[#141413]/15 bg-[#FAF9F6] md:grid-cols-12">
                    <div className="md:col-span-6 bg-[#EFECE4]">
                      <EditorialImage
                        src={PORTAL_STUDIO_COVER_IMAGE}
                        alt={meta.title}
                        className="h-64 md:h-full md:min-h-[320px]"
                        aspectClassName="aspect-[16/9]"
                      />
                    </div>
                    <div className="flex flex-col justify-between p-6 sm:p-8 md:col-span-6">
                      <div>
                        <p className="text-xs font-medium uppercase tracking-wider text-[#8C5E3C]">
                          Portal Sortir Terverifikasi
                        </p>
                        <h2 className="mt-2 font-editorial text-3xl font-normal text-[#141413]">
                          {meta.ctaLabel}
                        </h2>
                        <p className="mt-3 text-sm leading-relaxed text-[#5C5A55]">
                          {meta.description}
                        </p>
                      </div>
                      <div className="mt-6 flex flex-wrap items-center gap-3">
                        <a
                          href={normalized.originalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 bg-[#141413] px-5 py-3 text-sm font-medium text-[#F7F5F0] rounded-[2px] transition-colors hover:bg-[#8C5E3C]"
                        >
                          <span>{meta.ctaLabel}</span>
                          <ExternalLink className="h-4 w-4" aria-hidden="true" />
                        </a>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="grid gap-6 border border-[#141413]/15 bg-[#FAF9F6] md:grid-cols-12">
                    <div className="md:col-span-5 bg-[#EFECE4]">
                      <EditorialImage
                        src={PORTAL_STUDIO_COVER_IMAGE}
                        alt="Meja kurasi foto cetak arsip studio"
                        className="h-64 md:h-full"
                        aspectClassName="aspect-[16/9]"
                      />
                    </div>
                    <div className="p-6 sm:p-8 md:col-span-7">
                      <h2 className="font-editorial text-2xl font-normal text-[#141413]">
                        Butuh tautan galeri sortir pribadi Anda?
                      </h2>
                      <p className="mt-3 text-sm leading-relaxed text-[#5C5A55]">
                        Setiap klien yang telah menyelesaikan sesi pemotretan menerima tautan
                        Google Drive dan galeri sortir privat. Hubungi studio via WhatsApp atau
                        email dengan menyertakan kode booking Anda.
                      </p>
                      <div className="mt-6 flex flex-wrap items-center gap-3">
                        <a
                          href={`https://wa.me/${settings.admin_whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(
                            `Halo tim ${settings.vendor_name}, saya ingin meminta tautan galeri sortir foto / Google Drive untuk sesi saya.`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 bg-[#141413] px-5 py-3 text-xs font-medium text-[#F7F5F0] rounded-[2px] hover:bg-[#8C5E3C]"
                        >
                          <span>Minta Tautan via WhatsApp</span>
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                        <a
                          href={`mailto:${settings.admin_email}`}
                          className="border border-[#141413]/25 px-5 py-3 text-xs font-medium text-[#141413] rounded-[2px] hover:bg-[#EFECE4]"
                        >
                          {settings.admin_email}
                        </a>
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {activeAlbumItem && (
        <PortfolioAlbumModal
          item={activeAlbumItem}
          onClose={() => setActiveAlbumItem(null)}
          onBookService={(cat) => onBookPackage(undefined, cat)}
        />
      )}
    </main>
  );
}
