import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDaysToIsoDate,
  formatDatePartsToIso,
  formatIdrCurrency,
  formatIndonesianDate,
  getMonthGridDays,
  getMonthRange,
  getTodayWibDateString,
  parseIsoDateParts,
} from './dates';

test('getTodayWibDateString returns strict YYYY-MM-DD in Asia/Jakarta without UTC backward shift', () => {
  // 2026-12-02 22:30 UTC is already 2026-12-03 05:30 WIB (Asia/Jakarta)
  const utcLateNight = new Date('2026-12-02T22:30:00.000Z');
  assert.equal(getTodayWibDateString(utcLateNight), '2026-12-03');
});

test('parseIsoDateParts validates calendar dates strictly', () => {
  assert.deepEqual(parseIsoDateParts('2026-12-15'), { year: 2026, month: 12, day: 15 });
  assert.equal(parseIsoDateParts('2026-02-30'), null);
  assert.equal(parseIsoDateParts('15-12-2026'), null);
});

test('addDaysToIsoDate and getMonthRange preserve pure YYYY-MM-DD format', () => {
  assert.equal(addDaysToIsoDate('2026-12-30', 3), '2027-01-02');
  assert.deepEqual(getMonthRange(2026, 1), { start: '2026-02-01', end: '2026-02-28' });
  assert.equal(formatDatePartsToIso(2026, 11, 5), '2026-12-05');
});

test('getMonthGridDays returns full 7-column weeks', () => {
  const grid = getMonthGridDays(2026, 11); // Dec 2026
  assert.equal(grid.length % 7, 0);
  const actualDays = grid.filter((c) => c.isoDate !== null);
  assert.equal(actualDays.length, 31);
  assert.equal(actualDays[0]?.isoDate, '2026-12-01');
  assert.equal(actualDays[30]?.isoDate, '2026-12-31');
});

test('formatIndonesianDate & formatIdrCurrency format deterministically', () => {
  assert.equal(formatIndonesianDate('2026-12-05'), 'Sabtu, 5 Desember 2026');
  assert.equal(formatIndonesianDate('2026-12-05', false), '5 Desember 2026');
  assert.equal(formatIdrCurrency(6500000), 'Rp 6.500.000');
});
