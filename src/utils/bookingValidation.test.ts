import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWhatsAppBookingUrl,
  sanitizeWhatsAppNumber,
  validateBookingInput,
} from './bookingValidation';

test('sanitizeWhatsAppNumber normalizes Indonesian leading zero to 62', () => {
  assert.equal(sanitizeWhatsAppNumber('0812-3456-7890'), '6281234567890');
  assert.equal(sanitizeWhatsAppNumber('+62 812 9988 7766'), '6281299887766');
});

test('validateBookingInput rejects past dates, booked dates, and invalid required fields', () => {
  const unavailable = new Set(['2026-12-20']);
  const errs = validateBookingInput(
    {
      booking_date: '2026-12-01',
      session_time: 'Full Day (Fleksibel)',
      package_id: null,
      package_name: 'Wedding',
      client_name: 'A',
      partner_or_brand: '',
      client_whatsapp: '123',
      client_email: 'invalid-email',
      client_instagram: '',
      event_location: '',
      notes: '',
    },
    '2026-12-03',
    unavailable
  );

  assert.ok(errs.booking_date);
  assert.ok(errs.client_name);
  assert.ok(errs.client_whatsapp);
  assert.ok(errs.client_email);
  assert.ok(errs.event_location);

  const conflictErrs = validateBookingInput(
    {
      booking_date: '2026-12-20',
      session_time: 'Full Day (Fleksibel)',
      package_id: null,
      package_name: 'Wedding',
      client_name: 'Nadia Putri',
      partner_or_brand: 'Raka',
      client_whatsapp: '081234567890',
      client_email: 'nadia@example.com',
      client_instagram: '@nadiaputri',
      event_location: 'Yogyakarta',
      notes: '',
    },
    '2026-12-03',
    unavailable
  );
  assert.ok(conflictErrs.booking_date?.includes('sudah dipesan'));
});

test('validateBookingInput accepts valid future available date', () => {
  const errs = validateBookingInput(
    {
      booking_date: '2026-12-25',
      session_time: 'Full Day (Fleksibel)',
      package_id: null,
      package_name: 'Intimate Wedding Archive',
      client_name: 'Nadia Putri',
      partner_or_brand: 'Raka',
      client_whatsapp: '081234567890',
      client_email: 'nadia@example.com',
      client_instagram: '@nadiaputri',
      event_location: 'Bandung',
      notes: 'Outdoor garden',
    },
    '2026-12-03',
    new Set(['2026-12-20'])
  );
  assert.deepEqual(errs, {});
});

test('buildWhatsAppBookingUrl generates encoded wa.me message with booking code', () => {
  const url = buildWhatsAppBookingUrl('081234567890', {
    booking_code: 'NV-261225-A1B2',
    booking_date: '2026-12-25',
    package_name: 'Intimate Wedding Archive',
    status: 'pending',
    client_name: 'Nadia Putri',
    session_time: 'Full Day (Fleksibel)',
    event_location: 'Bandung',
  });
  assert.ok(url.startsWith('https://wa.me/6281234567890?text='));
  assert.ok(decodeURIComponent(url).includes('NV-261225-A1B2'));
});
