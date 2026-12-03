import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { PublicCalendarEntry } from '../types/studio';
import {
  formatIndonesianDate,
  formatMonthYearIndonesian,
  getMonthGridDays,
  WEEKDAY_SHORT_HEADERS,
} from '../utils/dates';

interface AvailabilityCalendarProps {
  year: number;
  monthIndex0: number;
  todayWib: string;
  selectedDate: string;
  entries: PublicCalendarEntry[];
  loading: boolean;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onSelectDate: (isoDate: string) => void;
}

export function AvailabilityCalendar({
  year,
  monthIndex0,
  todayWib,
  selectedDate,
  entries,
  loading,
  onPrevMonth,
  onNextMonth,
  onSelectDate,
}: AvailabilityCalendarProps) {
  const statusByDate = new Map<string, PublicCalendarEntry['status']>();
  for (const item of entries) {
    statusByDate.set(item.booking_date, item.status);
  }

  const cells = getMonthGridDays(year, monthIndex0);
  const monthLabel = formatMonthYearIndonesian(year, monthIndex0);

  return (
    <div className="border border-[#141413]/15 bg-[#FAF9F6] p-5 sm:p-6">
      <div className="flex items-center justify-between gap-4 border-b border-[#141413]/12 pb-4">
        <div>
          <p className="text-xs font-medium tracking-[0.12em] uppercase text-[#8C5E3C]">
            Kalender Ketersediaan
          </p>
          <h3 className="mt-1 font-editorial text-2xl font-normal text-[#141413]">{monthLabel}</h3>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onPrevMonth}
            aria-label="Bulan sebelumnya"
            className="flex h-10 w-10 items-center justify-center border border-[#141413]/20 text-[#141413] rounded-[2px] transition-colors hover:bg-[#EFECE4] cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onNextMonth}
            aria-label="Bulan berikutnya"
            className="flex h-10 w-10 items-center justify-center border border-[#141413]/20 text-[#141413] rounded-[2px] transition-colors hover:bg-[#EFECE4] cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Weekday headers */}
      <div className="mt-4 grid grid-cols-7 gap-1.5 text-center">
        {WEEKDAY_SHORT_HEADERS.map((day) => (
          <div key={day} className="py-1.5 text-[11px] font-medium uppercase tracking-wider text-[#5C5A55]">
            {day}
          </div>
        ))}
      </div>

      {/* Calendar days */}
      <div className="mt-1 grid grid-cols-7 gap-1.5" aria-busy={loading}>
        {cells.map((cell, idx) => {
          if (!cell.isoDate || cell.dayNumber === null) {
            return <div key={`empty-${idx}`} className="h-12 sm:h-13" aria-hidden="true" />;
          }

          const iso = cell.isoDate;
          const isPast = iso < todayWib;
          const bookedStatus = statusByDate.get(iso);
          const isUnavailable = isPast || bookedStatus !== undefined;
          const isSelected = selectedDate === iso && !isUnavailable;
          const isToday = iso === todayWib;

          let cellStyle =
            'border border-[#141413]/15 bg-white text-[#141413] hover:border-[#8C5E3C] hover:bg-[#EFECE4]/60 cursor-pointer';
          let statusTag = 'Tersedia';

          if (isPast) {
            cellStyle =
              'border border-transparent bg-[#EFECE4]/45 text-[#5C5A55]/45 cursor-not-allowed';
            statusTag = 'Sudah lewat';
          } else if (bookedStatus === 'confirmed') {
            cellStyle =
              'border border-[#141413] bg-[#141413] text-[#F7F5F0] cursor-not-allowed';
            statusTag = 'Terkunci';
          } else if (bookedStatus === 'pending') {
            cellStyle =
              'border border-[#8C5E3C] bg-[#8C5E3C]/12 text-[#734B2E] cursor-not-allowed';
            statusTag = 'Menunggu konfirmasi';
          } else if (bookedStatus === 'blocked') {
            cellStyle =
              'border border-[#141413]/12 bg-[#EFECE4] text-[#5C5A55] line-through cursor-not-allowed';
            statusTag = 'Tutup';
          } else if (isSelected) {
            cellStyle =
              'border-2 border-[#8C5E3C] bg-[#8C5E3C] text-[#F7F5F0] cursor-pointer';
            statusTag = 'Dipilih';
          }

          return (
            <button
              key={iso}
              type="button"
              disabled={isUnavailable}
              onClick={() => onSelectDate(iso)}
              aria-label={`${formatIndonesianDate(iso)} — ${statusTag}`}
              aria-pressed={isSelected}
              className={`relative flex h-12 sm:h-13 flex-col items-center justify-center rounded-[2px] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#8C5E3C] ${cellStyle}`}
            >
              <span className="tabular-nums-mono text-sm font-medium">{cell.dayNumber}</span>
              {bookedStatus && !isPast && (
                <span className="mt-0.5 text-[9px] leading-none tracking-tight">
                  {bookedStatus === 'confirmed'
                    ? 'Penuh'
                    : bookedStatus === 'pending'
                    ? 'Antre'
                    : 'Tutup'}
                </span>
              )}
              {!bookedStatus && !isPast && isToday && !isSelected && (
                <span className="mt-0.5 text-[9px] leading-none text-[#8C5E3C]">Hari ini</span>
              )}
            </button>
          );
        })}
      </div>

      {/* Explicit non-hue-only legend */}
      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#141413]/12 pt-4 text-xs text-[#5C5A55]">
        <div className="flex items-center gap-2">
          <span className="inline-block h-3.5 w-3.5 border border-[#141413]/25 bg-white rounded-[1px]" />
          <span>Tersedia</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-block h-3.5 w-3.5 border border-[#8C5E3C] bg-[#8C5E3C]/15 rounded-[1px]" />
          <span>Menunggu (Antre)</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-block h-3.5 w-3.5 border border-[#141413] bg-[#141413] rounded-[1px]" />
          <span>Terkunci (Penuh)</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-block h-3.5 w-3.5 border border-[#141413]/15 bg-[#EFECE4] rounded-[1px]" />
          <span>Tutup Studio</span>
        </div>
      </div>

      <p className="mt-3 text-[11px] leading-relaxed text-[#5C5A55]">
        Privasi klien terjaga: kalender publik hanya menampilkan status tanggal tanpa memuat identitas pemesan.
      </p>
    </div>
  );
}
