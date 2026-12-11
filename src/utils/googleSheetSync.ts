import type { BookingReceipt, BookingSubmissionInput } from '../types/studio';

export const DEFAULT_GOOGLE_SHEET_WEBHOOK_URL =
  'https://script.google.com/macros/s/AKfycbzg6jAHiSmFm9QzKxGZ5ltY72CbD1H1neLP0SksLAJRymM5ykS7BVtBxOAFYJnaQYIayg/exec';

export interface GoogleSheetBookingPayload {
  booking_code: string;
  booking_date: string;
  session_time: string;
  package_name: string;
  client_name: string;
  partner_or_brand: string;
  client_whatsapp: string;
  client_email: string;
  client_instagram: string;
  event_location: string;
  notes: string;
  status: string;
}

export function resolveGoogleSheetWebhookUrl(envOverride?: string): string | null {
  const trimmed = envOverride?.trim() ?? '';
  if (trimmed.toLowerCase() === 'off' || trimmed.toLowerCase() === 'disabled') {
    return null;
  }

  let candidate = trimmed || DEFAULT_GOOGLE_SHEET_WEBHOOK_URL;
  if (/^[A-Za-z0-9_-]{20,}$/.test(candidate)) {
    candidate = `https://script.google.com/macros/s/${candidate}/exec`;
  } else if (candidate.startsWith('script.google.com/')) {
    candidate = `https://${candidate}`;
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:') {
      return DEFAULT_GOOGLE_SHEET_WEBHOOK_URL;
    }
    return parsed.toString();
  } catch {
    return DEFAULT_GOOGLE_SHEET_WEBHOOK_URL;
  }
}

export function buildGoogleSheetBookingPayload(
  receipt: BookingReceipt,
  input: BookingSubmissionInput
): GoogleSheetBookingPayload {
  return {
    booking_code: receipt.booking_code,
    booking_date: receipt.booking_date,
    session_time: receipt.session_time || input.session_time,
    package_name: receipt.package_name || input.package_name.trim(),
    client_name: input.client_name.trim(),
    partner_or_brand: input.partner_or_brand.trim(),
    client_whatsapp: input.client_whatsapp.trim(),
    client_email: input.client_email.trim(),
    client_instagram: input.client_instagram.trim(),
    event_location: input.event_location.trim(),
    notes: input.notes.trim(),
    status: receipt.status || 'pending',
  };
}

export async function syncBookingToGoogleSheet(
  receipt: BookingReceipt,
  input: BookingSubmissionInput,
  options?: {
    webhookUrl?: string | null;
    fetchImpl?: typeof fetch;
    timeoutMs?: number;
    waitBudgetMs?: number;
  }
): Promise<boolean> {
  const targetUrl =
    options?.webhookUrl === undefined
      ? resolveGoogleSheetWebhookUrl()
      : options.webhookUrl;

  if (!targetUrl) return false;

  const fetchFn = options?.fetchImpl ?? (typeof fetch === 'function' ? fetch : null);
  if (!fetchFn) return false;

  const payload = buildGoogleSheetBookingPayload(receipt, input);
  const timeoutMs = options?.timeoutMs ?? 15000;
  const waitBudgetMs = options?.waitBudgetMs ?? 8000;
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer =
    controller && timeoutMs > 0
      ? setTimeout(() => {
          controller.abort();
        }, timeoutMs)
      : null;

  let waitTimer: ReturnType<typeof setTimeout> | null = null;

  const requestPromise = fetchFn(targetUrl, {
    method: 'POST',
    mode: 'no-cors',
    redirect: 'follow',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify(payload),
    signal: controller?.signal,
  })
    .then(() => true)
    .catch(() => false)
    .finally(() => {
      if (timer) clearTimeout(timer);
      if (waitTimer) clearTimeout(waitTimer);
    });

  if (waitBudgetMs <= 0) {
    return requestPromise;
  }

  return Promise.race<boolean>([
    requestPromise,
    new Promise<boolean>((resolve) => {
      waitTimer = setTimeout(() => resolve(true), waitBudgetMs);
    }),
  ]);
}
