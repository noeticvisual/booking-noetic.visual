import type {
  BookingRecord,
  PaymentHistoryEntry,
  PaymentMethod,
  PaymentStatus,
  PhotographyPackage,
} from '../types/studio';
import { addDaysToIsoDate, formatIndonesianDate, parseIsoDateParts } from './dates';
import { findMatchingPackageForBooking } from './invoiceUtils';

export type FinancePeriodPreset = 'weekly' | 'monthly' | 'yearly' | 'custom';
export type SimplePaymentFilter = 'all' | 'belum_dp' | 'dp_masuk' | 'lunas';

export interface FinanceDateRange {
  start: string;
  end: string;
  label: string;
}

export interface FinanceClientRow {
  booking: BookingRecord;
  date: string;
  time: string;
  clientName: string;
  category: string;
  packageName: string;
  totalPriceIdr: number;
  paidAmountIdr: number;
  dpAmountIdr: number;
  remainingAmountIdr: number;
  paymentMethod: PaymentMethod | string;
  paymentStatus: PaymentStatus;
  simpleStatus: 'belum_dp' | 'dp_masuk' | 'lunas';
  simpleStatusLabel: string;
  history: PaymentHistoryEntry[];
}

export interface FinanceSummary {
  netIncomeIdr: number;
  totalReceivablesIdr: number;
  totalContractIdr: number;
  scheduledClientsCount: number;
  averageProjectValueIdr: number;
  paidCount: number;
  dpCount: number;
  unpaidCount: number;
}

export interface IncomeTrendPoint {
  key: string;
  label: string;
  pemasukan: number;
  piutang: number;
  klien: number;
}

export interface CategoryRevenuePoint {
  category: string;
  shortLabel: string;
  revenue: number;
  contractValue: number;
  clients: number;
}

const MONTH_SHORT_ID = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
];

