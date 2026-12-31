import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { SERVICE_CATEGORIES, type PhotographyPackage } from '../types/studio';
import { formatIdrCurrency } from '../utils/dates';
import { EDITORIAL_EASE, ScrollReveal } from './MotionPrimitives';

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
      className="border-b border-[#F5F5F5]/10 bg-[#0D0D0D]"
    >
      <div className="mx-auto max-w-[1240px] px-5 py-14 md:px-8 md:py-16">
        <ScrollReveal>
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#F5F5F5]/10 pb-6">
            <div>
              <p className="font-mono text-[10px] tracking-[0.2em] uppercase text-[#C9A982]">
                Paket Studio
              </p>
              <h2 className="mt-1.5 font-editorial text-3xl font-normal text-[#F5F5F5] sm:text-4xl">
                Pricelist Pilihan
              </h2>
            </div>
            <button
              type="button"
              onClick={onOpenFullPricelist}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F5F5F5] underline decoration-[#F5F5F5]/25 underline-offset-4 hover:decoration-[#C9A982] hover:text-[#C9A982] transition-colors cursor-pointer"
            >
              <span>Buka Pricelist Canva</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </ScrollReveal>

        {categories.length > 0 && (
          <div
            role="tablist"
            aria-label="Filter layanan pada beranda"
            className="mt-6 flex flex-wrap gap-2"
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
                  className={`relative border px-3.5 py-2 text-xs font-medium rounded-[2px] whitespace-nowrap transition-colors cursor-pointer ${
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
        )}

        <AnimatePresence mode="wait">
          <motion.div
            key={activeCat}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.24, ease: EDITORIAL_EASE }}
          >
            {visiblePackages.length === 0 ? (
              <div className="py-12 text-center text-xs text-[#9A9893]">
                Daftar paket sedang diperbarui.
              </div>
            ) : (
              <div className="mt-5 grid grid-cols-1 gap-px bg-[#F5F5F5]/10 border border-[#F5F5F5]/10 md:grid-cols-2 lg:grid-cols-3 rounded-[2px] overflow-hidden">
                {visiblePackages.map((pkg) => (
                  <motion.div
                    key={pkg.id}
                    whileHover={{ y: -1 }}
                    className="flex flex-col justify-between bg-[#141414] p-6 transition-colors hover:bg-[#191919] min-w-0"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[#9A9893]">
                        <span className="truncate">{pkg.category}</span>
                        <span className="shrink-0">{pkg.duration_label}</span>
                      </div>
                      <h3 className="mt-2.5 font-editorial text-2xl font-normal text-[#F5F5F5]">
                        {pkg.name}
                      </h3>
                      <p className="mt-2 text-xs leading-relaxed text-[#9A9893] line-clamp-2">
                        {pkg.deliverables}
                      </p>
                    </div>

                    <div className="mt-6 flex items-center justify-between gap-3 border-t border-[#F5F5F5]/10 pt-4">
                      <span className="font-mono text-sm font-medium tabular-nums text-[#C9A982]">
                        {formatIdrCurrency(pkg.price_idr)}
                      </span>
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        onClick={() => onSelectPackage(pkg.id, pkg.category)}
                        className="border border-[#F5F5F5]/20 px-3.5 py-1.5 text-xs font-medium text-[#F5F5F5] rounded-[2px] whitespace-nowrap transition-colors hover:border-[#F5F5F5] hover:bg-[#F5F5F5] hover:text-[#0D0D0D] cursor-pointer"
                      >
                        Pilih
                      </motion.button>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}
