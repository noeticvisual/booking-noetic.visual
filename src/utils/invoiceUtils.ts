import type { BookingRecord, PhotographyPackage } from '../types/studio';
import { formatIndonesianDate, parseIsoDateParts } from './dates';

export type InvoiceStatus = 'PAID' | 'UNPAID';
export type InvoiceCurrency = 'IDR' | 'USD';

export interface InvoiceLineItem {
  id: number;
  paket: string;
  harga: number;
  dp: number;
}

export interface InvoiceParty {
  name: string;
  address: string;
  email: string;
  phone: string;
}

export interface InvoiceCustomerOption extends InvoiceParty {
  id: string;
  source?: 'booking' | 'saved' | 'preset';
  bookingId?: string;
}

export interface InvoiceTotals {
  totalHarga: number;
  totalDp: number;
  totalSisa: number;
}

export function buildDefaultInvoiceNotes(bank?: {
  bank_name?: string;
  bank_account_number?: string;
  bank_account_holder?: string;
}): string {
  const bankName = bank?.bank_name?.trim() || 'Bank Nagari';
  const accountNo = bank?.bank_account_number?.trim() || '03030210022066';
  const accountHolder = bank?.bank_account_holder?.trim() || 'Habibullah';
  return (
    'Instruksi Pembayaran & Ketentuan:\n' +
    `1. Transfer hanya melalui ${bankName} ${accountNo} a/n ${accountHolder}.\n` +
    '2. Uang Muka (DP): >30 hari min. 30%, 4–30 hari min. 50%, H-3 wajib Lunas 100%.\n' +
    '3. Uang Muka (DP) yang telah dibayarkan tidak dapat dikembalikan.\n' +
    '4. Pelunasan sisa pembayaran dilakukan paling lambat H-3 sebelum event.\n' +
    '5. Peringatan: Link Google Drive penyampaian file/hasil foto & video HANYA BERLAKU SELAMA 1 BULAN sejak pengiriman.'
  );
}

export const DEFAULT_INVOICE_NOTES = buildDefaultInvoiceNotes();

