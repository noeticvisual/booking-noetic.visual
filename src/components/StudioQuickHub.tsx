import { motion } from 'motion/react';
import { ArrowUpRight, Images, BookOpen, CalendarClock, FolderCheck } from 'lucide-react';
import type { AppRoute } from '../types/studio';
import { EDITORIAL_EASE, StaggerGroup, StaggerItem } from './MotionPrimitives';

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
    subtitle: 'Album terkurasi storynv',
    icon: Images,
    target: 'portfolio',
  },
  {
    number: '02',
    title: 'Pricelist',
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
    <section aria-label="Akses cepat studio" className="bg-[#FFFFFF]">
      <div className="mx-auto max-w-[1240px] px-5 pt-2 pb-14 md:px-8 md:pb-16">
        <StaggerGroup
          stagger={0.07}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          {HUB_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <StaggerItem key={item.number} className="min-w-0">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.985 }}
                  transition={{ duration: 0.16, ease: EDITORIAL_EASE }}
                  onClick={() => {
                    if (item.target === 'calendar') {
                      onJumpToCalendar();
                    } else {
                      onNavigate(item.target);
                    }
                  }}
                  className="group editorial-card-hover flex h-full w-full flex-col justify-between border border-[#141312]/10 bg-[#F8F7F4] p-6 text-left rounded-[4px] hover:border-[#8C683D]/45 hover:bg-[#FFFFFF] cursor-pointer min-w-0"
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 font-mono text-[10px] tracking-[0.18em] text-[#8C683D]">
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      {item.number}
                    </span>
                    <ArrowUpRight
                      className="h-4 w-4 text-[#5F5B54] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#141312]"
                      aria-hidden="true"
                    />
                  </div>
                  <div className="mt-8">
                    <h2 className="font-editorial text-[1.6rem] leading-tight font-normal text-[#141312]">
                      {item.title}
                    </h2>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#5F5B54]">
                      {item.subtitle}
                    </p>
                  </div>
                </motion.button>
              </StaggerItem>
            );
          })}
        </StaggerGroup>
      </div>
    </section>
  );
}
