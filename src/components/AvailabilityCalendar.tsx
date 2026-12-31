import { motion, AnimatePresence } from 'motion/react';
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
  const monthKey = `${year}-${monthIndex0}`;

  return (
    <div className="border border-[#141312]/10 bg-[#FFFFFF] p-4 sm:p-6 rounded-[4px] shadow-[0_14px_38px_-30px_rgba(20,19,18,0.18)]">
      <div className="flex items-center justify-between gap-3 border-b border-[#141312]/10 pb-4">
        <div>
          <p className="font-mono text-[10px] tracking-[0.2em] uppercase text-[#8C683D]">
            Kalender Slot
          </p>
          <h3 className="mt-0.5 font-editorial text-2xl font-normal text-[#141312]">
            {monthLabel}
          </h3>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={onPrevMonth}
            aria-label="Bulan sebelumnya"
            className="flex h-9 w-9 items-center justify-center border border-[#141312]/14 bg-[#F8F7F4] text-[#141312] rounded-[2px] transition-colors hover:border-[#141312] hover:bg-[#FFFFFF] cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </motion.button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={onNextMonth}
            aria-label="Bulan berikutnya"
            className="flex h-9 w-9 items-center justify-center border border-[#141312]/14 bg-[#F8F7F4] text-[#141312] rounded-[2px] transition-colors hover:border-[#141312] hover:bg-[#FFFFFF] cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </motion.button>
        </div>
      </div>

      {/* Weekday headers */}
      <div className="mt-3.5 grid grid-cols-7 gap-1 text-center">
        {WEEKDAY_SHORT_HEADERS.map((day) => (
          <div
            key={day}
            className="py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-[#5F5B54]"
          >
            {day}
          </div>
        ))}
      </div>

      {/* Animated Calendar grid */}
      <AnimatePresence mode="wait">
        <motion.div
          key={monthKey}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.22, ease: EDITORIAL_EASE }}
          className="mt-1.5 grid grid-cols-7 gap-1.5"
          aria-busy={loading}
        >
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
              'border border-[#141312]/10 bg-[#FFFFFF] text-[#141312] hover:border-[#8C683D] hover:bg-[#F8F7F4] cursor-pointer';
            let dotClass = 'bg-emerald-600/80';
            let badgeText = '';
            let statusTag = `${summary.remainingCount} slot tersedia`;

            if (isPast) {
              cellStyle =
                'border border-transparent bg-transparent text-[#141312]/25 cursor-not-allowed';
              dotClass = '';
              statusTag = 'Sudah lewat';
            } else if (summary.isFullDayBlocked) {
              cellStyle =
                'border border-[#141312]/8 bg-[#F4F2ED] text-[#5F5B54]/65 line-through cursor-not-allowed';
              dotClass = 'bg-[#5F5B54]/45';
              badgeText = 'Tutup';
              statusTag = 'Tutup';
            } else if (summary.densityLevel === 'full') {
              cellStyle =
                'border border-rose-300 bg-rose-50 text-rose-800 cursor-not-allowed';
              dotClass = 'bg-rose-600';
              badgeText = 'Penuh';
              statusTag = 'Penuh';
            } else if (isSelected) {
              cellStyle =
                'border border-[#141312] bg-[#141312] text-[#FFFFFF] font-medium cursor-pointer shadow-sm';
              dotClass = 'bg-[#DFC39F]';
              badgeText =
                summary.bookedCount > 0
                  ? `${summary.bookedCount}/${summary.capacity}`
                  : 'Dipilih';
              statusTag = `Dipilih (${summary.remainingCount} slot tersedia)`;
            } else if (summary.densityLevel === 'almost_full') {
              cellStyle =
                'border border-amber-400/70 bg-amber-50 text-amber-900 hover:border-amber-600 cursor-pointer';
              dotClass = 'bg-amber-600';
              badgeText = `${summary.bookedCount}/${summary.capacity}`;
              statusTag = `Hampir penuh (${summary.bookedCount}/${summary.capacity})`;
            } else if (summary.bookedCount > 0) {
              cellStyle =
                'border border-[#8C683D]/40 bg-[#FBF7F2] text-[#141312] hover:border-[#8C683D] cursor-pointer';
              dotClass = 'bg-[#8C683D]';
              badgeText = `${summary.bookedCount}/${summary.capacity}`;
              statusTag = `Tersedia (${summary.bookedCount}/${summary.capacity} terisi)`;
            }

            return (
              <motion.button
                key={iso}
                type="button"
                whileTap={isFullyUnavailable ? undefined : { scale: 0.93 }}
                transition={{ duration: 0.14, ease: EDITORIAL_EASE }}
                disabled={isFullyUnavailable}
                onClick={() => onSelectDate(iso)}
                aria-label={`${formatIndonesianDate(iso)} — ${statusTag}`}
                aria-pressed={isSelected}
                className={`relative flex h-12 sm:h-13 flex-col items-center justify-center rounded-[2px] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#8C683D] ${cellStyle}`}
              >
                <span className="font-mono text-xs sm:text-[13px] leading-none tabular-nums">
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
                    className="mt-1 h-1 w-1 rounded-full bg-emerald-600/55"
                    aria-hidden="true"
                  />
                )}
              </motion.button>
            );
          })}
        </motion.div>
      </AnimatePresence>

      {/* Clear legend */}
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-[#141312]/10 pt-3.5 text-[11px] text-[#5F5B54]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
          Lega
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-[#8C683D]" />
          Sebagian terisi
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-600" />
          Hampir penuh
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-rose-600" />
          Penuh
        </span>
      </div>
    </div>
  );
}
