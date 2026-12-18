import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWhatsAppBookingUrl,
  sanitizeWhatsAppNumber,
  validateBookingInput,
} from './bookingValidation';

test('sanitizeWhatsAppNumber normalizes Indonesian leading zero to 62', () => {
  assert.equal(sanitizeWhatsAppNumber('0895-0469-3849'), '6289504693849');
  assert.equal(sanitizeWhatsAppNumber('+62 812 9988 7766'), '6281299887766');
});

test('validateBookingInput rejects past dates, booked dates, and invalid required fields', () => {
  const unavailable = new Set(['2026-12-20']);
  const errs = validateBookingInput(
    {
      booking_date: '2026-12-01',
      session_time: '',
      package_id: null,
      package_name: 'Wedding — Gold Package',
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
  assert.ok(errs.session_time);
  assert.ok(errs.client_name);
  assert.ok(errs.client_whatsapp);
  assert.ok(errs.client_email);
  assert.ok(errs.event_location);

  const conflictErrs = validateBookingInput(
    {
      booking_date: '2026-12-20',
      session_time: '09:00 WIB',
      package_id: null,
      package_name: 'Wedding — Gold Package',
      client_name: 'Nadia Putri',
      partner_or_brand: 'Raka',
      client_whatsapp: '081234567890',
      client_email: 'nadia@example.com',
      client_instagram: '@nadiaputri',
      event_location: 'Batusangkar',
      notes: '',
    },
    '2026-12-03',
    unavailable
  );
  assert.ok(conflictErrs.booking_date?.includes('sudah dipesan'));
});

test('validateBookingInput allows optional empty email and rejects malformed non-empty email', () => {
  const errsEmptyEmail = validateBookingInput(
    {
      booking_date: '2026-12-25',
      session_time: '08:30 WIB',
      package_id: null,
      package_name: 'Graduation — Gold',
      client_name: 'Nadia Putri',
      partner_or_brand: '',
      client_whatsapp: '089504693849',
      client_email: '',
      client_instagram: '@nadiaputri',
      event_location: 'UIN Mahmud Yunus Batusangkar',
      notes: '',
    },
    '2026-12-03',
    new Set()
  );
  assert.deepEqual(errsEmptyEmail, {});

  const errsBadEmail = validateBookingInput(
    {
      booking_date: '2026-12-25',
      session_time: '08:30 WIB',
      package_id: null,
      package_name: 'Graduation — Gold',
      client_name: 'Nadia Putri',
      partner_or_brand: '',
      client_whatsapp: '089504693849',
      client_email: 'not-an-email',
      client_instagram: '',
      event_location: 'Batusangkar',
      notes: '',
    },
    '2026-12-03',
    new Set()
  );
  assert.ok(errsBadEmail.client_email);
});

test('buildWhatsAppBookingUrl generates encoded wa.me message with booking code, DP info, and Drive URL', () => {
  const url = buildWhatsAppBookingUrl('089504693849', {
    booking_code: 'NV-261225-A1B2',
    booking_date: '2026-12-25',
    package_name: 'Wedding — Gold Package',
    status: 'pending',
    client_name: 'Nadia Putri',
    session_time: '09:00 WIB',
    event_location: 'Batusangkar',
    package_price_idr: 5000000,
    payment_option: 'dp_50',
    dp_percentage: 50,
    dp_amount_idr: 2500000,
    remaining_amount_idr: 2500000,
    payment_proof_url: 'https://drive.google.com/file/d/proof-1/view',
  });
  assert.ok(url.startsWith('https://wa.me/6289504693849?text='));
  const decoded = decodeURIComponent(url);
  assert.ok(decoded.includes('NV-261225-A1B2'));
  assert.ok(decoded.includes('DP 50%'));
  assert.ok(decoded.includes('2.500.000'));
  assert.ok(decoded.includes('https://drive.google.com/file/d/proof-1/view'));
});
