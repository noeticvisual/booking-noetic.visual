import { motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import type { SiteSettings } from '../types/studio';
import { EditorialImage } from './EditorialImage';
import {
  EDITORIAL_EASE,
  ImageCurtainReveal,
  MaskedTextReveal,
  Reveal,
} from './MotionPrimitives';

interface EditorialHeroProps {
  settings: SiteSettings;
  onPrimaryAction: () => void;
  onSecondaryAction: () => void;
}

function cleanHeroHeadline(headline: string): string {
  const stripped = headline
    .replace(/\s*[—–-]\s*jujur,\s*intim,\s*dan\s*abadi\.?\s*/gi, '')
    .trim();
  if (!stripped) return headline;
  return /[.!?]$/.test(stripped) ? stripped : `${stripped}.`;
}

function cleanHeroEyebrow(eyebrow: string): string {
  return eyebrow.replace(/batusangkar\s*(?:&|dan)\s*destinasi/gi, 'SUMATRA BARAT');
}

function renderHeadlineWithAccent(
  headline: string,
  accentWord: string,
  accentClassName = 'italic font-normal text-[#8C683D]'
) {
  const displayHeadline = cleanHeroHeadline(headline);
  const cleanAccent = accentWord.trim();
  if (!cleanAccent) return displayHeadline;
  const index = displayHeadline.toLowerCase().indexOf(cleanAccent.toLowerCase());
  if (index === -1) return displayHeadline;
  const before = displayHeadline.slice(0, index);
  const matched = displayHeadline.slice(index, index + cleanAccent.length);
  const after = displayHeadline.slice(index + cleanAccent.length);

  return (
    <>
      {before}
      <span className={accentClassName}>{matched}</span>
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
      <section aria-label="Sorotan studio" className="relative overflow-hidden bg-[#FFFFFF]">
        <div className="mx-auto max-w-[1240px] px-5 pt-10 pb-12 md:px-8 md:pt-14 md:pb-16">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center lg:gap-10">
            <div className="relative z-10 lg:col-span-7 lg:pr-6">
              <Reveal delay={0.04} y={10}>
                <p className="font-mono text-[10px] sm:text-[11px] tracking-[0.2em] uppercase text-[#8C683D]">
                  {cleanHeroEyebrow(settings.hero_eyebrow)}
                </p>
              </Reveal>
              <MaskedTextReveal delay={0.1} className="mt-4">
                <h1 className="font-editorial text-[2.6rem] leading-[1.04] font-normal text-[#141312] text-balance sm:text-6xl lg:text-[4.35rem]">
                  {renderHeadlineWithAccent(settings.hero_headline, settings.hero_accent_word)}
                </h1>
              </MaskedTextReveal>
              <Reveal delay={0.18} y={12}>
                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <motion.button
                    type="button"
                    whileHover={{ y: -1 }}
                    whileTap={{ scale: 0.97 }}
                    transition={{ duration: 0.18, ease: EDITORIAL_EASE }}
                    onClick={onPrimaryAction}
                    className="group inline-flex items-center gap-2 bg-[#141312] px-6 py-3.5 text-xs font-medium text-[#FFFFFF] rounded-[2px] whitespace-nowrap transition-colors hover:bg-[#8C683D] cursor-pointer"
                  >
                    <span>{settings.hero_primary_cta}</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </motion.button>
                  <motion.button
                    type="button"
                    whileHover={{ y: -1 }}
                    whileTap={{ scale: 0.97 }}
                    transition={{ duration: 0.18, ease: EDITORIAL_EASE }}
                    onClick={onSecondaryAction}
                    className="border border-[#141312]/20 bg-transparent px-6 py-3.5 text-xs font-medium text-[#141312] rounded-[2px] whitespace-nowrap transition-colors hover:border-[#141312] hover:bg-[#F8F7F4] cursor-pointer"
                  >
                    {settings.hero_secondary_cta}
                  </motion.button>
                </div>
              </Reveal>
              <Reveal delay={0.26} y={8}>
                <div className="mt-10 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#141312]/10 pt-5 font-mono text-[10px] uppercase tracking-[0.18em] text-[#5F5B54]">
                  <span>storynv</span>
                </div>
              </Reveal>
            </div>

            <div className="flex items-center justify-center -my-3 sm:my-0 lg:col-span-5">
              <ImageCurtainReveal
                delay={0.12}
                className="relative flex w-full max-w-[270px] sm:max-w-[340px] lg:max-w-[430px] items-center justify-center select-none overflow-hidden"
              >
                <img
                  src={settings.hero_image_main}
                  alt="Lambang studio noetic.visual"
                  referrerPolicy="no-referrer"
                  className="hero-monogram-blend aspect-square w-full scale-[1.4] object-contain pointer-events-none"
                />
              </ImageCurtainReveal>
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (preset === 'trio') {
    return (
      <section aria-label="Sorotan triptych studio" className="bg-[#FFFFFF]">
        <div className="mx-auto max-w-[1240px] px-5 pt-10 pb-12 md:px-8 md:pt-14 md:pb-16">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-8">
              <Reveal delay={0.04} y={10}>
                <p className="font-mono text-[11px] tracking-[0.2em] uppercase text-[#8C683D]">
                  {cleanHeroEyebrow(settings.hero_eyebrow)}
                </p>
              </Reveal>
              <MaskedTextReveal delay={0.1} className="mt-3">
                <h1 className="font-editorial text-4xl leading-[1.06] font-normal text-[#141312] text-balance sm:text-5xl lg:text-[3.6rem]">
                  {renderHeadlineWithAccent(settings.hero_headline, settings.hero_accent_word)}
                </h1>
              </MaskedTextReveal>
            </div>
            <Reveal delay={0.18} className="lg:col-span-4 flex flex-wrap items-center lg:justify-end gap-3">
              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.97 }}
                onClick={onPrimaryAction}
                className="group inline-flex items-center gap-2 bg-[#141312] px-5 py-3 text-xs font-medium text-[#FFFFFF] rounded-[2px] whitespace-nowrap transition-colors hover:bg-[#8C683D] cursor-pointer"
              >
                <span>{settings.hero_primary_cta}</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
              </motion.button>
              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.97 }}
                onClick={onSecondaryAction}
                className="border border-[#141312]/20 bg-[#FFFFFF] px-5 py-3 text-xs font-medium text-[#141312] rounded-[2px] whitespace-nowrap transition-colors hover:border-[#141312] cursor-pointer"
              >
                {settings.hero_secondary_cta}
              </motion.button>
            </Reveal>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-12">
            {[
              { src: settings.hero_image_main, alt: 'Bingkai utama dokumenter', span: 'md:col-span-5', delay: 0.1 },
              { src: settings.hero_image_secondary, alt: 'Detail visual studio', span: 'md:col-span-4', delay: 0.18 },
              { src: settings.hero_image_tertiary, alt: 'Potret editorial klien', span: 'md:col-span-3', delay: 0.26 },
            ].map((img, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.56, delay: img.delay, ease: EDITORIAL_EASE }}
                className={`${img.span} border border-[#141312]/10 bg-[#F4F2ED] overflow-hidden rounded-[4px]`}
              >
                <EditorialImage
                  src={img.src}
                  alt={img.alt}
                  className="h-[290px] md:h-[400px] transition-transform duration-700 hover:scale-[1.035]"
                />
              </motion.div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section aria-label="Sorotan utama studio" className="bg-[#FFFFFF]">
      <div className="mx-auto max-w-[1240px] px-5 py-10 md:px-8 md:py-16">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center">
          <div className="flex flex-col justify-between lg:col-span-6 lg:pr-8">
            <div>
              <Reveal delay={0.04} y={10}>
                <p className="font-mono text-[11px] tracking-[0.2em] uppercase text-[#8C683D]">
                  {cleanHeroEyebrow(settings.hero_eyebrow)}
                </p>
              </Reveal>
              <MaskedTextReveal delay={0.1} className="mt-4">
                <h1 className="font-editorial text-4xl leading-[1.05] font-normal text-[#141312] text-balance sm:text-5xl lg:text-[3.8rem]">
                  {renderHeadlineWithAccent(settings.hero_headline, settings.hero_accent_word)}
                </h1>
              </MaskedTextReveal>
              <Reveal delay={0.18} y={12}>
                <p className="mt-5 max-w-md text-sm leading-relaxed text-[#5F5B54]">
                  {settings.hero_subheadline}
                </p>
              </Reveal>
              <Reveal delay={0.24} y={12}>
                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <motion.button
                    type="button"
                    whileHover={{ y: -1 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={onPrimaryAction}
                    className="group inline-flex items-center gap-2 bg-[#141312] px-6 py-3.5 text-xs font-medium text-[#FFFFFF] rounded-[2px] whitespace-nowrap transition-colors hover:bg-[#8C683D] cursor-pointer"
                  >
                    <span>{settings.hero_primary_cta}</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </motion.button>
                  <motion.button
                    type="button"
                    whileHover={{ y: -1 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={onSecondaryAction}
                    className="border border-[#141312]/22 px-6 py-3.5 text-xs font-medium text-[#141312] rounded-[2px] whitespace-nowrap transition-colors hover:border-[#141312] hover:bg-[#F8F7F4] cursor-pointer"
                  >
                    {settings.hero_secondary_cta}
                  </motion.button>
                </div>
              </Reveal>
            </div>

            <Reveal delay={0.3}>
              <div className="mt-10 flex items-center gap-5 border-t border-[#141312]/10 pt-5 font-mono text-[10px] uppercase tracking-[0.18em] text-[#5F5B54]">
                <span>storynv</span>
              </div>
            </Reveal>
          </div>

          <div className="lg:col-span-6">
            <div className="overflow-hidden border border-[#141312]/10 bg-[#F4F2ED] rounded-[4px] shadow-[0_24px_56px_-36px_rgba(20,19,18,0.28)]">
              <ImageCurtainReveal delay={0.12}>
                <EditorialImage
                  src={settings.hero_image_main}
                  alt="Fotografi editorial oleh noetic.visual"
                  className="h-[360px] sm:h-[440px] lg:h-[520px] transition-transform duration-700 hover:scale-[1.03]"
                />
              </ImageCurtainReveal>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
