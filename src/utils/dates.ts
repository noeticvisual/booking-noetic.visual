const INDONESIAN_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const INDONESIAN_WEEKDAYS = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
];

export const WEEKDAY_SHORT_HEADERS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/**
 * Returns today's calendar date in Asia/Jakarta (WIB, UTC+7) as pure YYYY-MM-DD.
 * Avoids Date.toISOString() local-to-UTC backward day-shift bugs.
 */
export function getTodayWibDateString(now: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const parts = formatter.formatToParts(now);
  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

export function formatDatePartsToIso(year: number, monthIndex0: number, day: number): string {
  return `${year}-${pad2(monthIndex0 + 1)}-${pad2(day)}`;
}

export function parseIsoDateParts(
  isoDate: string
): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

export function addDaysToIsoDate(isoDate: string, offsetDays: number): string {
  const parts = parseIsoDateParts(isoDate);
  if (!parts) return isoDate;
  const dt = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + offsetDays));
  return formatDatePartsToIso(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate());
}

export function getDaysInMonth(year: number, monthIndex0: number): number {
  return new Date(Date.UTC(year, monthIndex0 + 1, 0)).getUTCDate();
}

export function getFirstWeekdayOfMonth(year: number, monthIndex0: number): number {
  return new Date(Date.UTC(year, monthIndex0, 1)).getUTCDay();
}

export interface CalendarCell {
  isoDate: string | null;
  dayNumber: number | null;
}

export function getMonthGridDays(year: number, monthIndex0: number): CalendarCell[] {
  const firstWeekday = getFirstWeekdayOfMonth(year, monthIndex0);
  const totalDays = getDaysInMonth(year, monthIndex0);
  const cells: CalendarCell[] = [];

  for (let i = 0; i < firstWeekday; i++) {
    cells.push({ isoDate: null, dayNumber: null });
  }
  for (let day = 1; day <= totalDays; day++) {
    cells.push({
      isoDate: formatDatePartsToIso(year, monthIndex0, day),
      dayNumber: day,
    });
  }
  while (cells.length % 7 !== 0) {
    cells.push({ isoDate: null, dayNumber: null });
  }
  return cells;
}

export function getMonthRange(year: number, monthIndex0: number): { start: string; end: string } {
  const totalDays = getDaysInMonth(year, monthIndex0);
  return {
    start: formatDatePartsToIso(year, monthIndex0, 1),
    end: formatDatePartsToIso(year, monthIndex0, totalDays),
  };
}

export function formatMonthYearIndonesian(year: number, monthIndex0: number): string {
  const monthName = INDONESIAN_MONTHS[monthIndex0] ?? '';
  return `${monthName} ${year}`;
}

export function formatIndonesianDate(isoDate: string, includeWeekday = true): string {
  const parts = parseIsoDateParts(isoDate);
  if (!parts) return isoDate;
  const dt = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
  const monthName = INDONESIAN_MONTHS[parts.month - 1] ?? '';
  const dateText = `${parts.day} ${monthName} ${parts.year}`;
  if (!includeWeekday) return dateText;
  const weekday = INDONESIAN_WEEKDAYS[dt.getUTCDay()] ?? '';
  return `${weekday}, ${dateText}`;
}

export function formatIdrCurrency(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  return `Rp ${safe.toLocaleString('id-ID')}`;
}
