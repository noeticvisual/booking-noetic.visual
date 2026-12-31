import { motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import type { SiteSettings } from '../types/studio';
import { EditorialImage } from './EditorialImage';
import { EDITORIAL_EASE, Reveal } from './MotionPrimitives';

interface EditorialHeroProps {
  settings: SiteSettings;
  onPrimaryAction: () => void;
  onSecondaryAction: () => void;
}

function renderHeadlineWithAccent(headline: string, accentWord: string) {
  const cleanAccent = accentWord.trim();
  if (!cleanAccent) return headline;
  const index = headline.toLowerCase().indexOf(cleanAccent.toLowerCase());
  if (index === -1) return headline;
  const before = headline.slice(0, index);
  const matched = headline.slice(index, index + cleanAccent.length);
  const after = headline.slice(index + cleanAccent.length);

  return (
    <>
      {before}
      <span className="italic font-normal text-[#C9A982]">{matched}</span>
      {after}
    </>
  );
}

export function EditorialHero({
  settings,
  onPrimaryAction,
  onSecondaryAction,
}: EditorialHeroProps) {
  const preset = settings.hero_preset;

  if (preset === 'cover') {
    return (
      <section aria-label="Sorotan studio" className="relative overflow-hidden border-b border-[#F5F5F5]/10 bg-[#0D0D0D]">
        <div className="relative min-h-[480px] sm:min-h-[540px] lg:min-h-[600px] w-full">
          <EditorialImage
            src={settings.hero_image_main}
            alt="Karya editorial pilihan noetic.visual"
            className="absolute inset-0 h-full w-full object-cover object-[center_28%] opacity-75 sm:opacity-90"
            aspectClassName="h-full"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#0D0D0D]/95 via-[#0D0D0D]/72 to-[#0D0D0D]/20"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#0D0D0D] via-[#0D0D0D]/75 to-[#0D0D0D]/30 sm:via-[#0D0D0D]/25"
          />
          <div className="relative z-10 mx-auto flex min-h-[480px] sm:min-h-[540px] lg:min-h-[600px] max-w-[1240px] flex-col justify-end px-5 py-12 md:px-8 md:py-16">
            <div className="max-w-2xl">
              <Reveal delay={0.04}>
                <p className="font-mono text-[11px] tracking-[0.2em] uppercase text-[#C9A982]">
                  {settings.hero_eyebrow}
                </p>
              </Reveal>
              <Reveal delay={0.1}>
                <h1 className="mt-4 font-editorial text-4xl leading-[1.05] font-normal text-[#F5F5F5] text-balance sm:text-5xl lg:text-6xl">
                  {renderHeadlineWithAccent(settings.hero_headline, settings.hero_accent_word)}
                </h1>
              </Reveal>
              <Reveal delay={0.16}>
                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    onClick={onPrimaryAction}
                    className="inline-flex items-center gap-2 bg-[#F5F5F5] px-6 py-3 text-xs font-medium text-[#0D0D0D] rounded-[2px] whitespace-nowrap transition-colors hover:bg-[#C9A982] cursor-pointer"
                  >
                    <span>{settings.hero_primary_cta}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </motion.button>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    onClick={onSecondaryAction}
                    className="border border-[#F5F5F5]/28 bg-[#0D0D0D]/40 px-6 py-3 text-xs font-medium text-[#F5F5F5] rounded-[2px] whitespace-nowrap transition-colors hover:border-[#F5F5F5] hover:bg-[#F5F5F5]/10 cursor-pointer"
                  >
                    {settings.hero_secondary_cta}
                  </motion.button>
                </div>
              </Reveal>
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (preset === 'trio') {
    return (
      <section aria-label="Sorotan triptych studio" className="border-b border-[#F5F5F5]/10 bg-[#0D0D0D]">
        <div className="mx-auto max-w-[1240px] px-5 py-12 md:px-8 md:py-16">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-8">
              <Reveal delay={0.04}>
                <p className="font-mono text-[11px] tracking-[0.2em] uppercase text-[#C9A982]">
                  {settings.hero_eyebrow}
                </p>
              </Reveal>
              <Reveal delay={0.1}>
                <h1 className="mt-3 font-editorial text-4xl leading-[1.06] font-normal text-[#F5F5F5] text-balance sm:text-5xl lg:text-[3.6rem]">
                  {renderHeadlineWithAccent(settings.hero_headline, settings.hero_accent_word)}
                </h1>
              </Reveal>
            </div>
            <Reveal delay={0.16} className="lg:col-span-4 flex flex-wrap items-center lg:justify-end gap-3">
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={onPrimaryAction}
                className="inline-flex items-center gap-2 bg-[#F5F5F5] px-5 py-3 text-xs font-medium text-[#0D0D0D] rounded-[2px] whitespace-nowrap transition-colors hover:bg-[#C9A982] cursor-pointer"
              >
                <span>{settings.hero_primary_cta}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </motion.button>
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={onSecondaryAction}
                className="border border-[#F5F5F5]/22 px-5 py-3 text-xs font-medium text-[#F5F5F5] rounded-[2px] whitespace-nowrap transition-colors hover:border-[#F5F5F5] cursor-pointer"
              >
                {settings.hero_secondary_cta}
              </motion.button>
            </Reveal>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-12">
            {[
              { src: settings.hero_image_main, alt: 'Bingkai utama dokumenter', span: 'md:col-span-5', delay: 0.1 },
              { src: settings.hero_image_secondary, alt: 'Detail visual studio', span: 'md:col-span-4', delay: 0.16 },
              { src: settings.hero_image_tertiary, alt: 'Potret editorial klien', span: 'md:col-span-3', delay: 0.22 },
            ].map((img, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: img.delay, ease: EDITORIAL_EASE }}
                className={`${img.span} border border-[#F5F5F5]/12 bg-[#141414] overflow-hidden rounded-[2px]`}
              >
                <EditorialImage
                  src={img.src}
                  alt={img.alt}
                  className="h-[300px] md:h-[420px] transition-transform duration-700 hover:scale-[1.03]"
                />
              </motion.div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section aria-label="Sorotan utama studio" className="border-b border-[#F5F5F5]/10 bg-[#0D0D0D]">
      <div className="mx-auto max-w-[1240px] px-5 py-12 md:px-8 md:py-18">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center">
          <div className="flex flex-col justify-between lg:col-span-6 lg:pr-6">
            <div>
              <Reveal delay={0.04}>
                <p className="font-mono text-[11px] tracking-[0.2em] uppercase text-[#C9A982]">
                  {settings.hero_eyebrow}
                </p>
              </Reveal>
              <Reveal delay={0.1}>
                <h1 className="mt-4 font-editorial text-4xl leading-[1.05] font-normal text-[#F5F5F5] text-balance sm:text-5xl lg:text-[3.75rem]">
                  {renderHeadlineWithAccent(settings.hero_headline, settings.hero_accent_word)}
                </h1>
              </Reveal>
              <Reveal delay={0.16}>
                <p className="mt-5 max-w-md text-sm leading-relaxed text-[#9A9893]">
                  {settings.hero_subheadline}
                </p>
              </Reveal>
              <Reveal delay={0.22}>
                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    onClick={onPrimaryAction}
                    className="inline-flex items-center gap-2 bg-[#F5F5F5] px-6 py-3.5 text-xs font-medium text-[#0D0D0D] rounded-[2px] whitespace-nowrap transition-colors hover:bg-[#C9A982] cursor-pointer"
                  >
                    <span>{settings.hero_primary_cta}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </motion.button>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    onClick={onSecondaryAction}
                    className="border border-[#F5F5F5]/22 px-6 py-3.5 text-xs font-medium text-[#F5F5F5] rounded-[2px] whitespace-nowrap transition-colors hover:border-[#F5F5F5] hover:bg-[#141414] cursor-pointer"
                  >
                    {settings.hero_secondary_cta}
                  </motion.button>
                </div>
              </Reveal>
            </div>

            <Reveal delay={0.28}>
              <div className="mt-10 flex items-center gap-6 border-t border-[#F5F5F5]/10 pt-5 font-mono text-[10px] uppercase tracking-[0.18em] text-[#9A9893]">
                <span>storynv</span>
                <span className="h-1 w-1 rounded-full bg-[#C9A982]" aria-hidden="true" />
                <span>nv.grads</span>
                <span className="h-1 w-1 rounded-full bg-[#F5F5F5]/25" aria-hidden="true" />
                <span>DP Min 30%</span>
              </div>
            </Reveal>
          </div>

          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.52, delay: 0.08, ease: EDITORIAL_EASE }}
            className="lg:col-span-6"
          >
            <div className="overflow-hidden border border-[#F5F5F5]/12 bg-[#141414] rounded-[2px]">
              <EditorialImage
                src={settings.hero_image_main}
                alt="Fotografi editorial oleh noetic.visual"
                className="h-[380px] sm:h-[460px] lg:h-[560px] transition-transform duration-700 hover:scale-[1.02]"
              />
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
