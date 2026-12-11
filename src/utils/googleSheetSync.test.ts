import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGoogleSheetBookingPayload,
  DEFAULT_GOOGLE_SHEET_WEBHOOK_URL,
  resolveGoogleSheetWebhookUrl,
  syncBookingToGoogleSheet,
} from './googleSheetSync';
import type { BookingReceipt, BookingSubmissionInput } from '../types/studio';

const sampleReceipt: BookingReceipt = {
  booking_code: 'NV-20261220-8F2A',
  booking_date: '2026-12-20',
  package_name: 'Wedding Gold',
  status: 'pending',
  client_name: 'Nadia & Fajar',
  session_time: '09:00 WIB',
  event_location: 'Padang',
};

const sampleInput: BookingSubmissionInput = {
  booking_date: '2026-12-20',
  session_time: '09:00 WIB',
  package_id: 'pkg-1',
  package_name: 'Wedding Gold',
  client_name: '  Nadia  ',
  partner_or_brand: ' Fajar ',
  client_whatsapp: ' 08123456789 ',
  client_email: ' nadia@example.com ',
  client_instagram: ' @nadia ',
  event_location: ' Padang ',
  notes: ' Akad pagi ',
};

test('resolveGoogleSheetWebhookUrl normalizes Deployment IDs, validates URLs, and falls back safely', () => {
  assert.equal(resolveGoogleSheetWebhookUrl(), DEFAULT_GOOGLE_SHEET_WEBHOOK_URL);
  assert.equal(resolveGoogleSheetWebhookUrl('   '), DEFAULT_GOOGLE_SHEET_WEBHOOK_URL);
  assert.equal(resolveGoogleSheetWebhookUrl('off'), null);
  assert.equal(resolveGoogleSheetWebhookUrl('disabled'), null);
  assert.equal(
    resolveGoogleSheetWebhookUrl(
      'AKfycbzg6jAHiSmFm9QzKxGZ5ltY72CbD1H1neLP0SksLAJRymM5ykS7BVtBxOAFYJnaQYIayg'
    ),
    DEFAULT_GOOGLE_SHEET_WEBHOOK_URL
  );
  assert.equal(
    resolveGoogleSheetWebhookUrl('http://insecure.example.com/exec'),
    DEFAULT_GOOGLE_SHEET_WEBHOOK_URL
  );
  assert.equal(
    resolveGoogleSheetWebhookUrl('https://script.google.com/macros/s/abc/exec'),
    'https://script.google.com/macros/s/abc/exec'
  );
});

test('buildGoogleSheetBookingPayload trims fields and matches Apps Script schema', () => {
  const payload = buildGoogleSheetBookingPayload(sampleReceipt, sampleInput);
  assert.deepEqual(payload, {
    booking_code: 'NV-20261220-8F2A',
    booking_date: '2026-12-20',
    session_time: '09:00 WIB',
    package_name: 'Wedding Gold',
    client_name: 'Nadia',
    partner_or_brand: 'Fajar',
    client_whatsapp: '08123456789',
    client_email: 'nadia@example.com',
    client_instagram: '@nadia',
    event_location: 'Padang',
    notes: 'Akad pagi',
    status: 'pending',
  });
});

test('syncBookingToGoogleSheet posts text/plain JSON in no-cors mode without throwing on error', async () => {
  const calls: Array<{ url: string; init: RequestInit | undefined }> = [];
  const mockFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(input), init });
    return new Response(null, { status: 200 });
  }) as typeof fetch;

  const ok = await syncBookingToGoogleSheet(sampleReceipt, sampleInput, {
    fetchImpl: mockFetch,
  });

  assert.equal(ok, true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, DEFAULT_GOOGLE_SHEET_WEBHOOK_URL);
  assert.equal(calls[0].init?.method, 'POST');
  assert.equal(calls[0].init?.mode, 'no-cors');
  assert.equal(calls[0].init?.redirect, 'follow');
  assert.deepEqual(calls[0].init?.headers, {
    'Content-Type': 'text/plain;charset=utf-8',
  });

  const parsedBody = JSON.parse(String(calls[0].init?.body));
  assert.equal(parsedBody.booking_code, 'NV-20261220-8F2A');
  assert.equal(parsedBody.client_name, 'Nadia');

  const failingFetch = (async () => {
    throw new Error('Network offline');
  }) as unknown as typeof fetch;

  const okOnFailure = await syncBookingToGoogleSheet(sampleReceipt, sampleInput, {
    fetchImpl: failingFetch,
    waitBudgetMs: 0,
  });
  assert.equal(okOnFailure, false);

  let delayedCompleted = false;
  const delayedFetch = (async () => {
    await new Promise((r) => setTimeout(r, 40));
    delayedCompleted = true;
    return new Response(null, { status: 200 });
  }) as typeof fetch;

  const okDelayed = await syncBookingToGoogleSheet(sampleReceipt, sampleInput, {
    fetchImpl: delayedFetch,
  });
  assert.equal(okDelayed, true);
  assert.equal(delayedCompleted, true);
});
