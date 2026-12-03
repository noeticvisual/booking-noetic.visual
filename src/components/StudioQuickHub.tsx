import { ArrowUpRight } from 'lucide-react';
import type { AppRoute } from '../types/studio';

interface StudioQuickHubProps {
  onNavigate: (route: AppRoute) => void;
  onJumpToCalendar: () => void;
}

const HUB_ITEMS: Array<{
  number: string;
  title: string;
  description: string;
  actionLabel: string;
  target: AppRoute | 'calendar';
}> = [
  {
    number: '01.',
    title: 'Arsip Portofolio',
    description: 'Kumpulan liputan pernikahan, potret editorial, dan proyek komersial terkurasi.',
    actionLabel: 'Buka Portofolio',
    target: 'portfolio',
  },
  {
    number: '02.',
    title: 'Pricelist & Paket',
    description: 'Struktur paket liputan transparan mulai dari sesi intim hingga dokumenter penuh.',
    actionLabel: 'Lihat Pricelist',
    target: 'pricelist',
  },
  {
    number: '03.',
    title: 'Kalender & Booking',
    description: 'Periksa tanggal kosong secara langsung dan ajukan reservasi jadwal tanpa bentrok.',
    actionLabel: 'Cek Ketersediaan',
    target: 'calendar',
  },
  {
    number: '04.',
    title: 'Portal Sortir Foto',
    description: 'Akses ruang sortir daring bagi klien untuk memilih bingkai favorit ke tahap cetak.',
    actionLabel: 'Masuk Portal Sortir',
    target: 'sorting',
  },
];

export function StudioQuickHub({ onNavigate, onJumpToCalendar }: StudioQuickHubProps) {
  return (
    <section aria-label="Pilar layanan studio" className="border-b border-[#141413]/12 bg-[#FAF9F6]">
      <div className="mx-auto max-w-[1200px] px-5 py-10 md:px-8">
        <div className="grid divide-y divide-[#141413]/12 md:grid-cols-2 md:divide-y-0 md:gap-px md:bg-[#141413]/12 lg:grid-cols-4 border border-[#141413]/12">
          {HUB_ITEMS.map((item) => (
            <button
              key={item.number}
              type="button"
              onClick={() => {
                if (item.target === 'calendar') {
                  onJumpToCalendar();
                } else {
                  onNavigate(item.target);
                }
              }}
              className="group flex flex-col justify-between bg-[#FAF9F6] p-6 text-left transition-colors duration-150 hover:bg-[#EFECE4] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#8C5E3C] cursor-pointer"
            >
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="tabular-nums-mono text-xs text-[#8C5E3C]">{item.number}</span>
                  <ArrowUpRight
                    className="h-4 w-4 text-[#5C5A55] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#141413]"
                    aria-hidden="true"
                  />
                </div>
                <h2 className="mt-3 font-editorial text-2xl font-normal text-[#141413]">
                  {item.title}
                </h2>
                <p className="mt-2 text-xs leading-relaxed text-[#5C5A55]">{item.description}</p>
              </div>
              <span className="mt-5 inline-block text-xs font-medium text-[#141413] underline decoration-[#141413]/25 underline-offset-4 group-hover:decoration-[#8C5E3C]">
                {item.actionLabel}
              </span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
