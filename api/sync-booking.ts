const DEFAULT_GOOGLE_SHEET_WEBHOOK_URL =
  'https://script.google.com/macros/s/AKfycbzg6jAHiSmFm9QzKxGZ5ltY72CbD1H1neLP0SksLAJRymM5ykS7BVtBxOAFYJnaQYIayg/exec';

interface VercelApiRequest {
  method?: string;
  body?: unknown;
  on?: (event: string, listener: (chunk: unknown) => void) => void;
}

interface VercelApiResponse {
  status: (code: number) => VercelApiResponse;
  json: (body: unknown) => void;
  setHeader: (name: string, value: string) => void;
}

interface SheetBookingPayload {
  action: 'sync_booking';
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

function getEnvVar(name: string): string | undefined {
  const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
  return proc?.env?.[name];
}

function resolveAllowedAppsScriptUrl(rawValue?: string): string {
  const trimmed = rawValue?.trim() ?? '';
  if (!trimmed) return DEFAULT_GOOGLE_SHEET_WEBHOOK_URL;

  let candidate = trimmed;
  if (/^[A-Za-z0-9_-]{20,}$/.test(candidate)) {
    candidate = `https://script.google.com/macros/s/${candidate}/exec`;
  } else if (candidate.startsWith('script.google.com/')) {
    candidate = `https://${candidate}`;
  }

  try {
    const parsed = new URL(candidate);
    if (
      parsed.protocol === 'https:' &&
      parsed.hostname === 'script.google.com' &&
      parsed.pathname.startsWith('/macros/s/')
    ) {
      return parsed.toString();
    }
  } catch {
    // Fall back to verified studio Apps Script endpoint
  }

  return DEFAULT_GOOGLE_SHEET_WEBHOOK_URL;
}

function sanitizeField(value: unknown, maxLength = 300): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLength);
}

function sanitizeMoney(value: unknown): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round(num);
}

function sanitizeSafeProofUrl(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim().slice(0, 500);
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

function parseAndValidatePayload(rawBody: unknown): SheetBookingPayload | null {
  let obj: Record<string, unknown> | null = null;
  if (typeof rawBody === 'string') {
    try {
      const parsed = JSON.parse(rawBody);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        obj = parsed as Record<string, unknown>;
      }
    } catch {
      return null;
    }
  } else if (rawBody && typeof rawBody === 'object' && !Array.isArray(rawBody)) {
    obj = rawBody as Record<string, unknown>;
  }

  if (!obj) return null;

  const booking_code = sanitizeField(obj.booking_code, 64);
  const booking_date = sanitizeField(obj.booking_date, 32);
  const client_name = sanitizeField(obj.client_name, 160);

  if (!booking_code || !booking_date || !client_name) {
    return null;
  }

  const dpPercentageRaw = Number(obj.dp_percentage);
  const dp_percentage =
    dpPercentageRaw === 50 || dpPercentageRaw === 100 || dpPercentageRaw === 30
      ? dpPercentageRaw
      : 30;

  return {
    action: 'sync_booking',
    booking_code,
    booking_date,
    session_time: sanitizeField(obj.session_time, 80),
    package_name: sanitizeField(obj.package_name, 160),
    client_name,
    partner_or_brand: sanitizeField(obj.partner_or_brand, 160),
    client_whatsapp: sanitizeField(obj.client_whatsapp, 64),
    client_email: sanitizeField(obj.client_email, 160),
    client_instagram: sanitizeField(obj.client_instagram, 120),
    event_location: sanitizeField(obj.event_location, 240),
    notes: sanitizeField(obj.notes, 1000),
    status: sanitizeField(obj.status, 32) || 'pending',
    package_price_idr: sanitizeMoney(obj.package_price_idr),
    payment_option: sanitizeField(obj.payment_option, 24) || 'dp_30',
    payment_option_label: sanitizeField(obj.payment_option_label, 48) || 'DP 30%',
    dp_percentage,
    dp_amount_idr: sanitizeMoney(obj.dp_amount_idr),
    remaining_amount_idr: sanitizeMoney(obj.remaining_amount_idr),
    payment_status: sanitizeField(obj.payment_status, 32) || 'unpaid',
    payment_status_label: sanitizeField(obj.payment_status_label, 64) || 'Belum Upload Bukti',
    payment_sender_name: sanitizeField(obj.payment_sender_name, 160),
    payment_proof_url: sanitizeSafeProofUrl(obj.payment_proof_url),
  };
}

async function readRawBody(req: VercelApiRequest): Promise<string> {
  if (typeof req.on !== 'function') return '';
  return new Promise((resolve) => {
    const chunks: string[] = [];
    let total = 0;
    let settled = false;
    const finish = (val: string) => {
      if (!settled) {
        settled = true;
        resolve(val);
      }
    };
    req.on!('data', (chunk: unknown) => {
      const text = typeof chunk === 'string' ? chunk : String(chunk ?? '');
      total += text.length;
      if (total > 32768) {
        finish('');
        return;
      }
      chunks.push(text);
    });
    req.on!('end', () => finish(chunks.join('')));
    req.on!('error', () => finish(''));
  });
}

async function postToAppsScript(
  targetUrl: string,
  payload: SheetBookingPayload
): Promise<{ ok: boolean; status: number }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 14000);
  try {
    const response = await fetch(targetUrl, {
      method: 'POST',
      redirect: 'follow',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    const text = await response.text();
    let parsedOk = response.ok;
    try {
      const json = JSON.parse(text) as { ok?: unknown };
      if (typeof json.ok === 'boolean') {
        parsedOk = json.ok;
      }
    } catch {
      // Non-JSON response fallback relies on HTTP status
    }

    return { ok: response.ok && parsedOk, status: response.status };
  } catch {
    return { ok: false, status: 502 };
  } finally {
    clearTimeout(timer);
  }
}

export default async function handler(req: VercelApiRequest, res: VercelApiResponse): Promise<void> {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, error: 'Method not allowed' });
    return;
  }

  const rawBody = req.body !== undefined ? req.body : await readRawBody(req);
  const payload = parseAndValidatePayload(rawBody);
  if (!payload) {
    res.status(400).json({ ok: false, error: 'Invalid booking payload' });
    return;
  }

  const webhookEnv =
    getEnvVar('GOOGLE_SHEET_WEBHOOK_URL') || getEnvVar('VITE_GOOGLE_SHEET_WEBHOOK_URL');
  if (
    webhookEnv &&
    (webhookEnv.trim().toLowerCase() === 'off' || webhookEnv.trim().toLowerCase() === 'disabled')
  ) {
    res.status(200).json({ ok: false, skipped: true });
    return;
  }

  const targetUrl = resolveAllowedAppsScriptUrl(webhookEnv);
  let result = await postToAppsScript(targetUrl, payload);
  if (!result.ok) {
    result = await postToAppsScript(targetUrl, payload);
  }

  if (!result.ok) {
    res.status(502).json({ ok: false, error: 'Google Sheet sync failed' });
    return;
  }

  res.status(200).json({ ok: true });
}
