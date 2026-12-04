import { useState } from 'react';
import { SERVICE_CATEGORIES, type PhotographyPackage } from '../types/studio';
import { formatIdrCurrency } from '../utils/dates';

interface PricelistHighlightsProps {
  packages: PhotographyPackage[];
  onSelectPackage: (pkgId: string, serviceCategory?: string) => void;
  onOpenFullPricelist: () => void;
}

export function PricelistHighlights({
  packages,
  onSelectPackage,
  onOpenFullPricelist,
}: PricelistHighlightsProps) {
  const categories = Array.from(
    new Set([
      ...SERVICE_CATEGORIES,
      ...packages.map((p) => p.category).filter((c) => Boolean(c.trim())),
    ])
  ).filter((cat) => packages.some((p) => p.category === cat));

  const [selectedCategory, setSelectedCategory] = useState<string>(categories[0] ?? 'Graduation');
  const activeCat = categories.includes(selectedCategory)
    ? selectedCategory
    : categories[0] ?? 'Graduation';

  const visiblePackages = packages.filter((p) => p.category === activeCat);

  return (
    <section
      aria-label="Ringkasan paket fotografi"
      className="border-b border-[#141413]/12 bg-[#FAF9F6]"
    >
      <div className="mx-auto max-w-[1200px] px-5 py-14 md:px-8 md:py-16">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#141413]/12 pb-6">
          <div>
            <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#8C5E3C]">
              Kurasi Paket &amp; Layanan
            </p>
            <h2 className="mt-2 font-editorial text-3xl font-normal text-[#141413] sm:text-4xl">
              Struktur Pricelist Studio
            </h2>
          </div>
          <button
            type="button"
            onClick={onOpenFullPricelist}
            className="text-xs font-medium text-[#141413] underline decoration-[#141413]/30 underline-offset-4 hover:decoration-[#8C5E3C] cursor-pointer"
          >
            Lihat semua 9 kategori pricelist
          </button>
        </div>

        {/* Category Tabs */}
        {categories.length > 0 && (
          <div
            role="tablist"
            aria-label="Filter layanan pada beranda"
            className="mt-5 flex flex-wrap gap-2"
          >
            {categories.map((cat) => {
              const active = activeCat === cat;
              return (
                <button
                  key={cat}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => setSelectedCategory(cat)}
                  className={`border px-3.5 py-2 text-xs font-medium rounded-[2px] whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'border-[#141413] bg-[#141413] text-[#F7F5F0]'
                      : 'border-[#141413]/20 bg-white text-[#5C5A55] hover:border-[#141413]/50 hover:text-[#141413]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        )}

        {visiblePackages.length === 0 ? (
          <div className="py-12 text-center text-sm text-[#5C5A55]">
            Daftar paket sedang diperbarui oleh studio.
          </div>
        ) : (
          <div className="mt-4 divide-y divide-[#141413]/12">
            {visiblePackages.map((pkg) => (
              <div
                key={pkg.id}
                className="grid gap-4 py-6 md:grid-cols-12 md:items-center"
              >
                <div className="md:col-span-5">
                  <div className="flex items-center gap-2 text-xs text-[#5C5A55]">
                    <span>{pkg.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{pkg.duration_label}</span>
                  </div>
                  <h3 className="mt-1 font-editorial text-2xl font-normal text-[#141413]">
                    {pkg.name}
                  </h3>
                </div>

                <div className="md:col-span-4">
                  <p className="text-xs leading-relaxed text-[#5C5A55]">{pkg.deliverables}</p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 md:col-span-3 md:justify-end">
                  <span className="tabular-nums-mono text-base font-medium text-[#141413]">
                    {formatIdrCurrency(pkg.price_idr)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectPackage(pkg.id, pkg.category)}
                    className="border border-[#141413]/25 px-4 py-2 text-xs font-medium text-[#141413] rounded-[2px] whitespace-nowrap transition-colors hover:border-[#141413] hover:bg-[#141413] hover:text-[#F7F5F0] cursor-pointer"
                  >
                    Pilih Paket
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
