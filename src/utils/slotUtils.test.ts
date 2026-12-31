import assert from 'node:assert/strict';
import test from 'node:test';
import {
  FULL_DAY_SLOT_KEY,
  formatSlotLabel,
  getDateSlotSummary,
  isSlotConflicting,
  normalizeSlotTimeKey,
  sanitizeConfiguredSlots,
} from './slotUtils.ts';

test('normalizeSlotTimeKey normalizes WIB labels, dots, single hours, and full day strings', () => {
  assert.equal(normalizeSlotTimeKey('08:00 WIB'), '08:00');
  assert.equal(normalizeSlotTimeKey('8.30'), '08:30');
  assert.equal(normalizeSlotTimeKey('13'), '13:00');
  assert.equal(normalizeSlotTimeKey('Full Day (Fleksibel)'), FULL_DAY_SLOT_KEY);
  assert.equal(normalizeSlotTimeKey('Seharian Penuh'), FULL_DAY_SLOT_KEY);
  assert.equal(formatSlotLabel('10:00'), '10:00 WIB');
  assert.equal(formatSlotLabel(FULL_DAY_SLOT_KEY), 'Seharian Penuh');
});

test('sanitizeConfiguredSlots deduplicates, sorts, and falls back to 5 default graduation slots', () => {
  assert.deepEqual(sanitizeConfiguredSlots(['15:00 WIB', '08:00', '08.00', 'FULL_DAY']), [
    '08:00',
    '15:00',
  ]);
  assert.equal(sanitizeConfiguredSlots([]).length, 5);
});

test('getDateSlotSummary computes partial density and allows remaining slots on the same date', () => {
  const entries = [
    { booking_date: '2026-12-20', status: 'confirmed' as const, session_time: '08:00 WIB' },
    { booking_date: '2026-12-20', status: 'pending' as const, session_time: '10:00 WIB' },
    { booking_date: '2026-12-20', status: 'blocked' as const, session_time: '15:00 WIB' },
  ];

  const summary = getDateSlotSummary('2026-12-20', entries, ['08:00', '10:00', '13:00', '15:00', '17:00'], 5);
  assert.equal(summary.bookedCount, 3);
  assert.equal(summary.capacity, 5);
  assert.equal(summary.remainingCount, 2);
  assert.equal(summary.densityLevel, 'almost_full');
  assert.equal(summary.isFullDayBlocked, false);
  assert.equal(summary.slots.find((s) => s.slotKey === '13:00')?.status, 'available');
  assert.equal(summary.slots.find((s) => s.slotKey === '15:00')?.status, 'blocked');
  assert.equal(summary.slots.find((s) => s.slotKey === '17:00')?.status, 'available');
});

test('getDateSlotSummary marks full day blocked when admin blocks FULL_DAY', () => {
  const entries = [
    { booking_date: '2026-12-22', status: 'blocked' as const, session_time: 'Full Day (Fleksibel)' },
  ];
  const summary = getDateSlotSummary('2026-12-22', entries, undefined, 5);
  assert.equal(summary.isFullDayBlocked, true);
  assert.equal(summary.densityLevel, 'blocked');
  assert.equal(summary.remainingCount, 0);
  assert.ok(summary.slots.every((s) => s.status === 'blocked'));
});

test('isSlotConflicting detects exact slot collision and full day block without blocking free slots', () => {
  const entries = [
    { booking_date: '2026-12-25', status: 'confirmed' as const, session_time: '08:00 WIB' },
    { booking_date: '2026-12-26', status: 'blocked' as const, session_time: 'Full Day (Fleksibel)' },
  ];
  assert.equal(isSlotConflicting('2026-12-25', '08:00', entries), true);
  assert.equal(isSlotConflicting('2026-12-25', '10:00', entries), false);
  assert.equal(isSlotConflicting('2026-12-26', '13:00', entries), true);
  assert.equal(isSlotConflicting('2026-12-27', '13:00', entries), false);
});
