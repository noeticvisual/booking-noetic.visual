export const DEFAULT_TIME_SLOTS: string[] = [
  '08:00',
  '10:00',
  '13:00',
  '15:00',
  '17:00',
];

export const DEFAULT_MAX_BOOKINGS_PER_DATE = 5;
export const FULL_DAY_SLOT_KEY = 'FULL_DAY';

export type DateDensityLevel = 'empty' | 'available' | 'almost_full' | 'full' | 'blocked';

export interface SlotStatusItem {
  slotKey: string;
  label: string;
  status: 'available' | 'pending' | 'confirmed' | 'blocked';
}

export interface DateSlotSummary {
  date: string;
  bookedCount: number;
  capacity: number;
  remainingCount: number;
  isFullDayBlocked: boolean;
  densityLevel: DateDensityLevel;
  slots: SlotStatusItem[];
  bookedSlotKeys: string[];
  blockedSlotKeys: string[];
  hasPendingOnly: boolean;
}

export function normalizeSlotTimeKey(raw?: string | null): string {
  const clean = (raw ?? '').trim();
  if (!clean) return '09:00';
  const lower = clean.toLowerCase();
  if (
    lower.includes('full day') ||
    lower.includes('seharian') ||
    lower === 'full_day' ||
    lower === 'all_day'
  ) {
    return FULL_DAY_SLOT_KEY;
  }

  const timeMatch = clean.match(/(\d{1,2})[:.](\d{2})/);
  if (timeMatch) {
    const h = Math.min(23, Math.max(0, Number(timeMatch[1])));
    const m = Math.min(59, Math.max(0, Number(timeMatch[2])));
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  const hourOnly = clean.match(/^(\d{1,2})$/);
  if (hourOnly) {
    const h = Math.min(23, Math.max(0, Number(hourOnly[1])));
    return `${String(h).padStart(2, '0')}:00`;
  }

  return clean.toUpperCase().slice(0, 16);
}

export function formatSlotLabel(slotKey: string): string {
  if (slotKey === FULL_DAY_SLOT_KEY) return 'Seharian Penuh';
  if (/^\d{2}:\d{2}$/.test(slotKey)) return `${slotKey} WIB`;
  return slotKey;
}

export function sanitizeConfiguredSlots(rawSlots?: string[] | null): string[] {
  const source = Array.isArray(rawSlots) && rawSlots.length > 0 ? rawSlots : DEFAULT_TIME_SLOTS;
  const unique = new Set<string>();
  for (const raw of source) {
    const normalized = normalizeSlotTimeKey(raw);
    if (normalized && normalized !== FULL_DAY_SLOT_KEY) {
      unique.add(normalized);
    }
  }
  const sorted = Array.from(unique).sort((a, b) => a.localeCompare(b));
  return sorted.length > 0 ? sorted : [...DEFAULT_TIME_SLOTS];
}

export function getDateSlotSummary(
  dateIso: string,
  entries: Array<{
    booking_date: string;
    status: 'pending' | 'confirmed' | 'blocked';
    session_time?: string;
    slot_time_key?: string;
  }>,
  configuredSlots?: string[] | null,
  maxBookingsPerDate?: number | null
): DateSlotSummary {
  const slotsList = sanitizeConfiguredSlots(configuredSlots);
  const capacity = Math.max(
    slotsList.length,
    Number.isFinite(maxBookingsPerDate) && (maxBookingsPerDate ?? 0) > 0
      ? Math.floor(maxBookingsPerDate as number)
      : DEFAULT_MAX_BOOKINGS_PER_DATE
  );

  const dayEntries = entries.filter((e) => e.booking_date === dateIso);
  const slotStatusMap = new Map<string, 'pending' | 'confirmed' | 'blocked'>();
  let isFullDayBlocked = false;

  for (const entry of dayEntries) {
    const key = normalizeSlotTimeKey(entry.slot_time_key || entry.session_time);
    if (entry.status === 'blocked' && key === FULL_DAY_SLOT_KEY) {
      isFullDayBlocked = true;
      continue;
    }
    if (key === FULL_DAY_SLOT_KEY) {
      // Legacy full-day confirmed/pending booking without specific time occupies full day
      isFullDayBlocked = true;
      continue;
    }
    const existing = slotStatusMap.get(key);
    if (
      !existing ||
      entry.status === 'blocked' ||
      (entry.status === 'confirmed' && existing === 'pending')
    ) {
      slotStatusMap.set(key, entry.status);
    }
  }

  // Merge configured slots with any custom occupied slot keys so admin/client always see them
  const allSlotKeys = Array.from(
    new Set([...slotsList, ...Array.from(slotStatusMap.keys())])
  ).sort((a, b) => a.localeCompare(b));

  const slots: SlotStatusItem[] = allSlotKeys.map((slotKey) => {
    const status = isFullDayBlocked ? 'blocked' : slotStatusMap.get(slotKey) ?? 'available';
    return {
      slotKey,
      label: formatSlotLabel(slotKey),
      status,
    };
  });

  const bookedSlotKeys = Array.from(slotStatusMap.entries())
    .filter(([, st]) => st === 'pending' || st === 'confirmed')
    .map(([k]) => k);
  const blockedSlotKeys = Array.from(slotStatusMap.entries())
    .filter(([, st]) => st === 'blocked')
    .map(([k]) => k);

  const occupiedCount = isFullDayBlocked
    ? capacity
    : slotStatusMap.size;
  const effectiveCapacity = Math.max(capacity, slotsList.length);
  const remainingCount = isFullDayBlocked
    ? 0
    : Math.max(0, effectiveCapacity - occupiedCount);

  let densityLevel: DateDensityLevel = 'empty';
  if (isFullDayBlocked) {
    densityLevel = 'blocked';
  } else if (occupiedCount >= effectiveCapacity) {
    densityLevel = 'full';
  } else if (occupiedCount > 0 && remainingCount <= 2) {
    densityLevel = 'almost_full';
  } else if (occupiedCount > 0) {
    densityLevel = 'available';
  }

  const hasPendingOnly =
    dayEntries.length > 0 &&
    !isFullDayBlocked &&
    dayEntries.every((e) => e.status === 'pending');

  return {
    date: dateIso,
    bookedCount: occupiedCount,
    capacity: effectiveCapacity,
    remainingCount,
    isFullDayBlocked,
    densityLevel,
    slots,
    bookedSlotKeys,
    blockedSlotKeys,
    hasPendingOnly,
  };
}

export function isSlotConflicting(
  dateIso: string,
  sessionTimeOrKey: string,
  entries: Array<{
    booking_date: string;
    status: 'pending' | 'confirmed' | 'blocked';
    session_time?: string;
    slot_time_key?: string;
  }>
): boolean {
  const targetKey = normalizeSlotTimeKey(sessionTimeOrKey);
  const dayEntries = entries.filter((e) => e.booking_date === dateIso);
  for (const entry of dayEntries) {
    const entryKey = normalizeSlotTimeKey(entry.slot_time_key || entry.session_time);
    if (entryKey === FULL_DAY_SLOT_KEY) return true;
    if (targetKey === FULL_DAY_SLOT_KEY) return true;
    if (entryKey === targetKey) return true;
  }
  return false;
}
