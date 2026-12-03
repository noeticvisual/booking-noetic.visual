import { ArrowRight, ExternalLink, Info } from 'lucide-react';
import { PORTAL_STUDIO_COVER_IMAGE } from '../data/defaultSeed';
import type { PhotographyPackage, PortalMode, SiteSettings } from '../types/studio';
import { formatIdrCurrency } from '../utils/dates';
import { normalizePortalUrl } from '../utils/urlNormalizer';
import { EditorialImage } from './EditorialImage';

interface PortalViewProps {
  kind: 'portfolio' | 'pricelist' | 'sorting';
  settings: SiteSettings;
  packages: PhotographyPackage[];
  onBookPackage: (pkgId?: string) => void;
}

const PORTAL_META = {
  portfolio: {
    eyebrow: 'Arsip Karya Studio',
    title: 'Portofolio & Monograf Terpilih',
    description:
      'Kumpulan cerita visual pernikahan intim, sesi editorial, dan dokumentasi komersial yang dikurasi dengan pendekatan cahaya alami.',
    ctaLabel: 'Buka Portofolio Penuh',
    emptyHint: 'Tautan portofolio eksternal belum ditautkan oleh admin. Berikut cuplikan arsip studio.',
  },
  pricelist: {
    eyebrow: 'Investasi & Paket Liputan',
    title: 'Pricelist Resmi noetic.visual',
    description:
      'Rincian paket pemotretan, durasi liputan, dan hasil akhir yang siap dipilih langsung pada formulir reservasi.',
    ctaLabel: 'Buka Dokumen Pricelist',
    emptyHint: 'Menampilkan daftar paket aktif langsung dari basis data studio.',
  },
  sorting: {
    eyebrow: 'Ruang Kurasi Klien',
    title: 'Portal Sortir Foto & Seleksi Cetak',
    description:
      'Masuk ke ruang sortir daring untuk menandai foto favorit Anda sebelum proses penyuntingan akhir dan penyusunan album.',
    ctaLabel: 'Buka Portal Sortir Foto',
    emptyHint:
      'Tautan galeri sortir umum belum diisi oleh admin, atau Anda dapat meminta tautan galeri pribadi langsung melalui WhatsApp studio.',
  },
};

export function PortalView({ kind, settings, packages, onBookPackage }: PortalViewProps) {
  const meta = PORTAL_META[kind];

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
                <span>Buka Layar Penuh</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            )}
            <button
              type="button"
              onClick={() => onBookPackage()}
              className="inline-flex items-center gap-2 bg-[#141413] px-5 py-2.5 text-xs font-medium text-[#F7F5F0] rounded-[2px] whitespace-nowrap transition-colors hover:bg-[#8C5E3C] cursor-pointer"
            >
              <span>Ajukan Booking</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Mode 1: Smart Embed inside Studio Frame */}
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
            {/* Editorial Portal Card when external URL is set in Card mode or host blocks iframes */}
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
                      Portal Eksternal Terverifikasi
                    </p>
                    <h2 className="mt-2 font-editorial text-3xl font-normal text-[#141413]">
                      {meta.ctaLabel}
                    </h2>
                    <p className="mt-3 text-sm leading-relaxed text-[#5C5A55]">
                      {meta.description}
                    </p>
                    {normalized.warning && (
                      <div className="mt-4 flex items-start gap-2.5 border border-[#141413]/12 bg-[#EFECE4] p-3.5 text-xs text-[#5C5A55]">
                        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#8C5E3C]" aria-hidden="true" />
                        <span>{normalized.warning}</span>
                      </div>
                    )}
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
              <div className="border border-[#141413]/12 bg-[#EFECE4]/65 px-5 py-4 text-xs text-[#5C5A55]">
                {meta.emptyHint}
              </div>
            )}

            {/* Rich native studio content per portal kind */}
            {kind === 'pricelist' && (
              <div className="border border-[#141413]/15 bg-[#FAF9F6] p-6 sm:p-8">
                <h2 className="font-editorial text-2xl font-normal text-[#141413]">
                  Daftar Paket Aktif Studio
                </h2>
                <div className="mt-4 divide-y divide-[#141413]/12">
                  {packages.map((pkg) => (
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
                          onClick={() => onBookPackage(pkg.id)}
                          className="border border-[#141413]/25 px-4 py-2 text-xs font-medium text-[#141413] rounded-[2px] hover:bg-[#141413] hover:text-[#F7F5F0] cursor-pointer"
                        >
                          Pilih Paket
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {kind === 'portfolio' && (
              <div className="grid gap-6 md:grid-cols-3">
                <figure className="border border-[#141413]/12 bg-[#FAF9F6]">
                  <EditorialImage
                    src={settings.hero_image_main}
                    alt="Seri Pernikahan Intim — Arsitektur & Cahaya Sore"
                    className="h-80"
                  />
                  <figcaption className="p-4">
                    <p className="text-xs text-[#8C5E3C]">Pernikahan</p>
                    <p className="mt-1 font-editorial text-xl text-[#141413]">
                      Langkah di Kolonade Batu
                    </p>
                  </figcaption>
                </figure>
                <figure className="border border-[#141413]/12 bg-[#FAF9F6]">
                  <EditorialImage
                    src={settings.hero_image_secondary}
                    alt="Seri Detail & Medium Format"
                    className="h-80"
                  />
                  <figcaption className="p-4">
                    <p className="text-xs text-[#8C5E3C]">Arsip Analog</p>
                    <p className="mt-1 font-editorial text-xl text-[#141413]">
                      Kertas Kapas &amp; Film 120mm
                    </p>
                  </figcaption>
                </figure>
                <figure className="border border-[#141413]/12 bg-[#FAF9F6]">
                  <EditorialImage
                    src={settings.hero_image_tertiary}
                    alt="Seri Potret Dokumenter"
                    className="h-80"
                  />
                  <figcaption className="p-4">
                    <p className="text-xs text-[#8C5E3C]">Potret Editorial</p>
                    <p className="mt-1 font-editorial text-xl text-[#141413]">
                      Cahaya Jendela Pagi
                    </p>
                  </figcaption>
                </figure>
              </div>
            )}

            {kind === 'sorting' && (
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
                    Setiap klien yang telah menyelesaikan sesi pemotretan menerima tautan galeri
                    privat dengan kode sesi masing-masing. Hubungi admin studio via WhatsApp atau
                    email dengan menyertakan kode booking Anda.
                  </p>
                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    <a
                      href={`https://wa.me/${settings.admin_whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(
                        `Halo tim ${settings.vendor_name}, saya ingin meminta ulang tautan portal sortir foto untuk sesi saya.`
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
          </div>
        )}
      </div>
    </main>
  );
}
