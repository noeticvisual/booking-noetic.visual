import type { SiteSettings } from '../types/studio';
import { EditorialImage } from './EditorialImage';

interface EditorialHeroProps {
  settings: SiteSettings;
  onPrimaryAction: () => void;
  onSecondaryAction: () => void;
}

function renderHeadlineWithAccent(headline: string, accentWord: string, isDarkSurface = false) {
  const cleanAccent = accentWord.trim();
  if (!cleanAccent) {
    return headline;
  }
  const index = headline.toLowerCase().indexOf(cleanAccent.toLowerCase());
  if (index === -1) {
    return headline;
  }
  const before = headline.slice(0, index);
  const matched = headline.slice(index, index + cleanAccent.length);
  const after = headline.slice(index + cleanAccent.length);
  const accentColorClass = isDarkSurface ? 'text-[#E3C1A3]' : 'text-[#8C5E3C]';

  return (
    <>
      {before}
      <span className={`italic font-normal ${accentColorClass}`}>{matched}</span>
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
      <section aria-label="Sorotan studio" className="relative overflow-hidden border-b border-[#141413]/12 bg-[#141413]">
        <div className="relative min-h-[540px] lg:min-h-[640px] w-full">
          <EditorialImage
            src={settings.hero_image_main}
            alt="Karya editorial pilihan noetic.visual"
            className="absolute inset-0 h-full w-full object-cover object-[center_25%]"
            aspectClassName="h-full"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[#141413]/45 md:bg-transparent md:bg-gradient-to-r md:from-[#141413]/90 md:via-[#141413]/60 md:to-[#141413]/20"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#141413]/85 via-[#141413]/25 to-transparent"
          />
          <div className="relative z-10 mx-auto flex min-h-[540px] lg:min-h-[640px] max-w-[1200px] flex-col justify-end px-5 py-12 md:px-8 md:py-16">
            <div className="max-w-2xl">
              <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#E3C1A3]">
                {settings.hero_eyebrow}
              </p>
              <h1 className="mt-4 font-editorial text-4xl leading-[1.06] font-normal text-[#F7F5F0] text-balance sm:text-5xl lg:text-6xl">
                {renderHeadlineWithAccent(settings.hero_headline, settings.hero_accent_word, true)}
              </h1>
              <p className="mt-5 max-w-xl text-sm leading-relaxed text-[#F7F5F0]/90 sm:text-base">
                {settings.hero_subheadline}
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3 sm:gap-4">
                <button
                  type="button"
                  onClick={onPrimaryAction}
                  className="bg-[#F7F5F0] px-5 py-3 text-xs font-medium text-[#141413] rounded-[2px] whitespace-nowrap shrink-0 transition-colors duration-150 hover:bg-[#E3C1A3] sm:px-6 sm:text-sm cursor-pointer"
                >
                  {settings.hero_primary_cta}
                </button>
                <button
                  type="button"
                  onClick={onSecondaryAction}
                  className="border border-[#F7F5F0]/55 bg-[#141413]/35 px-5 py-3 text-xs font-medium text-[#F7F5F0] rounded-[2px] whitespace-nowrap shrink-0 transition-colors duration-150 hover:border-[#F7F5F0] hover:bg-[#F7F5F0]/15 sm:px-6 sm:text-sm cursor-pointer"
                >
                  {settings.hero_secondary_cta}
                </button>
              </div>
              <p className="mt-6 text-xs text-[#F7F5F0]/80">{settings.studio_note}</p>
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (preset === 'trio') {
    return (
      <section aria-label="Sorotan triptych studio" className="border-b border-[#141413]/12 bg-[#F7F5F0]">
        <div className="mx-auto max-w-[1200px] px-5 py-12 md:px-8 md:py-16">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-8">
              <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#8C5E3C]">
                {settings.hero_eyebrow}
              </p>
              <h1 className="mt-3 font-editorial text-4xl leading-[1.08] font-normal text-[#141413] text-balance sm:text-5xl lg:text-[3.5rem]">
                {renderHeadlineWithAccent(settings.hero_headline, settings.hero_accent_word)}
              </h1>
            </div>
            <div className="lg:col-span-4">
              <p className="text-sm leading-relaxed text-[#5C5A55]">{settings.hero_subheadline}</p>
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onPrimaryAction}
                  className="bg-[#141413] px-5 py-3 text-xs font-medium tracking-wide text-[#F7F5F0] rounded-[2px] whitespace-nowrap shrink-0 transition-colors duration-150 hover:bg-[#8C5E3C] cursor-pointer"
                >
                  {settings.hero_primary_cta}
                </button>
                <button
                  type="button"
                  onClick={onSecondaryAction}
                  className="border border-[#141413]/25 px-5 py-3 text-xs font-medium tracking-wide text-[#141413] rounded-[2px] whitespace-nowrap shrink-0 transition-colors duration-150 hover:border-[#141413] cursor-pointer"
                >
                  {settings.hero_secondary_cta}
                </button>
              </div>
            </div>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-12">
            <div className="md:col-span-5 border border-[#141413]/12 bg-[#EFECE4]">
              <EditorialImage
                src={settings.hero_image_main}
                alt="Bingkai utama dokumenter pernikahan"
                className="h-[340px] md:h-[420px]"
              />
            </div>
            <div className="md:col-span-4 border border-[#141413]/12 bg-[#EFECE4]">
              <EditorialImage
                src={settings.hero_image_secondary}
                alt="Detail kamera medium format dan undangan arsip"
                className="h-[280px] md:h-[420px]"
              />
            </div>
            <div className="md:col-span-3 border border-[#141413]/12 bg-[#EFECE4]">
              <EditorialImage
                src={settings.hero_image_tertiary}
                alt="Potret pasangan di balik cahaya jendela"
                className="h-[280px] md:h-[420px]"
              />
            </div>
          </div>
          <p className="mt-5 text-xs text-[#5C5A55]">{settings.studio_note}</p>
        </div>
      </section>
    );
  }

  // Default preset: 'split' (Asymmetric Editorial Split)
  return (
    <section aria-label="Sorotan utama studio" className="border-b border-[#141413]/12 bg-[#F7F5F0]">
      <div className="mx-auto max-w-[1200px] px-5 py-12 md:px-8 md:py-16">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-stretch">
          <div className="flex flex-col justify-between lg:col-span-6 lg:py-4">
            <div>
              <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#8C5E3C]">
                {settings.hero_eyebrow}
              </p>
              <h1 className="mt-4 font-editorial text-4xl leading-[1.07] font-normal text-[#141413] text-balance sm:text-5xl lg:text-[3.5rem]">
                {renderHeadlineWithAccent(settings.hero_headline, settings.hero_accent_word)}
              </h1>
              <p className="mt-6 max-w-xl text-base leading-relaxed text-[#5C5A55]">
                {settings.hero_subheadline}
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={onPrimaryAction}
                  className="bg-[#141413] px-6 py-3.5 text-sm font-medium text-[#F7F5F0] rounded-[2px] whitespace-nowrap shrink-0 transition-colors duration-150 hover:bg-[#8C5E3C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C5E3C] cursor-pointer"
                >
                  {settings.hero_primary_cta}
                </button>
                <button
                  type="button"
                  onClick={onSecondaryAction}
                  className="border border-[#141413]/25 px-6 py-3.5 text-sm font-medium text-[#141413] rounded-[2px] whitespace-nowrap shrink-0 transition-colors duration-150 hover:border-[#141413] hover:bg-[#EFECE4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C5E3C] cursor-pointer"
                >
                  {settings.hero_secondary_cta}
                </button>
              </div>
            </div>

            <div className="mt-10 border-t border-[#141413]/12 pt-5">
              <p className="text-xs leading-relaxed text-[#5C5A55]">{settings.studio_note}</p>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full border border-[#141413]/12 bg-[#EFECE4]">
              <EditorialImage
                src={settings.hero_image_main}
                alt="Fotografi editorial dokumenter oleh noetic.visual"
                className="h-[380px] sm:h-[460px] lg:h-full lg:max-h-[580px]"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
