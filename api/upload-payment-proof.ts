const DEFAULT_GOOGLE_SHEET_WEBHOOK_URL =
  'https://script.google.com/macros/s/AKfycbzg6jAHiSmFm9QzKxGZ5ltY72CbD1H1neLP0SksLAJRymM5ykS7BVtBxOAFYJnaQYIayg/exec';

const ALLOWED_PROOF_MIME_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const MAX_BASE64_LENGTH = 3_600_000; // ~2.6 MB binary limit after client JPEG compression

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

interface UploadProofPayload {
  action: 'upload_payment_proof';
  booking_code: string;
  booking_date: string;
  client_name: string;
  package_name: string;
  payment_option: string;
  payment_option_label: string;
  dp_amount_idr: number;
  sender_name: string;
  file_name: string;
  mime_type: string;
  file_base64: string;
  drive_folder_id: string;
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

function sanitizeField(value: unknown, maxLength = 200): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLength);
}

function sanitizeMoney(value: unknown): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round(num);
}

function sanitizeSafeFileName(raw: unknown, bookingCode: string): string {
  const base = typeof raw === 'string' ? raw.trim() : '';
  const cleaned = base
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 120);
  return cleaned || `${bookingCode}_bukti_tf.jpg`;
}

function parseAndValidateUploadPayload(rawBody: unknown): UploadProofPayload | null {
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
  const client_name = sanitizeField(obj.client_name, 160);
  const mime_type = sanitizeField(obj.mime_type, 64).toLowerCase();
  const rawBase64 = typeof obj.file_base64 === 'string' ? obj.file_base64.trim() : '';

  if (!booking_code || !client_name || !ALLOWED_PROOF_MIME_TYPES.has(mime_type)) {
    return null;
  }

  if (
    !rawBase64 ||
    rawBase64.length > MAX_BASE64_LENGTH ||
    !/^[A-Za-z0-9+/=]+$/.test(rawBase64)
  ) {
    return null;
  }

  const rawFolderId = sanitizeField(getEnvVar('GOOGLE_DRIVE_PROOF_FOLDER_ID'), 120);
  const drive_folder_id = /^[A-Za-z0-9_-]{10,}$/.test(rawFolderId) ? rawFolderId : '';

  return {
    action: 'upload_payment_proof',
    booking_code,
    booking_date: sanitizeField(obj.booking_date, 32),
    client_name,
    package_name: sanitizeField(obj.package_name, 160),
    payment_option: sanitizeField(obj.payment_option, 24) || 'dp_30',
    payment_option_label: sanitizeField(obj.payment_option_label, 48) || 'DP 30%',
    dp_amount_idr: sanitizeMoney(obj.dp_amount_idr),
    sender_name: sanitizeField(obj.sender_name, 160),
    file_name: sanitizeSafeFileName(obj.file_name, booking_code),
    mime_type: mime_type === 'image/jpg' ? 'image/jpeg' : mime_type,
    file_base64: rawBase64,
    drive_folder_id,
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
      if (total > MAX_BASE64_LENGTH + 65536) {
        finish('');
        return;
      }
      chunks.push(text);
    });
    req.on!('end', () => finish(chunks.join('')));
    req.on!('error', () => finish(''));
  });
}

function isSafeHttpUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

async function postProofToAppsScript(
  targetUrl: string,
  payload: UploadProofPayload
): Promise<{ ok: boolean; fileUrl?: string; fileId?: string; error?: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);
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
    try {
      const json = JSON.parse(text) as {
        ok?: unknown;
        fileUrl?: unknown;
        fileId?: unknown;
        error?: unknown;
      };
      if (response.ok && json.ok === true && isSafeHttpUrl(json.fileUrl)) {
        return {
          ok: true,
          fileUrl: json.fileUrl,
          fileId: typeof json.fileId === 'string' ? json.fileId : '',
        };
      }
      return {
        ok: false,
        error:
          typeof json.error === 'string'
            ? json.error
            : 'Google Apps Script belum mengembalikan URL Google Drive.',
      };
    } catch {
      return {
        ok: false,
        error: 'Respons Google Apps Script tidak sesuai format JSON.',
      };
    }
  } catch {
    return {
      ok: false,
      error: 'Koneksi ke Google Drive / Apps Script terputus.',
    };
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
  const payload = parseAndValidateUploadPayload(rawBody);
  if (!payload) {
    res.status(400).json({ ok: false, error: 'Data bukti transfer tidak valid atau terlalu besar.' });
    return;
  }

  const webhookEnv =
    getEnvVar('GOOGLE_SHEET_WEBHOOK_URL') || getEnvVar('VITE_GOOGLE_SHEET_WEBHOOK_URL');
  const targetUrl = resolveAllowedAppsScriptUrl(webhookEnv);

  let result = await postProofToAppsScript(targetUrl, payload);
  if (!result.ok) {
    result = await postProofToAppsScript(targetUrl, payload);
  }

  if (!result.ok || !result.fileUrl) {
    res.status(502).json({
      ok: false,
      error:
        result.error ||
        'Gagal menyimpan bukti transfer ke Google Drive. Periksa deploy Google Apps Script.',
    });
    return;
  }

  res.status(200).json({
    ok: true,
    fileUrl: result.fileUrl,
    fileId: result.fileId ?? '',
    fileName: payload.file_name,
  });
}
