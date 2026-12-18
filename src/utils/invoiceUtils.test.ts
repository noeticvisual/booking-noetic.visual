import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDefaultInvoiceNotes,
  buildInvoiceDraftFromBooking,
  calculateInvoiceTotals,
  formatInvoiceDateLong,
  formatInvoiceMoney,
  getPresetPackageEstimate,
  getTerbilangRupiah,
} from './invoiceUtils';
import type { BookingRecord, PhotographyPackage } from '../types/studio';

const SAMPLE_PACKAGES: PhotographyPackage[] = [
  {
    id: 'pkg-w-gold',
    name: 'Wedding — Gold Package',
    category: 'Wedding',
    duration_label: 'Full Prosesi',
    price_idr: 5000000,
    deliverables: '2 Fotografer, 30 foto color grading',
    is_active: true,
    sort_order: 14,
  },
];

test('formatInvoiceMoney formats IDR and USD consistently', () => {
  assert.equal(formatInvoiceMoney(7500000, 'IDR'), 'Rp7.500.000');
  assert.equal(formatInvoiceMoney(0, 'IDR'), 'Rp0');
  assert.equal(formatInvoiceMoney(1250, 'USD'), '$1,250');
});

test('getTerbilangRupiah converts numbers accurately to Indonesian words', () => {
  assert.equal(getTerbilangRupiah(0, 'IDR'), 'Nol rupiah');
  assert.equal(getTerbilangRupiah(1500000, 'IDR'), 'Satu juta lima ratus ribu rupiah');
  assert.equal(getTerbilangRupiah(6500000, 'IDR'), 'Enam juta lima ratus ribu rupiah');
  assert.equal(getTerbilangRupiah(250, 'USD'), 'Dua ratus lima puluh dolar');
});

test('calculateInvoiceTotals computes total package price, total DP, and remaining balance', () => {
  const totals = calculateInvoiceTotals([
    { id: 1, paket: 'Wedding - Gold Package', harga: 7500000, dp: 2500000 },
    { id: 2, paket: 'Candid Wedding - Silver Package', harga: 2500000, dp: 1000000 },
  ]);
  assert.equal(totals.totalHarga, 10000000);
  assert.equal(totals.totalDp, 3500000);
  assert.equal(totals.totalSisa, 6500000);
});

test('buildInvoiceDraftFromBooking maps booking details, exact DP nominal, and paid_in_full status', () => {
  const baseBooking: BookingRecord = {
    id: 'bk-1',
    booking_code: 'NV-261220-A1B2',
    booking_date: '2026-12-20',
    session_time: '09:00 WIB',
    package_id: 'pkg-w-gold',
    package_name: 'Wedding — Gold Package',
    client_name: 'Rina',
    partner_or_brand: 'Dimas',
    client_whatsapp: '081234567890',
    client_email: 'rina@example.com',
    client_instagram: '@rinadimas',
    event_location: 'Padang Panjang',
    notes: 'Akad pagi di masjid',
    admin_note: '',
    status: 'confirmed',
    created_at: '2026-12-09T01:00:00Z',
    updated_at: '2026-12-09T01:00:00Z',
  };

  // Legacy booking without dp_amount_idr falls back cleanly to 30%
  const legacyDraft = buildInvoiceDraftFromBooking(baseBooking, SAMPLE_PACKAGES, '2026-12-09');
  assert.equal(legacyDraft.invoiceNo, 'NV/2026/A1B2');
  assert.equal(legacyDraft.status, 'UNPAID');
  assert.equal(legacyDraft.dueDate, '2026-12-20');
  assert.equal(legacyDraft.customer.name, 'Rina & Dimas');
  assert.equal(legacyDraft.customer.address, 'Padang Panjang');
  assert.equal(legacyDraft.items[0]?.harga, 5000000);
  assert.equal(legacyDraft.items[0]?.dp, 1500000);
  assert.equal(formatInvoiceDateLong(legacyDraft.dueDate), '20 Desember 2026');

  // Booking with 50% DP saved carries exact Rp2.500.000 into invoice
  const dp50Draft = buildInvoiceDraftFromBooking(
    {
      ...baseBooking,
      package_price_idr: 5000000,
      payment_option: 'dp_50',
      dp_percentage: 50,
      dp_amount_idr: 2500000,
      remaining_amount_idr: 2500000,
      payment_status: 'dp_paid',
    },
    SAMPLE_PACKAGES,
    '2026-12-09'
  );
  assert.equal(dp50Draft.items[0]?.dp, 2500000);
  assert.equal(dp50Draft.status, 'UNPAID');

  // Full payment / paid_in_full marks invoice as PAID with full package amount as DP
  const fullDraft = buildInvoiceDraftFromBooking(
    {
      ...baseBooking,
      package_price_idr: 5000000,
      payment_option: 'full',
      dp_percentage: 100,
      dp_amount_idr: 5000000,
      remaining_amount_idr: 0,
      payment_status: 'paid_in_full',
    },
    SAMPLE_PACKAGES,
    '2026-12-09'
  );
  assert.equal(fullDraft.items[0]?.dp, 5000000);
  assert.equal(fullDraft.status, 'PAID');
});

test('buildDefaultInvoiceNotes embeds configured studio bank account details', () => {
  const notes = buildDefaultInvoiceNotes({
    bank_name: 'Bank BCA',
    bank_account_number: '1234567890',
    bank_account_holder: 'Noetic Visual Studio',
  });
  assert.ok(notes.includes('Bank BCA 1234567890 a/n Noetic Visual Studio'));
  assert.ok(notes.includes('H-3 wajib Lunas 100%'));
});

test('getPresetPackageEstimate uses studio packages when matched and defaults otherwise', () => {
  const fromStudio = getPresetPackageEstimate('Wedding', 'Gold', SAMPLE_PACKAGES);
  assert.equal(fromStudio.harga, 5000000);
  assert.equal(fromStudio.dp, 1500000);

  const fallback = getPresetPackageEstimate('Prewedding', 'Platinum', SAMPLE_PACKAGES);
  assert.equal(fallback.harga, 5500000);
  assert.equal(fallback.dp, 1650000);
});
