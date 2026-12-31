import { motion } from 'motion/react';
import { ArrowUpRight, Images, BookOpen, CalendarClock, FolderCheck } from 'lucide-react';
import type { AppRoute } from '../types/studio';
import { EDITORIAL_EASE, ScrollReveal } from './MotionPrimitives';

interface StudioQuickHubProps {
  onNavigate: (route: AppRoute) => void;
  onJumpToCalendar: () => void;
}

const HUB_ITEMS: Array<{
  number: string;
  title: string;
  subtitle: string;
  icon: typeof Images;
  target: AppRoute | 'calendar';
}> = [
  {
    number: '01',
    title: 'Portofolio',
    subtitle: 'Album terkurasi storynv & nv.grads',
    icon: Images,
    target: 'portfolio',
  },
  {
    number: '02',
    title: 'Pricelist Canva',
    subtitle: 'Daftar paket & durasi resmi',
    icon: BookOpen,
    target: 'pricelist',
  },
  {
    number: '03',
    title: 'Cek Jadwal & Booking',
    subtitle: 'Pilih tanggal & slot jam aktif',
    icon: CalendarClock,
    target: 'calendar',
  },
  {
    number: '04',
    title: 'Sortir Foto',
    subtitle: 'Pilih bingkai ke tahap cetak',
    icon: FolderCheck,
    target: 'sorting',
  },
];

export function StudioQuickHub({ onNavigate, onJumpToCalendar }: StudioQuickHubProps) {
  return (
    <section aria-label="Akses cepat studio" className="border-b border-[#F5F5F5]/10 bg-[#0D0D0D]">
      <div className="mx-auto max-w-[1240px] px-5 py-10 md:px-8">
        <ScrollReveal>
          <div className="grid grid-cols-1 gap-px bg-[#F5F5F5]/10 border border-[#F5F5F5]/10 sm:grid-cols-2 lg:grid-cols-4 rounded-[2px] overflow-hidden">
            {HUB_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <motion.button
                  key={item.number}
                  type="button"
                  whileTap={{ scale: 0.99 }}
                  transition={{ duration: 0.16, ease: EDITORIAL_EASE }}
                  onClick={() => {
                    if (item.target === 'calendar') {
                      onJumpToCalendar();
                    } else {
                      onNavigate(item.target);
                    }
                  }}
                  className="group flex flex-col justify-between bg-[#141414] p-6 text-left transition-colors duration-200 hover:bg-[#1B1B1B] cursor-pointer min-w-0"
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 font-mono text-[10px] tracking-[0.18em] text-[#C9A982]">
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      {item.number}
                    </span>
                    <ArrowUpRight
                      className="h-4 w-4 text-[#9A9893] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#F5F5F5]"
                      aria-hidden="true"
                    />
                  </div>
                  <div className="mt-7">
                    <h2 className="font-editorial text-2xl font-normal text-[#F5F5F5]">
                      {item.title}
                    </h2>
                    <p className="mt-1 text-xs text-[#9A9893]">{item.subtitle}</p>
                  </div>
                </motion.button>
              );
            })}
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
