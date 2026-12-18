import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateDaysUntilEvent,
  calculatePaymentAmounts,
  getAllowedPaymentOptions,
  getPaymentOptionLabel,
  getPaymentStatusLabel,
  isPaymentOptionAllowedForDate,
  resolvePaymentOptionForDate,
} from './paymentSchedule';

test('calculateDaysUntilEvent computes pure calendar days accurately', () => {
  assert.equal(calculateDaysUntilEvent('2026-12-20', '2026-12-17'), 3);
  assert.equal(calculateDaysUntilEvent('2026-12-31', '2026-12-17'), 14);
  assert.equal(calculateDaysUntilEvent('2027-01-17', '2026-12-17'), 31);
  assert.equal(calculateDaysUntilEvent('', '2026-12-17'), null);
});

test('getAllowedPaymentOptions enforces >30d (30%), 4-30d (50%), and H-3 (full) rules', () => {
  // > 30 days -> 30%, 50%, full allowed
  const far = getAllowedPaymentOptions('2027-01-20', '2026-12-17');
  assert.equal(far.daysUntilEvent, 34);
  assert.equal(far.minOption, 'dp_30');
  assert.deepEqual(far.allowedOptions, ['dp_30', 'dp_50', 'full']);

  // Exactly 30 days or 14 days (2 weeks) -> min 50%
  const thirty = getAllowedPaymentOptions('2027-01-16', '2026-12-17');
  assert.equal(thirty.daysUntilEvent, 30);
  assert.equal(thirty.minOption, 'dp_50');
  assert.deepEqual(thirty.allowedOptions, ['dp_50', 'full']);

  const fourteen = getAllowedPaymentOptions('2026-12-31', '2026-12-17');
  assert.equal(fourteen.daysUntilEvent, 14);
  assert.equal(fourteen.minOption, 'dp_50');
  assert.equal(isPaymentOptionAllowedForDate('dp_30', '2026-12-31', '2026-12-17'), false);
  assert.equal(isPaymentOptionAllowedForDate('dp_50', '2026-12-31', '2026-12-17'), true);

  // H-3 or closer -> full only
  const h3 = getAllowedPaymentOptions('2026-12-20', '2026-12-17');
  assert.equal(h3.daysUntilEvent, 3);
  assert.equal(h3.minOption, 'full');
  assert.deepEqual(h3.allowedOptions, ['full']);
  assert.equal(isPaymentOptionAllowedForDate('dp_50', '2026-12-20', '2026-12-17'), false);
  assert.equal(isPaymentOptionAllowedForDate('full', '2026-12-20', '2026-12-17'), true);

  // Auto-promotion when previously selected option is no longer allowed
  assert.equal(resolvePaymentOptionForDate('dp_30', '2026-12-31', '2026-12-17'), 'dp_50');
  assert.equal(resolvePaymentOptionForDate('dp_50', '2026-12-19', '2026-12-17'), 'full');
});

test('calculatePaymentAmounts computes DP 30%, 50%, and 100% cleanly', () => {
  assert.deepEqual(calculatePaymentAmounts(5000000, 'dp_30'), {
    packagePriceIdr: 5000000,
    paymentOption: 'dp_30',
    dpPercentage: 30,
    dpAmountIdr: 1500000,
    remainingAmountIdr: 3500000,
  });
  assert.deepEqual(calculatePaymentAmounts(5000000, 'dp_50'), {
    packagePriceIdr: 5000000,
    paymentOption: 'dp_50',
    dpPercentage: 50,
    dpAmountIdr: 2500000,
    remainingAmountIdr: 2500000,
  });
  assert.deepEqual(calculatePaymentAmounts(5000000, 'full'), {
    packagePriceIdr: 5000000,
    paymentOption: 'full',
    dpPercentage: 100,
    dpAmountIdr: 5000000,
    remainingAmountIdr: 0,
  });
  assert.equal(getPaymentOptionLabel('dp_50'), 'DP 50%');
  assert.equal(getPaymentStatusLabel('waiting_verification'), 'Menunggu Verifikasi DP');
});
