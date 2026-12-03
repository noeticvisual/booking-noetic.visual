import type { BookingReceipt, BookingSubmissionInput } from '../types/studio';
import { formatIndonesianDate, parseIsoDateParts } from './dates';

export type BookingFieldErrors = Partial<
  Record<
    | 'booking_date'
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
  unavailableDates: Set<string>
): BookingFieldErrors {
  const errors: BookingFieldErrors = {};

  const parsedDate = parseIsoDateParts(input.booking_date);
  if (!parsedDate) {
    errors.booking_date = 'Pilih tanggal pemotretan yang valid.';
  } else if (input.booking_date < todayWib) {
    errors.booking_date = 'Tanggal yang sudah lewat tidak dapat dipilih.';
  } else if (unavailableDates.has(input.booking_date)) {
    errors.booking_date = 'Tanggal ini sudah dipesan atau ditutup. Silakan pilih tanggal lain.';
  }

  if (input.client_name.trim().length < 2) {
    errors.client_name = 'Masukkan nama lengkap Anda.';
  }

  const waDigits = sanitizeWhatsAppNumber(input.client_whatsapp);
  if (waDigits.length < 9 || waDigits.length > 16) {
    errors.client_whatsapp = 'Masukkan nomor WhatsApp aktif (contoh: 081234567890).';
  }

  const email = input.client_email.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.client_email = 'Masukkan alamat email yang valid.';
  }

  if (input.event_location.trim().length < 2) {
    errors.event_location = 'Masukkan kota atau lokasi acara.';
  }

  return errors;
}

export function buildWhatsAppBookingUrl(
  adminWhatsapp: string,
  receipt: BookingReceipt,
  vendorName = 'noetic.visual'
): string {
  const target = sanitizeWhatsAppNumber(adminWhatsapp) || '6281234567890';
  const readableDate = formatIndonesianDate(receipt.booking_date);
  const lines = [
    `Halo tim ${vendorName},`,
    `Saya baru saja mengajukan booking dengan detail berikut:`,
    `Kode Booking: ${receipt.booking_code}`,
    `Nama: ${receipt.client_name}`,
    `Tanggal: ${readableDate} (${receipt.session_time})`,
    `Paket: ${receipt.package_name}`,
    `Lokasi: ${receipt.event_location}`,
    `Mohon konfirmasi ketersediaan dan langkah selanjutnya. Terima kasih.`,
  ];
  return `https://wa.me/${target}?text=${encodeURIComponent(lines.join('\n'))}`;
}
