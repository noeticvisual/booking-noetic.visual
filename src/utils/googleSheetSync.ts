import type { BookingReceipt, BookingRecord, BookingSubmissionInput } from '../types/studio';
import { getPaymentOptionLabel, getPaymentStatusLabel } from './paymentSchedule';

export const DEFAULT_GOOGLE_SHEET_WEBHOOK_URL =
  'https://script.google.com/macros/s/AKfycbzg6jAHiSmFm9QzKxGZ5ltY72CbD1H1neLP0SksLAJRymM5ykS7BVtBxOAFYJnaQYIayg/exec';

export const DEFAULT_GOOGLE_SHEET_PROXY_PATH = '/api/sync-booking';

export interface GoogleSheetBookingPayload {
  action?: 'sync_booking';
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
  package_price_idr: number;
  payment_option: string;
  payment_option_label: string;
  dp_percentage: number;
  dp_amount_idr: number;
  remaining_amount_idr: number;
  payment_status: string;
  payment_status_label: string;
  payment_sender_name: string;
  payment_proof_url: string;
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
  const paymentOption = receipt.payment_option ?? input.payment_option ?? 'dp_30';
  const dpPercentage =
    receipt.dp_percentage ??
    (paymentOption === 'full' ? 100 : paymentOption === 'dp_50' ? 50 : 30);
  const packagePriceIdr = Math.max(0, Math.round(receipt.package_price_idr ?? 0));
  const dpAmountIdr = Math.max(0, Math.round(receipt.dp_amount_idr ?? 0));
  const remainingAmountIdr = Math.max(
    0,
    Math.round(receipt.remaining_amount_idr ?? Math.max(0, packagePriceIdr - dpAmountIdr))
  );
  const paymentStatus = receipt.payment_status ?? 'unpaid';

  return {
    action: 'sync_booking',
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
    package_price_idr: packagePriceIdr,
    payment_option: paymentOption,
    payment_option_label: getPaymentOptionLabel(paymentOption),
    dp_percentage: dpPercentage,
    dp_amount_idr: dpAmountIdr,
    remaining_amount_idr: remainingAmountIdr,
    payment_status: paymentStatus,
    payment_status_label: getPaymentStatusLabel(paymentStatus),
    payment_sender_name: (receipt.payment_sender_name ?? '').trim(),
    payment_proof_url: (receipt.payment_proof_url ?? '').trim(),
  };
}

export function buildGoogleSheetPayloadFromRecord(
  booking: BookingRecord
): { receipt: BookingReceipt; input: BookingSubmissionInput } {
  const receipt: BookingReceipt = {
    booking_code: booking.booking_code,
    booking_date: booking.booking_date,
    package_name: booking.package_name,
    status: booking.status,
    client_name: booking.client_name,
    session_time: booking.session_time,
    event_location: booking.event_location,
    client_whatsapp: booking.client_whatsapp,
    package_price_idr: booking.package_price_idr ?? 0,
    payment_option: booking.payment_option ?? 'dp_30',
    dp_percentage: booking.dp_percentage ?? 30,
    dp_amount_idr: booking.dp_amount_idr ?? 0,
    remaining_amount_idr: booking.remaining_amount_idr ?? 0,
    payment_status: booking.payment_status ?? 'unpaid',
    payment_proof_url: booking.payment_proof_url ?? '',
    payment_proof_name: booking.payment_proof_name ?? '',
    payment_sender_name: booking.payment_sender_name ?? '',
  };
  const input: BookingSubmissionInput = {
    booking_date: booking.booking_date,
    session_time: booking.session_time,
    package_id: booking.package_id,
    package_name: booking.package_name,
    payment_option: booking.payment_option ?? 'dp_30',
    client_name: booking.client_name,
    partner_or_brand: booking.partner_or_brand,
    client_whatsapp: booking.client_whatsapp,
    client_email: booking.client_email,
    client_instagram: booking.client_instagram,
    event_location: booking.event_location,
    notes: booking.notes,
  };
  return { receipt, input };
}

function getDefaultProxyPath(): string | null {
  if (typeof window === 'undefined') return null;
  const protocol = window.location?.protocol ?? '';
  if (protocol === 'http:' || protocol === 'https:') {
    return DEFAULT_GOOGLE_SHEET_PROXY_PATH;
  }
  return null;
}

async function trySameOriginProxy(
  proxyPath: string,
  payload: GoogleSheetBookingPayload,
  fetchFn: typeof fetch,
  signal?: AbortSignal
): Promise<'synced' | 'unavailable' | 'failed'> {
  try {
    const response = await fetchFn(proxyPath, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      keepalive: true,
      signal,
    });

    if (response.status === 404 || response.status === 405) {
      return 'unavailable';
    }

    if (!response.ok) {
      return 'failed';
    }

    try {
      const json = (await response.json()) as { ok?: unknown };
      if (json && json.ok === false) {
        return 'failed';
      }
    } catch {
      // Treat 2xx without JSON body as synced
    }

    return 'synced';
  } catch {
    return 'unavailable';
  }
}

export async function syncBookingToGoogleSheet(
  receipt: BookingReceipt,
  input: BookingSubmissionInput,
  options?: {
    webhookUrl?: string | null;
    proxyUrl?: string | null;
    fetchImpl?: typeof fetch;
    timeoutMs?: number;
    waitBudgetMs?: number;
    strictConfirmation?: boolean;
  }
): Promise<boolean> {
  const targetUrl =
    options?.webhookUrl === undefined
      ? resolveGoogleSheetWebhookUrl()
      : options.webhookUrl;

  if (!targetUrl) return false;

  const fetchFn = options?.fetchImpl ?? (typeof fetch === 'function' ? fetch : null);
  if (!fetchFn) return false;

  const proxyUrl =
    options?.proxyUrl === undefined ? getDefaultProxyPath() : options.proxyUrl;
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

  const runSync = async (): Promise<boolean> => {
    if (proxyUrl) {
      const proxyResult = await trySameOriginProxy(
        proxyUrl,
        payload,
        fetchFn,
        controller?.signal
      );
      if (proxyResult === 'synced') return true;
      if (proxyResult === 'failed' && options?.strictConfirmation) {
        return false;
      }
    }

    try {
      await fetchFn(targetUrl, {
        method: 'POST',
        mode: 'no-cors',
        redirect: 'follow',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8',
        },
        body: JSON.stringify(payload),
        signal: controller?.signal,
      });
      return true;
    } catch {
      return false;
    }
  };

  const requestPromise = runSync().finally(() => {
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
