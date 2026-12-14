import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGoogleSheetBookingPayload,
  buildGoogleSheetPayloadFromRecord,
  DEFAULT_GOOGLE_SHEET_WEBHOOK_URL,
  resolveGoogleSheetWebhookUrl,
  syncBookingToGoogleSheet,
} from './googleSheetSync';
import type { BookingReceipt, BookingRecord, BookingSubmissionInput } from '../types/studio';
import apiSyncHandler from '../../api/sync-booking';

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

test('syncBookingToGoogleSheet uses same-origin proxy first and falls back to Apps Script on 404', async () => {
  const proxySuccessCalls: string[] = [];
  const proxyOkFetch = (async (input: RequestInfo | URL) => {
    proxySuccessCalls.push(String(input));
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;

  const okViaProxy = await syncBookingToGoogleSheet(sampleReceipt, sampleInput, {
    proxyUrl: '/api/sync-booking',
    fetchImpl: proxyOkFetch,
  });
  assert.equal(okViaProxy, true);
  assert.deepEqual(proxySuccessCalls, ['/api/sync-booking']);

  const fallbackCalls: string[] = [];
  const proxy404Fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    fallbackCalls.push(url);
    if (url === '/api/sync-booking') {
      return new Response('Not Found', { status: 404 });
    }
    return new Response(null, { status: 200 });
  }) as typeof fetch;

  const okViaFallback = await syncBookingToGoogleSheet(sampleReceipt, sampleInput, {
    proxyUrl: '/api/sync-booking',
    fetchImpl: proxy404Fetch,
  });
  assert.equal(okViaFallback, true);
  assert.deepEqual(fallbackCalls, ['/api/sync-booking', DEFAULT_GOOGLE_SHEET_WEBHOOK_URL]);

  const strictFailFetch = (async () =>
    new Response(JSON.stringify({ ok: false }), {
      status: 502,
      headers: { 'Content-Type': 'application/json' },
    })) as typeof fetch;

  const strictFailed = await syncBookingToGoogleSheet(sampleReceipt, sampleInput, {
    proxyUrl: '/api/sync-booking',
    fetchImpl: strictFailFetch,
    strictConfirmation: true,
    waitBudgetMs: 0,
  });
  assert.equal(strictFailed, false);
});

test('buildGoogleSheetPayloadFromRecord maps BookingRecord accurately', () => {
  const record: BookingRecord = {
    id: 'bk-1',
    booking_code: 'NV-261219-28D4',
    booking_date: '2026-12-19',
    session_time: '14:00 WIB',
    package_id: 'pkg-1',
    package_name: 'Self Potret — Gold',
    client_name: 'najla nur syifa',
    partner_or_brand: '',
    client_whatsapp: '085159773142',
    client_email: 'lalanajlanursyifa@gmail.com',
    client_instagram: '@lanyueo / @raspberryu',
    event_location: 'bukittinggi',
    notes: '',
    admin_note: '',
    status: 'confirmed',
    created_at: '2026-12-12T10:00:00Z',
    updated_at: '2026-12-12T10:00:00Z',
  };

  const mapped = buildGoogleSheetPayloadFromRecord(record);
  const payload = buildGoogleSheetBookingPayload(mapped.receipt, mapped.input);
  assert.equal(payload.booking_code, 'NV-261219-28D4');
  assert.equal(payload.client_name, 'najla nur syifa');
  assert.equal(payload.status, 'confirmed');
  assert.equal(payload.event_location, 'bukittinggi');
});

test('api/sync-booking validates method and payload, and retries once on upstream hiccup', async () => {
  const makeMockRes = () => {
    const out = { statusCode: 0, body: null as unknown, headers: {} as Record<string, string> };
    const res = {
      setHeader(name: string, value: string) {
        out.headers[name] = value;
      },
      status(code: number) {
        out.statusCode = code;
        return res;
      },
      json(payload: unknown) {
        out.body = payload;
      },
    };
    return { res, out };
  };

  const rMethod = makeMockRes();
  await apiSyncHandler({ method: 'GET' }, rMethod.res);
  assert.equal(rMethod.out.statusCode, 405);

  const rBad = makeMockRes();
  await apiSyncHandler({ method: 'POST', body: { client_name: 'No Code' } }, rBad.res);
  assert.equal(rBad.out.statusCode, 400);

  const origFetch = globalThis.fetch;
  let attempts = 0;
  globalThis.fetch = (async () => {
    attempts += 1;
    if (attempts === 1) {
      return new Response(JSON.stringify({ ok: false }), { status: 500 });
    }
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  }) as typeof fetch;

  try {
    const rOk = makeMockRes();
    await apiSyncHandler(
      {
        method: 'POST',
        body: {
          booking_code: 'NV-261219-28D4',
          booking_date: '2026-12-19',
          client_name: 'najla nur syifa',
        },
      },
      rOk.res
    );
    assert.equal(rOk.out.statusCode, 200);
    assert.deepEqual(rOk.out.body, { ok: true });
    assert.equal(attempts, 2);
  } finally {
    globalThis.fetch = origFetch;
  }
});


