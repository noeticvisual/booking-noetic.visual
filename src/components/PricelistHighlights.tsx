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
      className="border-b border-[#141312]/8 bg-[#FFFFFF]"
    >
      <div className="mx-auto max-w-[1240px] px-5 py-16 md:px-8 md:py-20">
        <ScrollReveal>
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#141312]/10 pb-6">
            <div>
              <p className="font-mono text-[10px] tracking-[0.2em] uppercase text-[#8C683D]">
                Paket Studio
              </p>
              <h2 className="mt-1.5 font-editorial text-3xl font-normal text-[#141312] sm:text-4xl">
                Pricelist Pilihan
              </h2>
            </div>
            <button
              type="button"
              onClick={onOpenFullPricelist}
              className="group inline-flex items-center gap-1.5 text-xs font-medium text-[#141312] underline decoration-[#141312]/25 underline-offset-4 hover:decoration-[#8C683D] hover:text-[#8C683D] transition-colors cursor-pointer"
            >
              <span>Lihat Semua Paket</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
            </button>
          </div>
        </ScrollReveal>

        {categories.length > 0 && (
          <div
            role="tablist"
            aria-label="Filter layanan pada beranda"
            className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-[#141312]/8 pb-0.5"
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
                  className={`relative pb-3 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    active ? 'text-[#141312]' : 'text-[#5F5B54] hover:text-[#141312]'
                  }`}
                >
                  {cat}
                  {active && (
                    <motion.span
                      layoutId="pricelist-cat-underline"
                      transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
                      className="absolute right-0 -bottom-[1px] left-0 h-[1.5px] bg-[#141312]"
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}

        <AnimatePresence mode="wait">
          <motion.div
            key={activeCat}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.26, ease: EDITORIAL_EASE }}
          >
            {visiblePackages.length === 0 ? (
              <div className="py-12 text-center text-xs text-[#5F5B54]">
                Daftar paket sedang diperbarui.
              </div>
            ) : (
              <div
                className={`mt-7 grid grid-cols-1 gap-4 ${
                  visiblePackages.length === 2 || visiblePackages.length === 4
                    ? 'md:grid-cols-2'
                    : 'md:grid-cols-2 lg:grid-cols-3'
                }`}
              >
                {visiblePackages.map((pkg, idx) => (
                  <motion.div
                    key={pkg.id}
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.36,
                      delay: Math.min(idx * 0.05, 0.25),
                      ease: EDITORIAL_EASE,
                    }}
                    className="editorial-card-hover flex flex-col justify-between border border-[#141312]/10 bg-[#FFFFFF] p-6 rounded-[4px] hover:border-[#8C683D]/45 min-w-0"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-[11px] text-[#5F5B54]">
                        <span className="truncate">{pkg.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="shrink-0 font-mono text-[10px]">{pkg.duration_label}</span>
                      </div>
                      <h3 className="mt-2.5 font-editorial text-2xl leading-snug font-normal text-[#141312]">
                        {pkg.name}
                      </h3>
                      <p className="mt-2 text-xs leading-relaxed text-[#5F5B54] line-clamp-2">
                        {pkg.deliverables}
                      </p>
                    </div>

                    <div className="mt-6 flex items-center justify-between gap-3 border-t border-[#141312]/8 pt-4">
                      <span className="font-mono text-sm font-medium tabular-nums text-[#141312]">
                        {formatIdrCurrency(pkg.price_idr)}
                      </span>
                      <motion.button
                        type="button"
                        whileHover={{ y: -1 }}
                        whileTap={{ scale: 0.96 }}
                        onClick={() => onSelectPackage(pkg.id, pkg.category)}
                        className="border border-[#141312]/20 bg-[#FFFFFF] px-4 py-1.5 text-xs font-medium text-[#141312] rounded-[2px] whitespace-nowrap transition-colors hover:border-[#141312] hover:bg-[#141312] hover:text-[#FFFFFF] cursor-pointer"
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
