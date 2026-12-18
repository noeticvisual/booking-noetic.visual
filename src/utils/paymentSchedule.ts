import type { PaymentOption, PaymentStatus } from '../types/studio';
import { parseIsoDateParts } from './dates';

export interface PaymentPolicyWindow {
  daysUntilEvent: number | null;
  minOption: PaymentOption;
  allowedOptions: PaymentOption[];
  ruleSummary: string;
}

export interface PaymentAmounts {
  packagePriceIdr: number;
  paymentOption: PaymentOption;
  dpPercentage: number;
  dpAmountIdr: number;
  remainingAmountIdr: number;
}

export const PAYMENT_OPTION_PERCENT: Record<PaymentOption, number> = {
  dp_30: 30,
  dp_50: 50,
  full: 100,
};

export const PAYMENT_OPTION_LABELS: Record<PaymentOption, string> = {
  dp_30: 'DP 30%',
  dp_50: 'DP 50%',
  full: 'Lunas (100%)',
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  unpaid: 'Belum Upload Bukti',
  waiting_verification: 'Menunggu Verifikasi DP',
  dp_paid: 'DP Terverifikasi',
  paid_in_full: 'Lunas Terverifikasi',
};

export function calculateDaysUntilEvent(bookingDate: string, todayWib: string): number | null {
  const target = parseIsoDateParts(bookingDate);
  const today = parseIsoDateParts(todayWib);
  if (!target || !today) return null;

  const targetUtc = Date.UTC(target.year, target.month - 1, target.day);
  const todayUtc = Date.UTC(today.year, today.month - 1, today.day);
  return Math.round((targetUtc - todayUtc) / (24 * 60 * 60 * 1000));
}

export function getAllowedPaymentOptions(
  bookingDate: string,
  todayWib: string
): PaymentPolicyWindow {
  const days = calculateDaysUntilEvent(bookingDate, todayWib);
  if (days === null) {
    return {
      daysUntilEvent: null,
      minOption: 'dp_30',
      allowedOptions: ['dp_30', 'dp_50', 'full'],
      ruleSummary:
        'Pilih tanggal sesi foto terlebih dahulu. Ketentuan DP: >30 hari minimal 30%, 4–30 hari minimal 50%, H-3 ke bawah wajib lunas 100%.',
    };
  }

  if (days <= 3) {
    return {
      daysUntilEvent: days,
      minOption: 'full',
      allowedOptions: ['full'],
      ruleSummary:
        days < 0
          ? 'Tanggal telah lewat.'
          : `Acara berjarak H-${days} (maksimal H-3 sebelum sesi). Wajib pelunasan penuh 100%.`,
    };
  }

  if (days <= 30) {
    return {
      daysUntilEvent: days,
      minOption: 'dp_50',
      allowedOptions: ['dp_50', 'full'],
      ruleSummary: `Acara berjarak H-${days} (rentang 4–30 hari / jelang 2 minggu). Minimal DP 50% atau bayar lunas 100%.`,
    };
  }

  return {
    daysUntilEvent: days,
    minOption: 'dp_30',
    allowedOptions: ['dp_30', 'dp_50', 'full'],
    ruleSummary: `Acara berjarak H-${days} (lebih dari 30 hari). Dapat memilih DP 30%, DP 50%, atau Lunas 100%.`,
  };
}

export function resolvePaymentOptionForDate(
  requested: PaymentOption | undefined,
  bookingDate: string,
  todayWib: string
): PaymentOption {
  const policy = getAllowedPaymentOptions(bookingDate, todayWib);
  if (requested && policy.allowedOptions.includes(requested)) {
    return requested;
  }
  return policy.minOption;
}

export function isPaymentOptionAllowedForDate(
  option: PaymentOption,
  bookingDate: string,
  todayWib: string
): boolean {
  const policy = getAllowedPaymentOptions(bookingDate, todayWib);
  return policy.allowedOptions.includes(option);
}

export function calculatePaymentAmounts(
  packagePriceIdr: number,
  option: PaymentOption
): PaymentAmounts {
  const safePrice = Number.isFinite(packagePriceIdr) ? Math.max(0, Math.round(packagePriceIdr)) : 0;
  const dpPercentage = PAYMENT_OPTION_PERCENT[option] ?? 30;
  const dpAmountIdr =
    option === 'full' ? safePrice : Math.round((safePrice * dpPercentage) / 100);
  const remainingAmountIdr = Math.max(0, safePrice - dpAmountIdr);

  return {
    packagePriceIdr: safePrice,
    paymentOption: option,
    dpPercentage,
    dpAmountIdr,
    remainingAmountIdr,
  };
}

export function getPaymentOptionLabel(option?: PaymentOption | string): string {
  if (option === 'dp_50') return PAYMENT_OPTION_LABELS.dp_50;
  if (option === 'full') return PAYMENT_OPTION_LABELS.full;
  return PAYMENT_OPTION_LABELS.dp_30;
}

export function getPaymentStatusLabel(status?: PaymentStatus | string): string {
  if (status === 'waiting_verification') return PAYMENT_STATUS_LABELS.waiting_verification;
  if (status === 'dp_paid') return PAYMENT_STATUS_LABELS.dp_paid;
  if (status === 'paid_in_full') return PAYMENT_STATUS_LABELS.paid_in_full;
  return PAYMENT_STATUS_LABELS.unpaid;
}
