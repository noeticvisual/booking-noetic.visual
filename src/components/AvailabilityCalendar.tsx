import { motion } from 'motion/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { PublicCalendarEntry } from '../types/studio';
import {
  formatIndonesianDate,
  formatMonthYearIndonesian,
  getMonthGridDays,
  WEEKDAY_SHORT_HEADERS,
} from '../utils/dates';
import { getDateSlotSummary } from '../utils/slotUtils';
import { EDITORIAL_EASE } from './MotionPrimitives';

interface AvailabilityCalendarProps {
  year: number;
  monthIndex0: number;
  todayWib: string;
  selectedDate: string;
  entries: PublicCalendarEntry[];
  configuredSlots?: string[] | null;
  maxBookingsPerDate?: number | null;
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
  configuredSlots,
  maxBookingsPerDate,
  loading,
  onPrevMonth,
  onNextMonth,
  onSelectDate,
}: AvailabilityCalendarProps) {
  const cells = getMonthGridDays(year, monthIndex0);
  const monthLabel = formatMonthYearIndonesian(year, monthIndex0);

  return (
    <div className="border border-[#F5F5F5]/12 bg-[#141414] p-4 sm:p-5 rounded-[2px]">
      <div className="flex items-center justify-between gap-3 border-b border-[#F5F5F5]/10 pb-3.5">
        <div>
          <p className="font-mono text-[10px] tracking-[0.2em] uppercase text-[#C9A982]">
            Kalender Slot
          </p>
          <h3 className="mt-0.5 font-editorial text-2xl font-normal text-[#F5F5F5]">
            {monthLabel}
          </h3>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={onPrevMonth}
            aria-label="Bulan sebelumnya"
            className="flex h-9 w-9 items-center justify-center border border-[#F5F5F5]/16 bg-[#0D0D0D] text-[#F5F5F5] rounded-[2px] transition-colors hover:border-[#C9A982] cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </motion.button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={onNextMonth}
            aria-label="Bulan berikutnya"
            className="flex h-9 w-9 items-center justify-center border border-[#F5F5F5]/16 bg-[#0D0D0D] text-[#F5F5F5] rounded-[2px] transition-colors hover:border-[#C9A982] cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </motion.button>
        </div>
      </div>

      {/* Weekday headers */}
      <div className="mt-3 grid grid-cols-7 gap-1 text-center">
        {WEEKDAY_SHORT_HEADERS.map((day) => (
          <div
            key={day}
            className="py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-[#9A9893]"
          >
            {day}
          </div>
        ))}
      </div>

      {/* Calendar grid */}
      <div className="mt-1 grid grid-cols-7 gap-1" aria-busy={loading}>
        {cells.map((cell, idx) => {
          if (!cell.isoDate || cell.dayNumber === null) {
            return <div key={`empty-${idx}`} className="h-12 sm:h-13" aria-hidden="true" />;
          }

          const iso = cell.isoDate;
          const isPast = iso < todayWib;
          const summary = getDateSlotSummary(
            iso,
            entries,
            configuredSlots,
            maxBookingsPerDate
          );

          const isFullyUnavailable =
            isPast || summary.isFullDayBlocked || summary.densityLevel === 'full';
          const isSelected = selectedDate === iso && !isFullyUnavailable;
          const isToday = iso === todayWib;

          let cellStyle =
            'border border-[#F5F5F5]/10 bg-[#0D0D0D] text-[#F5F5F5] hover:border-[#C9A982]/70 hover:bg-[#1B1B1B] cursor-pointer';
          let dotClass = 'bg-emerald-400/80';
          let badgeText = '';
          let statusTag = `${summary.remainingCount} slot tersedia`;

          if (isPast) {
            cellStyle =
              'border border-transparent bg-transparent text-[#9A9893]/35 cursor-not-allowed';
            dotClass = '';
            statusTag = 'Sudah lewat';
          } else if (summary.isFullDayBlocked) {
            cellStyle =
              'border border-[#F5F5F5]/8 bg-[#1A1A1A] text-[#9A9893]/60 line-through cursor-not-allowed';
            dotClass = 'bg-[#9A9893]/40';
            badgeText = 'Tutup';
            statusTag = 'Tutup';
          } else if (summary.densityLevel === 'full') {
            cellStyle =
              'border border-rose-400/25 bg-rose-500/10 text-rose-200/80 cursor-not-allowed';
            dotClass = 'bg-rose-400';
            badgeText = 'Penuh';
            statusTag = 'Penuh';
          } else if (isSelected) {
            cellStyle =
              'border border-[#C9A982] bg-[#C9A982] text-[#0D0D0D] font-medium cursor-pointer';
            dotClass = 'bg-[#0D0D0D]';
            badgeText =
              summary.bookedCount > 0
                ? `${summary.bookedCount}/${summary.capacity}`
                : 'Dipilih';
            statusTag = `Dipilih (${summary.remainingCount} slot tersedia)`;
          } else if (summary.densityLevel === 'almost_full') {
            cellStyle =
              'border border-amber-400/40 bg-amber-500/10 text-amber-100 hover:border-amber-300 cursor-pointer';
            dotClass = 'bg-amber-400';
            badgeText = `${summary.bookedCount}/${summary.capacity}`;
            statusTag = `Hampir penuh (${summary.bookedCount}/${summary.capacity})`;
          } else if (summary.bookedCount > 0) {
            cellStyle =
              'border border-[#C9A982]/30 bg-[#181614] text-[#F5F5F5] hover:border-[#C9A982] cursor-pointer';
            dotClass = 'bg-[#C9A982]';
            badgeText = `${summary.bookedCount}/${summary.capacity}`;
            statusTag = `Tersedia (${summary.bookedCount}/${summary.capacity} terisi)`;
          }

          return (
            <motion.button
              key={iso}
              type="button"
              whileTap={isFullyUnavailable ? undefined : { scale: 0.94 }}
              transition={{ duration: 0.14, ease: EDITORIAL_EASE }}
              disabled={isFullyUnavailable}
              onClick={() => onSelectDate(iso)}
              aria-label={`${formatIndonesianDate(iso)} — ${statusTag}`}
              aria-pressed={isSelected}
              className={`relative flex h-12 sm:h-13 flex-col items-center justify-center rounded-[2px] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#C9A982] ${cellStyle}`}
            >
              <span className="font-mono text-xs sm:text-[13px] leading-none">
                {cell.dayNumber}
              </span>
              {!isPast && (badgeText || isToday) && (
                <span className="mt-1 flex items-center gap-1 font-mono text-[8px] sm:text-[9px] leading-none opacity-90">
                  {dotClass && !isSelected && (
                    <span className={`h-1 w-1 rounded-full ${dotClass}`} aria-hidden="true" />
                  )}
                  <span>{badgeText || 'Hari ini'}</span>
                </span>
              )}
              {!isPast && !badgeText && !isToday && (
                <span
                  className="mt-1 h-1 w-1 rounded-full bg-emerald-400/55"
                  aria-hidden="true"
                />
              )}
            </motion.button>
          );
        })}
      </div>

      {/* Minimal clear legend */}
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-[#F5F5F5]/10 pt-3.5 text-[11px] text-[#9A9893]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400/80" />
          Lega
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-[#C9A982]" />
          Sebagian terisi
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
          Hampir penuh
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
          Penuh
        </span>
      </div>
    </div>
  );
}
