import assert from 'node:assert/strict';
import test from 'node:test';
import type { BookingRecord, PhotographyPackage } from '../types/studio.ts';
import {
  buildCategoryRevenueSeries,
  buildFinanceRows,
  buildIncomeTrendSeries,
  buildQuickPaymentPatch,
  computeFinanceSummary,
  formatCompactIdr,
  getFinanceDateRange,
} from './financeUtils.ts';

const SAMPLE_PACKAGES: PhotographyPackage[] = [
  {
    id: 'pkg-grad',
    name: 'Graduation — Gold',
    category: 'Graduation',
    duration_label: '1 Jam Sesi',
    price_idr: 500000,
    deliverables: '',
    is_active: true,
    sort_order: 1,
  },
  {
    id: 'pkg-wed',
    name: 'Wedding — Gold Package',
    category: 'Wedding',
    duration_label: 'Full Prosesi',
    price_idr: 5000000,
    deliverables: '',
    is_active: true,
    sort_order: 2,
  },
];

function makeBooking(overrides: Partial<BookingRecord>): BookingRecord {
  return {
    id: 'b-1',
    booking_code: 'NV-261220-AAAA',
    booking_date: '2026-12-20',
    session_time: '08:00 WIB',
    package_id: 'pkg-grad',
    package_name: 'Graduation — Gold',
    package_price_idr: 500000,
    payment_option: 'dp_30',
    dp_percentage: 30,
    dp_amount_idr: 150000,
    remaining_amount_idr: 350000,
    payment_status: 'dp_paid',
    payment_method: 'Bank Nagari',
    client_name: 'Nadia Putri',
    partner_or_brand: '',
    client_whatsapp: '08123456789',
    client_email: '',
    client_instagram: '',
    event_location: 'Batusangkar',
    notes: '',
    admin_note: '',
    status: 'confirmed',
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z',
    ...overrides,
  };
}

test('getFinanceDateRange resolves weekly, monthly, yearly, and custom ranges', () => {
  const w = getFinanceDateRange('weekly', '2026-12-30');
  assert.equal(w.start, '2026-12-24');
  assert.equal(w.end, '2026-12-30');

  const m = getFinanceDateRange('monthly', '2026-12-30');
  assert.equal(m.start, '2026-12-01');
  assert.equal(m.end, '2026-12-31');

  const y = getFinanceDateRange('yearly', '2026-12-30');
  assert.equal(y.start, '2026-01-01');
  assert.equal(y.end, '2026-12-31');

  const swapped = getFinanceDateRange('custom', '2026-12-30', '2026-12-25', '2026-12-10');
  assert.equal(swapped.start, '2026-12-10');
  assert.equal(swapped.end, '2026-12-25');
});

test('computeFinanceSummary calculates net income, receivables, count, and average value', () => {
  const bookings = [
    makeBooking({ id: '1', payment_status: 'dp_paid', dp_amount_idr: 200000, package_price_idr: 500000 }),
    makeBooking({
      id: '2',
      package_id: 'pkg-wed',
      package_name: 'Wedding — Gold Package',
      package_price_idr: 5000000,
      payment_status: 'paid_in_full',
      dp_amount_idr: 5000000,
      remaining_amount_idr: 0,
      booking_date: '2026-12-22',
    }),
    makeBooking({ id: '3', payment_status: 'unpaid', booking_date: '2026-12-24' }),
    makeBooking({ id: '4', status: 'cancelled' }),
    makeBooking({ id: '5', status: 'blocked' }),
  ];

  const rows = buildFinanceRows(bookings, SAMPLE_PACKAGES);
  assert.equal(rows.length, 3);

  const summary = computeFinanceSummary(rows);
  assert.equal(summary.netIncomeIdr, 5200000);
  assert.equal(summary.totalReceivablesIdr, 800000);
  assert.equal(summary.totalContractIdr, 6000000);
  assert.equal(summary.scheduledClientsCount, 3);
  assert.equal(summary.averageProjectValueIdr, 2000000);
  assert.equal(summary.paidCount, 1);
  assert.equal(summary.dpCount, 1);
  assert.equal(summary.unpaidCount, 1);

  const categories = buildCategoryRevenueSeries(rows);
  assert.equal(categories[0].category, 'Wedding (storynv)');
  assert.equal(categories[0].revenue, 5000000);
  assert.equal(categories[1].category, 'Graduation (nv.grads)');
  assert.equal(categories[1].revenue, 200000);
});

test('buildIncomeTrendSeries buckets yearly by month and monthly by week', () => {
  const rows = buildFinanceRows(
    [makeBooking({ id: '1', booking_date: '2026-03-10', payment_status: 'paid_in_full', package_price_idr: 500000 })],
    SAMPLE_PACKAGES
  );
  const yearRange = getFinanceDateRange('yearly', '2026-12-30');
  const yearly = buildIncomeTrendSeries(rows, yearRange, 'yearly');
  assert.equal(yearly.length, 12);
  assert.equal(yearly[2].label, 'Mar');
  assert.equal(yearly[2].pemasukan, 500000);

  const marRange = getFinanceDateRange('monthly', '2026-03-15');
  const monthly = buildIncomeTrendSeries(rows, marRange, 'monthly');
  assert.equal(monthly.length, 5);
  assert.equal(monthly[1].pemasukan, 500000);
});

test('buildQuickPaymentPatch records DP and full settlement with history entries', () => {
  const [row] = buildFinanceRows(
    [makeBooking({ id: '1', payment_status: 'unpaid', dp_amount_idr: 150000, package_price_idr: 500000, payment_history: [] })],
    SAMPLE_PACKAGES
  );
  const dpPatch = buildQuickPaymentPatch(
    row,
    { status: 'dp_masuk', method: 'QRIS', amountPaidIdr: 200000 },
    '2026-12-10T10:00:00Z'
  );
  assert.equal(dpPatch.payment_status, 'dp_paid');
  assert.equal(dpPatch.paid_amount_idr, 200000);
  assert.equal(dpPatch.remaining_amount_idr, 300000);
  assert.equal(dpPatch.payment_method, 'QRIS');
  assert.equal(dpPatch.payment_history.length, 1);

  const [dpRow] = buildFinanceRows(
    [makeBooking({ id: '1', ...dpPatch })],
    SAMPLE_PACKAGES
  );
  const settledPatch = buildQuickPaymentPatch(
    dpRow,
    { status: 'lunas', method: 'Cash' },
    '2026-12-20T12:00:00Z'
  );
  assert.equal(settledPatch.payment_status, 'paid_in_full');
  assert.equal(settledPatch.paid_amount_idr, 500000);
  assert.equal(settledPatch.remaining_amount_idr, 0);
  assert.equal(settledPatch.payment_history.length, 2);
  assert.equal(settledPatch.payment_history[1].amount_idr, 300000);
  assert.equal(settledPatch.payment_history[1].method, 'Cash');
  assert.equal(formatCompactIdr(1500000), '1.5 jt');
});