export function getFinanceDateRange(
  preset: FinancePeriodPreset,
  todayWib: string,
  customStart?: string,
  customEnd?: string
): FinanceDateRange {
  const parts = parseIsoDateParts(todayWib) ?? { year: 2026, month: 12, day: 1 };

  if (preset === 'weekly') {
    const start = addDaysToIsoDate(todayWib, -6);
    return {
      start,
      end: todayWib,
      label: `7 Hari Terakhir (${formatIndonesianDate(start, false)} – ${formatIndonesianDate(todayWib, false)})`,
    };
  }

  if (preset === 'monthly') {
    const start = `${parts.year}-${String(parts.month).padStart(2, '0')}-01`;
    const lastDay = new Date(Date.UTC(parts.year, parts.month, 0)).getUTCDate();
    const end = `${parts.year}-${String(parts.month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
    return {
      start,
      end,
      label: `${MONTH_SHORT_ID[parts.month - 1]} ${parts.year}`,
    };
  }

  if (preset === 'yearly') {
    return {
      start: `${parts.year}-01-01`,
      end: `${parts.year}-12-31`,
      label: `Tahun ${parts.year}`,
    };
  }

  const validStart = customStart && parseIsoDateParts(customStart) ? customStart : addDaysToIsoDate(todayWib, -29);
  const validEnd = customEnd && parseIsoDateParts(customEnd) ? customEnd : todayWib;
  if (validStart <= validEnd) {
    return {
      start: validStart,
      end: validEnd,
      label: `${formatIndonesianDate(validStart, false)} – ${formatIndonesianDate(validEnd, false)}`,
    };
  }
  return {
    start: validEnd,
    end: validStart,
    label: `${formatIndonesianDate(validEnd, false)} – ${formatIndonesianDate(validStart, false)}`,
  };
}

export function deriveSubBrandCategory(rawCategory: string, packageName: string): string {
  const lowerCat = `${rawCategory} ${packageName}`.toLowerCase();
  if (lowerCat.includes('graduation') || lowerCat.includes('wisuda') || lowerCat.includes('nv.grads')) {
    return 'Graduation (nv.grads)';
  }
  if (lowerCat.includes('candid')) {
    return 'Candid Wedding (storynv)';
  }
  if (lowerCat.includes('prewed')) {
    return 'Prewedding (storynv)';
  }
  if (lowerCat.includes('wedding')) {
    return 'Wedding (storynv)';
  }
  if (lowerCat.includes('couple')) {
    return 'Couple Session';
  }
  if (lowerCat.includes('self potret') || lowerCat.includes('self portrait')) {
    return 'Self Potret';
  }
  if (lowerCat.includes('event') || lowerCat.includes('grup') || lowerCat.includes('group')) {
    return 'Event / Grup';
  }
  if (lowerCat.includes('produk') || lowerCat.includes('building') || lowerCat.includes('architect')) {
    return 'Produk & Building';
  }
  if (lowerCat.includes('edit')) {
    return 'Editing Services';
  }
  return rawCategory || 'Lainnya';
}

export function deriveBookingFinance(
  booking: BookingRecord,
  packages: PhotographyPackage[]
): FinanceClientRow {
  const matchedPkg = findMatchingPackageForBooking(booking, packages);
  const totalPriceIdr = Math.max(
    0,
    Math.round(
      (booking.package_price_idr ?? 0) > 0
        ? booking.package_price_idr ?? 0
        : matchedPkg?.price_idr ?? 0
    )
  );

  const paymentStatus: PaymentStatus = booking.payment_status ?? 'unpaid';
  const expectedDp = Math.max(
    0,
    Math.round(
      (booking.dp_amount_idr ?? 0) > 0
        ? booking.dp_amount_idr ?? 0
        : Math.round(totalPriceIdr * ((booking.dp_percentage ?? 30) / 100))
    )
  );

  let paidAmountIdr = 0;
  if (typeof booking.paid_amount_idr === 'number' && booking.paid_amount_idr > 0) {
    paidAmountIdr = Math.min(
      totalPriceIdr > 0 ? totalPriceIdr : booking.paid_amount_idr,
      Math.round(booking.paid_amount_idr)
    );
  } else if (paymentStatus === 'paid_in_full') {
    paidAmountIdr = totalPriceIdr > 0 ? totalPriceIdr : expectedDp;
  } else if (paymentStatus === 'dp_paid') {
    paidAmountIdr = Math.min(totalPriceIdr > 0 ? totalPriceIdr : expectedDp, expectedDp);
  }

  const remainingAmountIdr = Math.max(0, totalPriceIdr - paidAmountIdr);

  let simpleStatus: FinanceClientRow['simpleStatus'] = 'belum_dp';
  let simpleStatusLabel = 'Belum DP';
  if (paymentStatus === 'paid_in_full' || (totalPriceIdr > 0 && remainingAmountIdr === 0 && paidAmountIdr > 0)) {
    simpleStatus = 'lunas';
    simpleStatusLabel = 'Lunas';
  } else if (paymentStatus === 'dp_paid' || paidAmountIdr > 0) {
    simpleStatus = 'dp_masuk';
    simpleStatusLabel = 'DP Masuk';
  } else if (paymentStatus === 'waiting_verification') {
    simpleStatus = 'belum_dp';
    simpleStatusLabel = 'Verifikasi DP';
  }

  const rawCategory = matchedPkg?.category ?? booking.package_name.split('—')[0]?.trim() ?? 'Lainnya';
  const category = deriveSubBrandCategory(rawCategory, booking.package_name);
  const paymentMethod = booking.payment_method?.trim() || 'Bank Nagari';
  const history = Array.isArray(booking.payment_history) ? booking.payment_history : [];

  return {
    booking,
    date: booking.booking_date,
    time: booking.session_time || '09:00 WIB',
    clientName: booking.partner_or_brand
      ? `${booking.client_name} & ${booking.partner_or_brand}`
      : booking.client_name,
    category,
    packageName: booking.package_name,
    totalPriceIdr,
    paidAmountIdr,
    dpAmountIdr: expectedDp,
    remainingAmountIdr,
    paymentMethod,
    paymentStatus,
    simpleStatus,
    simpleStatusLabel,
    history,
  };
}

export function buildFinanceRows(
  bookings: BookingRecord[],
  packages: PhotographyPackage[],
  range?: FinanceDateRange
): FinanceClientRow[] {
  return bookings
    .filter((b) => b.status !== 'blocked' && b.status !== 'cancelled')
    .filter((b) => {
      if (!range) return true;
      return b.booking_date >= range.start && b.booking_date <= range.end;
    })
    .map((b) => deriveBookingFinance(b, packages))
    .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
}

export function computeFinanceSummary(rows: FinanceClientRow[]): FinanceSummary {
  let netIncomeIdr = 0;
  let totalReceivablesIdr = 0;
  let totalContractIdr = 0;
  let paidCount = 0;
  let dpCount = 0;
  let unpaidCount = 0;

  for (const row of rows) {
    netIncomeIdr += row.paidAmountIdr;
    totalReceivablesIdr += row.remainingAmountIdr;
    totalContractIdr += row.totalPriceIdr;
    if (row.simpleStatus === 'lunas') paidCount += 1;
    else if (row.simpleStatus === 'dp_masuk') dpCount += 1;
    else unpaidCount += 1;
  }

  const scheduledClientsCount = rows.length;
  const averageProjectValueIdr =
    scheduledClientsCount > 0 ? Math.round(totalContractIdr / scheduledClientsCount) : 0;

  return {
    netIncomeIdr,
    totalReceivablesIdr,
    totalContractIdr,
    scheduledClientsCount,
    averageProjectValueIdr,
    paidCount,
    dpCount,
    unpaidCount,
  };
}

export function buildIncomeTrendSeries(
  rows: FinanceClientRow[],
  range: FinanceDateRange,
  preset: FinancePeriodPreset
): IncomeTrendPoint[] {
  if (preset === 'yearly') {
    const startParts = parseIsoDateParts(range.start) ?? { year: 2026, month: 1, day: 1 };
    const buckets: IncomeTrendPoint[] = MONTH_SHORT_ID.map((m, idx) => ({
      key: `${startParts.year}-${String(idx + 1).padStart(2, '0')}`,
      label: m,
      pemasukan: 0,
      piutang: 0,
      klien: 0,
    }));
    for (const row of rows) {
      const p = parseIsoDateParts(row.date);
      if (!p) continue;
      const bucket = buckets[p.month - 1];
      if (!bucket) continue;
      bucket.pemasukan += row.paidAmountIdr;
      bucket.piutang += row.remainingAmountIdr;
      bucket.klien += 1;
    }
    return buckets;
  }

  if (preset === 'monthly') {
    const buckets: IncomeTrendPoint[] = [1, 2, 3, 4, 5].map((w) => ({
      key: `M${w}`,
      label: `Mgg ${w}`,
      pemasukan: 0,
      piutang: 0,
      klien: 0,
    }));
    for (const row of rows) {
      const p = parseIsoDateParts(row.date);
      if (!p) continue;
      const weekIdx = Math.min(4, Math.floor((p.day - 1) / 7));
      buckets[weekIdx].pemasukan += row.paidAmountIdr;
      buckets[weekIdx].piutang += row.remainingAmountIdr;
      buckets[weekIdx].klien += 1;
    }
    return buckets;
  }

  // Weekly or Custom: daily buckets up to 31 days; otherwise grouped by month
  const startP = parseIsoDateParts(range.start);
  const endP = parseIsoDateParts(range.end);
  if (!startP || !endP) return [];

  const diffDays =
    Math.round(
      (Date.UTC(endP.year, endP.month - 1, endP.day) -
        Date.UTC(startP.year, startP.month - 1, startP.day)) /
        (24 * 60 * 60 * 1000)
    ) + 1;

  if (diffDays > 45) {
    const map = new Map<string, IncomeTrendPoint>();
    for (const row of rows) {
      const p = parseIsoDateParts(row.date);
      if (!p) continue;
      const key = `${p.year}-${String(p.month).padStart(2, '0')}`;
      const existing = map.get(key) ?? {
        key,
        label: `${MONTH_SHORT_ID[p.month - 1]} ${String(p.year).slice(2)}`,
        pemasukan: 0,
        piutang: 0,
        klien: 0,
      };
      existing.pemasukan += row.paidAmountIdr;
      existing.piutang += row.remainingAmountIdr;
      existing.klien += 1;
      map.set(key, existing);
    }
    return Array.from(map.values()).sort((a, b) => a.key.localeCompare(b.key));
  }

  const buckets = new Map<string, IncomeTrendPoint>();
  const cappedDays = Math.min(Math.max(1, diffDays), 31);
  for (let i = 0; i < cappedDays; i += 1) {
    const iso = addDaysToIsoDate(range.start, i);
    const p = parseIsoDateParts(iso);
    const label = p ? `${p.day} ${MONTH_SHORT_ID[p.month - 1]}` : iso;
    buckets.set(iso, { key: iso, label, pemasukan: 0, piutang: 0, klien: 0 });
  }
  for (const row of rows) {
    const bucket = buckets.get(row.date);
    if (!bucket) continue;
    bucket.pemasukan += row.paidAmountIdr;
    bucket.piutang += row.remainingAmountIdr;
    bucket.klien += 1;
  }
  return Array.from(buckets.values());
}

export function buildCategoryRevenueSeries(rows: FinanceClientRow[]): CategoryRevenuePoint[] {
  const map = new Map<string, CategoryRevenuePoint>();
  for (const row of rows) {
    const existing = map.get(row.category) ?? {
      category: row.category,
      shortLabel: row.category.replace(/\s*\([^)]+\)/g, '').slice(0, 16),
      revenue: 0,
      contractValue: 0,
      clients: 0,
    };
    existing.revenue += row.paidAmountIdr;
    existing.contractValue += row.totalPriceIdr;
    existing.clients += 1;
    map.set(row.category, existing);
  }
  return Array.from(map.values()).sort(
    (a, b) => b.revenue - a.revenue || b.contractValue - a.contractValue
  );
}

export function buildQuickPaymentPatch(
  row: FinanceClientRow,
  target: {
    status: 'belum_dp' | 'dp_masuk' | 'lunas';
    method: PaymentMethod;
    amountPaidIdr?: number;
    note?: string;
  },
  nowIso = new Date().toISOString()
): {
  payment_status: PaymentStatus;
  payment_method: PaymentMethod;
  paid_amount_idr: number;
  dp_amount_idr: number;
  remaining_amount_idr: number;
  package_price_idr: number;
  payment_history: PaymentHistoryEntry[];
  settled_at: string | null;
} {
  const total = Math.max(0, row.totalPriceIdr);
  const minDp = total > 0 ? Math.max(row.dpAmountIdr, Math.round(total * 0.3)) : row.dpAmountIdr;

  let nextPaid = 0;
  let nextStatus: PaymentStatus = 'unpaid';
  let settledAt: string | null = null;

  if (target.status === 'lunas') {
    nextPaid = total > 0 ? total : Math.max(row.paidAmountIdr, minDp);
    nextStatus = 'paid_in_full';
    settledAt = nowIso;
  } else if (target.status === 'dp_masuk') {
    const requested =
      typeof target.amountPaidIdr === 'number' && Number.isFinite(target.amountPaidIdr)
        ? Math.round(target.amountPaidIdr)
        : minDp;
    nextPaid = Math.max(0, total > 0 ? Math.min(total, requested) : requested);
    if (total > 0 && nextPaid >= total) {
      nextStatus = 'paid_in_full';
      settledAt = nowIso;
    } else {
      nextStatus = 'dp_paid';
    }
  } else {
    nextPaid = 0;
    nextStatus = 'unpaid';
  }

  const nextRemaining = Math.max(0, total - nextPaid);
  const delta = nextPaid - row.paidAmountIdr;
  const history: PaymentHistoryEntry[] = [...row.history];
  if (delta > 0 || (target.status !== 'belum_dp' && row.history.length === 0 && nextPaid > 0)) {
    history.push({
      amount_idr: delta > 0 ? delta : nextPaid,
      method: target.method,
      note:
        target.note?.trim() ||
        (nextStatus === 'paid_in_full' ? 'Pelunasan' : 'Pencatatan DP'),
      recorded_at: nowIso,
    });
  }

  return {
    payment_status: nextStatus,
    payment_method: target.method,
    paid_amount_idr: nextPaid,
    dp_amount_idr: target.status === 'dp_masuk' ? nextPaid : row.dpAmountIdr,
    remaining_amount_idr: nextRemaining,
    package_price_idr: total,
    payment_history: history,
    settled_at: settledAt,
  };
}

export function formatCompactIdr(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) {
    const jt = value / 1_000_000;
    return `${jt % 1 === 0 ? jt.toFixed(0) : jt.toFixed(1)} jt`;
  }
  if (abs >= 1_000) {
    return `${Math.round(value / 1_000)} rb`;
  }
  return String(Math.round(value));
}