export const DEFAULT_NV_LOGO_SVG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" fill="none">
      <rect width="120" height="120" rx="14" fill="#09090B"/>
      <rect x="6" y="6" width="108" height="108" rx="10" stroke="#C5A880" stroke-opacity="0.55" stroke-width="1.5"/>
      <path d="M30 82V38L58 82V38" stroke="#F5EFE6" stroke-width="4.5" stroke-linecap="square" stroke-linejoin="miter"/>
      <path d="M64 38L78 82L92 38" stroke="#C5A880" stroke-width="4.5" stroke-linecap="square" stroke-linejoin="miter"/>
      <circle cx="60" cy="96" r="2.2" fill="#C5A880"/>
    </svg>`
  );

export const PRESET_SERVICE_OPTIONS = [
  'Self Portrait',
  'Graduation',
  'Couple Session',
  'Group / Event',
  'Produk / Building',
  'Candid Wedding',
  'Prewedding',
  'Wedding',
  'Editing Services',
] as const;

export const PRESET_TIER_OPTIONS = ['Silver', 'Gold', 'Platinum'] as const;

export function formatInvoiceMoney(amount: number, currency: InvoiceCurrency): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  if (currency === 'IDR') {
    const prefix = safe < 0 ? '-Rp' : 'Rp';
    return `${prefix}${Math.abs(safe).toLocaleString('id-ID')}`;
  }
  const prefix = safe < 0 ? '-$' : '$';
  return `${prefix}${Math.abs(safe).toLocaleString('en-US')}`;
}

export function formatInvoiceDateLong(dateString: string): string {
  if (!dateString) return '—';
  if (parseIsoDateParts(dateString)) {
    return formatIndonesianDate(dateString, false);
  }
  const parsed = new Date(dateString);
  if (Number.isNaN(parsed.getTime())) return dateString;
  return parsed.toLocaleDateString('id-ID', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export function getTerbilangRupiah(amount: number, currency: InvoiceCurrency): string {
  const rounded = Number.isFinite(amount) ? Math.round(amount) : 0;
  const suffix = currency === 'IDR' ? 'rupiah' : 'dolar';
  if (rounded === 0) return `Nol ${suffix}`;
  if (rounded < 0) return `Minus ${getTerbilangRupiah(Math.abs(rounded), currency).toLowerCase()}`;

  const bilangan = [
    '',
    'satu',
    'dua',
    'tiga',
    'empat',
    'lima',
    'enam',
    'tujuh',
    'delapan',
    'sembilan',
    'sepuluh',
    'sebelas',
  ];

  function parseWords(num: number): string {
    if (num < 12) {
      return bilangan[num] ?? '';
    }
    if (num < 20) {
      return `${parseWords(num - 10)} belas`;
    }
    if (num < 100) {
      return `${parseWords(Math.floor(num / 10))} puluh ${parseWords(num % 10)}`;
    }
    if (num < 200) {
      return `seratus ${parseWords(num - 100)}`;
    }
    if (num < 1000) {
      return `${parseWords(Math.floor(num / 100))} ratus ${parseWords(num % 100)}`;
    }
    if (num < 2000) {
      return `seribu ${parseWords(num - 1000)}`;
    }
    if (num < 1000000) {
      return `${parseWords(Math.floor(num / 1000))} ribu ${parseWords(num % 1000)}`;
    }
    if (num < 1000000000) {
      return `${parseWords(Math.floor(num / 1000000))} juta ${parseWords(num % 1000000)}`;
    }
    if (num < 1000000000000) {
      return `${parseWords(Math.floor(num / 1000000000))} miliar ${parseWords(num % 1000000000)}`;
    }
    return '';
  }

  const words = parseWords(rounded).replace(/\s+/g, ' ').trim();
  if (!words) return `Nol ${suffix}`;
  return `${words.charAt(0).toUpperCase()}${words.slice(1)} ${suffix}`;
}

export function calculateInvoiceTotals(items: InvoiceLineItem[]): InvoiceTotals {
  let totalHarga = 0;
  let totalDp = 0;
  for (const item of items) {
    const harga = Number.isFinite(item.harga) ? Math.max(0, item.harga) : 0;
    const dp = Number.isFinite(item.dp) ? Math.max(0, item.dp) : 0;
    totalHarga += harga;
    totalDp += dp;
  }
  return {
    totalHarga,
    totalDp,
    totalSisa: totalHarga - totalDp,
  };
}

export function findMatchingPackageForBooking(
  booking: BookingRecord,
  packages: PhotographyPackage[]
): PhotographyPackage | undefined {
  if (booking.package_id) {
    const byId = packages.find((p) => p.id === booking.package_id);
    if (byId) return byId;
  }
  const normalizedTarget = booking.package_name.trim().toLowerCase();
  if (!normalizedTarget) return undefined;
  return packages.find((p) => p.name.trim().toLowerCase() === normalizedTarget);
}

export function buildInvoiceNumberFromBooking(bookingCode: string, bookingDate: string): string {
  const year = bookingDate.slice(0, 4) || String(new Date().getFullYear());
  const suffix = bookingCode.split('-').pop() || '001';
  return `NV/${year}/${suffix}`;
}

export function buildInvoiceDraftFromBooking(
  booking: BookingRecord,
  packages: PhotographyPackage[],
  todayIso: string
): {
  invoiceNo: string;
  status: InvoiceStatus;
  issueDate: string;
  dueDate: string;
  customer: InvoiceParty;
  items: InvoiceLineItem[];
} {
  const matchedPkg = findMatchingPackageForBooking(booking, packages);
  const resolvedBookingPrice = Number(booking.package_price_idr ?? 0);
  const price =
    resolvedBookingPrice > 0
      ? Math.max(0, resolvedBookingPrice)
      : matchedPkg
        ? Math.max(0, matchedPkg.price_idr)
        : 0;
  const isPaidFull =
    booking.status === 'completed' || booking.payment_status === 'paid_in_full';
  const storedDp = Number(booking.dp_amount_idr ?? 0);

  let defaultDp = 0;
  if (isPaidFull) {
    defaultDp = price > 0 ? price : Math.max(0, storedDp);
  } else if (storedDp > 0) {
    defaultDp = price > 0 ? Math.min(price, Math.round(storedDp)) : Math.round(storedDp);
  } else {
    defaultDp = Math.round(price * 0.3);
  }

  const isFullyCovered = isPaidFull || (price > 0 && defaultDp >= price);

  const clientDisplayName = booking.partner_or_brand
    ? `${booking.client_name} & ${booking.partner_or_brand}`
    : booking.client_name || 'Klien noetic.visual';

  return {
    invoiceNo: buildInvoiceNumberFromBooking(booking.booking_code, booking.booking_date),
    status: isFullyCovered ? 'PAID' : 'UNPAID',
    issueDate: todayIso,
    dueDate: booking.booking_date || todayIso,
    customer: {
      name: clientDisplayName,
      address: booking.event_location || '-',
      email: booking.client_email || '-',
      phone: booking.client_whatsapp || '-',
    },
    items: [
      {
        id: Date.now(),
        paket: matchedPkg
          ? `${matchedPkg.name} (${matchedPkg.duration_label})`
          : booking.package_name || 'Sesi Fotografi noetic.visual',
        harga: price,
        dp: defaultDp,
      },
    ],
  };
}

export function getPresetPackageEstimate(
  service: string,
  tier: string,
  packages: PhotographyPackage[]
): { paket: string; harga: number; dp: number } {
  const normService = service.toLowerCase().replace(/[^a-z]/g, '');
  const normTier = tier.toLowerCase();

  const matched = packages.find((pkg) => {
    const pkgCat = pkg.category.toLowerCase().replace(/[^a-z]/g, '');
    const pkgName = pkg.name.toLowerCase();
    const serviceMatch =
      pkgCat === normService ||
      (normService.includes('group') && pkgCat.includes('grup')) ||
      (normService.includes('self') && pkgCat.includes('self')) ||
      (normService.includes('editing') && pkgCat.includes('edit')) ||
      pkgName.includes(service.toLowerCase());
    return serviceMatch && pkgName.includes(normTier);
  });

  if (matched) {
    const harga = Math.max(0, matched.price_idr);
    return {
      paket: `${matched.name} (${matched.duration_label})`,
      harga,
      dp: Math.round(harga * 0.3),
    };
  }

  let defaultHarga = 3000000;
  if (tier === 'Silver') {
    defaultHarga = service.includes('Wedding') ? 5000000 : 1500000;
  } else if (tier === 'Gold') {
    defaultHarga = service.includes('Wedding') ? 8500000 : 3000000;
  } else if (tier === 'Platinum') {
    defaultHarga = service.includes('Wedding') ? 14000000 : 5500000;
  }

  return {
    paket: `${service} - ${tier} Package`,
    harga: defaultHarga,
    dp: Math.round(defaultHarga * 0.3),
  };
}
