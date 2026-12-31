import type { BookingReceipt, BookingSubmissionInput, PublicCalendarEntry } from '../types/studio';
import { formatIdrCurrency, formatIndonesianDate, parseIsoDateParts } from './dates';
import { getPaymentOptionLabel } from './paymentSchedule';
import { isSlotConflicting } from './slotUtils';

export type BookingFieldErrors = Partial<
  Record<
    | 'booking_date'
    | 'session_time'
    | 'client_name'
    | 'client_whatsapp'
    | 'client_email'
    | 'event_location'
    | 'form',
    string
  >
>;

export function sanitizeWhatsAppNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) {
    return `62${digits.slice(1)}`;
  }
  return digits;
}

export function validateBookingInput(
  input: BookingSubmissionInput,
  todayWib: string,
  unavailableDates: Set<string>,
  calendarEntries?: PublicCalendarEntry[]
): BookingFieldErrors {
  const errors: BookingFieldErrors = {};

  const parsedDate = parseIsoDateParts(input.booking_date);
  if (!parsedDate) {
    errors.booking_date = 'Pilih tanggal sesi foto yang valid.';
  } else if (input.booking_date < todayWib) {
    errors.booking_date = 'Tanggal yang sudah lewat tidak dapat dipilih.';
  } else if (unavailableDates.has(input.booking_date)) {
    errors.booking_date = 'Tanggal ini sudah dipesan atau ditutup. Silakan pilih tanggal lain.';
  }

  if (!input.session_time.trim()) {
    errors.session_time = 'Pilih jam mulai sesi foto.';
  } else if (
    !errors.booking_date &&
    calendarEntries &&
    isSlotConflicting(input.booking_date, input.session_time, calendarEntries)
  ) {
    errors.session_time = 'Slot jam ini sudah terisi atau diblokir. Silakan pilih jam lain.';
  }

  if (input.client_name.trim().length < 2) {
    errors.client_name = 'Masukkan nama lengkap Anda.';
  }

  const waDigits = sanitizeWhatsAppNumber(input.client_whatsapp);
  if (waDigits.length < 9 || waDigits.length > 16) {
    errors.client_whatsapp = 'Masukkan nomor WhatsApp aktif (contoh: 089504693849).';
  }

  // Sesuai Google Form noetic.visual, Alamat Email bersifat opsional; validasi format hanya jika diisi.
  const email = input.client_email.trim();
  if (email.length > 0 && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.client_email = 'Masukkan alamat email yang valid atau kosongkan jika tidak diperlukan.';
  }

  if (input.event_location.trim().length < 2) {
    errors.event_location = 'Masukkan lokasi atau kota pemotretan.';
  }

  return errors;
}

export function buildWhatsAppBookingUrl(
  adminWhatsapp: string,
  receipt: BookingReceipt,
  vendorName = 'noetic.visual'
): string {
  const target = sanitizeWhatsAppNumber(adminWhatsapp) || '6289504693849';
  const readableDate = formatIndonesianDate(receipt.booking_date);
  const lines = [
    `Halo tim ${vendorName},`,
    `Saya baru saja mengajukan booking dengan detail berikut:`,
    `Kode Booking: ${receipt.booking_code}`,
    `Nama: ${receipt.client_name}`,
    `Tanggal Sesi: ${readableDate}`,
    `Jam Mulai: ${receipt.session_time}`,
    `Layanan & Paket: ${receipt.package_name}`,
    `Lokasi Foto: ${receipt.event_location}`,
  ];

  if ((receipt.package_price_idr ?? 0) > 0) {
    lines.push(`Skema Pembayaran: ${getPaymentOptionLabel(receipt.payment_option)}`);
    lines.push(`Nominal DP / Bayar: ${formatIdrCurrency(receipt.dp_amount_idr ?? 0)}`);
    if ((receipt.remaining_amount_idr ?? 0) > 0) {
      lines.push(`Sisa Pelunasan: ${formatIdrCurrency(receipt.remaining_amount_idr ?? 0)}`);
    }
  }

  if (receipt.payment_proof_url) {
    lines.push(`Bukti Transfer (Google Drive): ${receipt.payment_proof_url}`);
  }

  lines.push(`Mohon konfirmasi ketersediaan dan langkah selanjutnya. Terima kasih.`);
  return `https://wa.me/${target}?text=${encodeURIComponent(lines.join('\n'))}`;
}
