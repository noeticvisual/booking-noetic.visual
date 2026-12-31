import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  createDefaultSeedBookings,
  DEFAULT_PACKAGES,
  DEFAULT_SITE_SETTINGS,
  PORTFOLIO_SHOWCASE,
} from '../data/defaultSeed';
import type {
  BookingRecord,
  BookingReceipt,
  BookingStatus,
  BookingSubmissionInput,
  PaymentOption,
  PaymentStatus,
  PhotographyPackage,
  PortfolioShowcaseItem,
  PublicCalendarEntry,
  SiteSettings,
} from '../types/studio';
import { getTodayWibDateString, parseIsoDateParts } from '../utils/dates';
import { compressGalleryImageFile, isSafeImageSource } from '../utils/imageMedia';
import {
  calculatePaymentAmounts,
  getPaymentOptionLabel,
  resolvePaymentOptionForDate,
} from '../utils/paymentSchedule';
import {
  FULL_DAY_SLOT_KEY,
  formatSlotLabel,
  isSlotConflicting,
  normalizeSlotTimeKey,
} from '../utils/slotUtils';
import {
  buildGoogleSheetPayloadFromRecord,
  resolveGoogleSheetWebhookUrl,
  syncBookingToGoogleSheet,
} from '../utils/googleSheetSync';
import { readMediaKv, writeMediaKv } from './mediaStore';

const STORAGE_KEYS = {
  settings: 'noetic_visual_site_settings_v2',
  packages: 'noetic_visual_packages_v2',
  bookings: 'noetic_visual_bookings_v2',
  localAdmin: 'noetic_visual_local_admin_v1',
  localAdminSession: 'noetic_visual_local_admin_session_v1',
  rememberedAdminEmail: 'noetic_visual_remembered_admin_email_v1',
  syncPing: 'noetic_visual_sync_ping_v1',
};

const MEDIA_KEYS = {
  heroImages: 'hero_images_v1',
  portfolioPhotos: 'portfolio_photos_v1',
};

const SYNC_CHANNEL_NAME = 'noetic_visual_sync_v1';
const LOCAL_SESSION_DURATION_MS = 30 * 24 * 60 * 60 * 1000;

interface HeroImagesRecord {
  hero_image_main: string;
  hero_image_secondary: string;
  hero_image_tertiary: string;
}

interface StoredLocalAdminSession {
  email: string;
  token: string;
  expiresAt: number;
}

const ACTIVE_CALENDAR_STATUSES = new Set<BookingStatus>(['pending', 'confirmed', 'blocked']);

let cachedSupabaseClient: SupabaseClient | null | undefined;
let memoryLocalAdminSession: { authenticated: boolean; email: string } | null = null;

function getSupabaseEnv(): { url: string; anonKey: string } | null {
  const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
  const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';
  if (!url || !anonKey) return null;
  return { url, anonKey };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseEnv() !== null;
}

function getSupabase(): SupabaseClient | null {
  if (cachedSupabaseClient !== undefined) return cachedSupabaseClient;
  const env = getSupabaseEnv();
  if (!env) {
    cachedSupabaseClient = null;
    return null;
  }
  cachedSupabaseClient = createClient(env.url, env.anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey: 'noetic_visual_supabase_auth_v1',
    },
  });
  return cachedSupabaseClient;
}

function notifyStudioSync(scope: 'bookings' | 'packages' | 'settings' | 'portfolio'): void {
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
      channel.postMessage({ scope, ts: Date.now() });
      channel.close();
    }
  } catch {
    // Ignore BroadcastChannel unavailability
  }
  try {
    window.localStorage.setItem(STORAGE_KEYS.syncPing, JSON.stringify({ scope, ts: Date.now() }));
  } catch {
    // Ignore storage quota issues
  }
}

function readJsonStorage<T>(key: string, fallback: () => T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) {
      const seed = fallback();
      window.localStorage.setItem(key, JSON.stringify(seed));
      return seed;
    }
    return JSON.parse(raw) as T;
  } catch {
    return fallback();
  }
}

function writeJsonStorage<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in restricted contexts
  }
}

function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

function generateBookingCode(bookingDate: string): string {
  const datePart = bookingDate.replace(/-/g, '').slice(2);
  const hex = generateUuid().replace(/-/g, '').slice(0, 4).toUpperCase();
  return `NV-${datePart}-${hex}`;
}

async function hashPasscodeWithSalt(password: string, saltHex: string): Promise<string> {
  const encoded = new TextEncoder().encode(`${saltHex}:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function generateSaltHex(): string {
  const arr = new Uint8Array(16);
  crypto.getRandomValues(arr);
  return Array.from(arr)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function readPersistedLocalAdminSession(): { authenticated: boolean; email: string } | null {
  if (memoryLocalAdminSession?.authenticated) {
    return memoryLocalAdminSession;
  }
  try {
    const rawSession = window.localStorage.getItem(STORAGE_KEYS.localAdminSession);
    const rawCred = window.localStorage.getItem(STORAGE_KEYS.localAdmin);
    if (!rawSession || !rawCred) return null;
    const session = JSON.parse(rawSession) as StoredLocalAdminSession;
    const cred = JSON.parse(rawCred) as StoredLocalAdminCredential;
    if (
      session &&
      cred &&
      typeof session.email === 'string' &&
      session.email === cred.email &&
      typeof session.expiresAt === 'number' &&
      session.expiresAt > Date.now()
    ) {
      memoryLocalAdminSession = { authenticated: true, email: session.email };
      return memoryLocalAdminSession;
    }
    window.localStorage.removeItem(STORAGE_KEYS.localAdminSession);
    return null;
  } catch {
    return null;
  }
}

function persistLocalAdminSession(email: string, remember: boolean): void {
  memoryLocalAdminSession = { authenticated: true, email };
  try {
    window.localStorage.setItem(STORAGE_KEYS.rememberedAdminEmail, email);
    if (remember) {
      const payload: StoredLocalAdminSession = {
        email,
        token: generateUuid(),
        expiresAt: Date.now() + LOCAL_SESSION_DURATION_MS,
      };
      window.localStorage.setItem(STORAGE_KEYS.localAdminSession, JSON.stringify(payload));
    } else {
      window.localStorage.removeItem(STORAGE_KEYS.localAdminSession);
    }
  } catch {
    // Ignore storage issues
  }
}

export function getRememberedAdminEmail(): string {
  try {
    return window.localStorage.getItem(STORAGE_KEYS.rememberedAdminEmail) ?? '';
  } catch {
    return '';
  }
}

function assertLocalPreviewAdmin(): { email: string } {
  const session = readPersistedLocalAdminSession();
  if (!session?.authenticated) {
    throw new Error('ADMIN_UNAUTHORIZED');
  }
  return { email: session.email };
}

async function assertSupabaseAdmin(sb: SupabaseClient): Promise<{ email: string }> {
  const { data, error } = await sb.auth.getSession();
  if (error || !data.session) {
    throw new Error('ADMIN_UNAUTHORIZED');
  }
  const role = data.session.user.app_metadata?.role;
  if (role !== 'admin') {
    throw new Error('ADMIN_FORBIDDEN');
  }
  return { email: data.session.user.email ?? 'admin@noetic.visual' };
}

export async function getSiteSettings(): Promise<SiteSettings> {
  const sb = getSupabase();
  if (sb) {
    const { data, error } = await sb
      .from('site_settings')
      .select('*')
      .eq('id', 1)
      .maybeSingle();
    if (error) throw error;
    if (data) return { ...DEFAULT_SITE_SETTINGS, ...(data as Partial<SiteSettings>) };
    return { ...DEFAULT_SITE_SETTINGS };
  }

  const stored = readJsonStorage<SiteSettings>(STORAGE_KEYS.settings, () => ({
    ...DEFAULT_SITE_SETTINGS,
  }));
  const heroOverrides = await readMediaKv<HeroImagesRecord>(MEDIA_KEYS.heroImages);
  return {
    ...DEFAULT_SITE_SETTINGS,
    ...stored,
    ...(heroOverrides ?? {}),
  };
}

export async function updateSiteSettings(patch: Partial<SiteSettings>): Promise<SiteSettings> {
  const sb = getSupabase();
  if (sb) {
    await assertSupabaseAdmin(sb);
    const current = await getSiteSettings();
    const payload = {
      ...current,
      ...patch,
      id: 1,
      updated_at: new Date().toISOString(),
    };
    const { data, error } = await sb
      .from('site_settings')
      .upsert(payload, { onConflict: 'id' })
      .select('*')
      .single();
    if (error) throw error;
    notifyStudioSync('settings');
    return { ...DEFAULT_SITE_SETTINGS, ...(data as Partial<SiteSettings>) };
  }

  assertLocalPreviewAdmin();
  const current = await getSiteSettings();
  const next: SiteSettings = {
    ...current,
    ...patch,
    id: 1,
    updated_at: new Date().toISOString(),
  };

  // Persist potentially large uploaded hero images in IndexedDB so localStorage never overflows
  const heroRecord: HeroImagesRecord = {
    hero_image_main: next.hero_image_main,
    hero_image_secondary: next.hero_image_secondary,
    hero_image_tertiary: next.hero_image_tertiary,
  };
  await writeMediaKv(MEDIA_KEYS.heroImages, heroRecord);

  // Keep lightweight reference in localStorage (skip giant inline data URLs inside localStorage)
  const lightSettings: SiteSettings = {
    ...next,
    hero_image_main: next.hero_image_main.startsWith('data:')
      ? DEFAULT_SITE_SETTINGS.hero_image_main
      : next.hero_image_main,
    hero_image_secondary: next.hero_image_secondary.startsWith('data:')
      ? DEFAULT_SITE_SETTINGS.hero_image_secondary
      : next.hero_image_secondary,
    hero_image_tertiary: next.hero_image_tertiary.startsWith('data:')
      ? DEFAULT_SITE_SETTINGS.hero_image_tertiary
      : next.hero_image_tertiary,
  };
  writeJsonStorage(STORAGE_KEYS.settings, lightSettings);
  notifyStudioSync('settings');
  return next;
}

export async function uploadStudioImageFromGallery(
  file: File,
  folder: 'hero' | 'portfolio'
): Promise<string> {
  const sb = getSupabase();
  if (sb) {
    await assertSupabaseAdmin(sb);
  } else {
    assertLocalPreviewAdmin();
  }

  const compressed = await compressGalleryImageFile(file, {
    maxDimension: folder === 'hero' ? 1600 : 1400,
    quality: 0.84,
  });

  if (sb) {
    const objectPath = `${folder}/${generateUuid()}.jpg`;
    const { error: uploadError } = await sb.storage
      .from('studio-media')
      .upload(objectPath, compressed.blob, {
        contentType: compressed.mimeType,
        upsert: false,
      });

    if (!uploadError) {
      const { data: publicData } = sb.storage.from('studio-media').getPublicUrl(objectPath);
      if (publicData?.publicUrl) {
        return publicData.publicUrl;
      }
    }
    // Fallback to storing compressed raster image directly in PostgreSQL if Storage bucket isn't provisioned yet
  }

  return compressed.dataUrl;
}

function normalizeAlbumImages(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((src): src is string => typeof src === 'string' && isSafeImageSource(src));
}

function normalizePortfolioItem(item: PortfolioShowcaseItem): PortfolioShowcaseItem {
  return {
    ...item,
    album_images: normalizeAlbumImages(item.album_images),
  };
}

export async function getActivePortfolioPhotos(): Promise<PortfolioShowcaseItem[]> {
  const sb = getSupabase();
  if (sb) {
    const { data, error } = await sb
      .from('portfolio_photos')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true });
    if (!error && data) {
      return (data as PortfolioShowcaseItem[])
        .filter((item) => isSafeImageSource(item.image_src))
        .map(normalizePortfolioItem);
    }
    // Graceful fallback if table hasn't been created in older Supabase instances
    if (error && (error.code === 'PGRST205' || error.code === '42P01')) {
      return PORTFOLIO_SHOWCASE.map(normalizePortfolioItem);
    }
    if (error) throw error;
    return PORTFOLIO_SHOWCASE.map(normalizePortfolioItem);
  }

  const stored = await readMediaKv<PortfolioShowcaseItem[]>(MEDIA_KEYS.portfolioPhotos);
  if (!stored) {
    const seeded = PORTFOLIO_SHOWCASE.map(normalizePortfolioItem);
    await writeMediaKv(MEDIA_KEYS.portfolioPhotos, seeded);
    return seeded;
  }
  return stored
    .filter((item) => item.is_active !== false && isSafeImageSource(item.image_src))
    .map(normalizePortfolioItem)
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
}

export async function getAllPortfolioPhotos(): Promise<PortfolioShowcaseItem[]> {
  const sb = getSupabase();
  if (sb) {
    await assertSupabaseAdmin(sb);
    const { data, error } = await sb
      .from('portfolio_photos')
      .select('*')
      .order('sort_order', { ascending: true });
    if (error) {
      if (error.code === 'PGRST205' || error.code === '42P01') {
        throw new Error('PORTFOLIO_TABLE_MISSING');
      }
      throw error;
    }
    return ((data ?? []) as PortfolioShowcaseItem[]).map(normalizePortfolioItem);
  }

  assertLocalPreviewAdmin();

  const stored = await readMediaKv<PortfolioShowcaseItem[]>(MEDIA_KEYS.portfolioPhotos);
  if (!stored) {
    const initial = PORTFOLIO_SHOWCASE.map(normalizePortfolioItem);
    await writeMediaKv(MEDIA_KEYS.portfolioPhotos, initial);
    return initial;
  }
  return stored.map(normalizePortfolioItem).sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
}

export async function savePortfolioPhoto(
  item: Partial<PortfolioShowcaseItem> & { title: string; image_src: string }
): Promise<PortfolioShowcaseItem> {
  if (!isSafeImageSource(item.image_src)) {
    throw new Error('INVALID_IMAGE_SOURCE');
  }
  const safeAlbum = normalizeAlbumImages(item.album_images);

  const sb = getSupabase();
  if (sb) {
    await assertSupabaseAdmin(sb);
    if (item.id) {
      const { data, error } = await sb
        .from('portfolio_photos')
        .update({
          category: item.category ?? 'Graduation',
          eyebrow: item.eyebrow ?? 'NOETIC ARCHIVE',
          title: item.title.trim(),
          caption: item.caption ?? '',
          image_src: item.image_src,
          image_alt: item.image_alt ?? item.title.trim(),
          album_images: safeAlbum,
          sort_order: Number(item.sort_order ?? 0),
          is_active: item.is_active ?? true,
          updated_at: new Date().toISOString(),
        })
        .eq('id', item.id)
        .select('*')
        .single();
      if (error) throw error;
      notifyStudioSync('portfolio');
      return normalizePortfolioItem(data as PortfolioShowcaseItem);
    }

    const { data, error } = await sb
      .from('portfolio_photos')
      .insert({
        category: item.category ?? 'Graduation',
        eyebrow: item.eyebrow ?? 'NOETIC ARCHIVE',
        title: item.title.trim(),
        caption: item.caption ?? '',
        image_src: item.image_src,
        image_alt: item.image_alt ?? item.title.trim(),
        album_images: safeAlbum,
        sort_order: Number(item.sort_order ?? 0),
        is_active: item.is_active ?? true,
      })
      .select('*')
      .single();
    if (error) throw error;
    notifyStudioSync('portfolio');
    return normalizePortfolioItem(data as PortfolioShowcaseItem);
  }

  assertLocalPreviewAdmin();

  const current = await getAllPortfolioPhotos();
  const nowIso = new Date().toISOString();

  if (item.id) {
    const updated = current.map((existing) =>
      existing.id === item.id
        ? {
            ...existing,
            category: item.category ?? existing.category,
            eyebrow: item.eyebrow ?? existing.eyebrow,
            title: item.title.trim(),
            caption: item.caption ?? existing.caption,
            image_src: item.image_src,
            image_alt: item.image_alt ?? item.title.trim(),
            album_images:
              item.album_images !== undefined
                ? safeAlbum
                : normalizeAlbumImages(existing.album_images),
            sort_order: Number(item.sort_order ?? existing.sort_order ?? 0),
            is_active: item.is_active ?? existing.is_active ?? true,
            updated_at: nowIso,
          }
        : existing
    );
    await writeMediaKv(MEDIA_KEYS.portfolioPhotos, updated);
    const saved = updated.find((p) => p.id === item.id);
    if (!saved) throw new Error('PHOTO_NOT_FOUND');
    notifyStudioSync('portfolio');
    return normalizePortfolioItem(saved);
  }

  const created: PortfolioShowcaseItem = {
    id: `pf-${generateUuid()}`,
    category: item.category ?? 'Graduation',
    eyebrow: item.eyebrow?.trim() || 'NOETIC ARCHIVE',
    title: item.title.trim(),
    caption: item.caption?.trim() || '',
    image_src: item.image_src,
    image_alt: item.image_alt?.trim() || item.title.trim(),
    album_images: safeAlbum,
    sort_order: Number(item.sort_order ?? current.length + 1),
    is_active: item.is_active ?? true,
    created_at: nowIso,
    updated_at: nowIso,
  };
  await writeMediaKv(MEDIA_KEYS.portfolioPhotos, [created, ...current]);
  notifyStudioSync('portfolio');
  return created;
}

export async function deletePortfolioPhoto(id: string): Promise<void> {
  const sb = getSupabase();
  if (sb) {
    await assertSupabaseAdmin(sb);
    const { error } = await sb.from('portfolio_photos').delete().eq('id', id);
    if (error) throw error;
    notifyStudioSync('portfolio');
    return;
  }

  assertLocalPreviewAdmin();

  const current = await getAllPortfolioPhotos();
  await writeMediaKv(
    MEDIA_KEYS.portfolioPhotos,
    current.filter((item) => item.id !== id)
  );
  notifyStudioSync('portfolio');
}

export async function getActivePackages(): Promise<PhotographyPackage[]> {
  const sb = getSupabase();
  if (sb) {
    const { data, error } = await sb
      .from('packages')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true });
    if (error) throw error;
    return (data ?? []) as PhotographyPackage[];
  }

  const all = readJsonStorage<PhotographyPackage[]>(STORAGE_KEYS.packages, () => [
    ...DEFAULT_PACKAGES,
  ]);
  return all.filter((p) => p.is_active).sort((a, b) => a.sort_order - b.sort_order);
}

export async function getAllPackages(): Promise<PhotographyPackage[]> {
  const sb = getSupabase();
  if (sb) {
    await assertSupabaseAdmin(sb);
    const { data, error } = await sb
      .from('packages')
      .select('*')
      .order('sort_order', { ascending: true });
    if (error) throw error;
    return (data ?? []) as PhotographyPackage[];
  }

  assertLocalPreviewAdmin();
  const all = readJsonStorage<PhotographyPackage[]>(STORAGE_KEYS.packages, () => [
    ...DEFAULT_PACKAGES,
  ]);
  return [...all].sort((a, b) => a.sort_order - b.sort_order);
}

export async function savePackage(
  pkg: Partial<PhotographyPackage> & { name: string }
): Promise<PhotographyPackage> {
  const sb = getSupabase();
  if (sb) {
    await assertSupabaseAdmin(sb);
    if (pkg.id) {
      const { data, error } = await sb
        .from('packages')
        .update({
          name: pkg.name,
          category: pkg.category ?? 'Wedding',
          duration_label: pkg.duration_label ?? '8 Jam Liputan',
          price_idr: Number(pkg.price_idr ?? 0),
          deliverables: pkg.deliverables ?? '',
          is_active: pkg.is_active ?? true,
          sort_order: Number(pkg.sort_order ?? 0),
        })
        .eq('id', pkg.id)
        .select('*')
        .single();
      if (error) throw error;
      notifyStudioSync('packages');
      return data as PhotographyPackage;
    }

    const { data, error } = await sb
      .from('packages')
      .insert({
        name: pkg.name,
        category: pkg.category ?? 'Wedding',
        duration_label: pkg.duration_label ?? '8 Jam Liputan',
        price_idr: Number(pkg.price_idr ?? 0),
        deliverables: pkg.deliverables ?? '',
        is_active: pkg.is_active ?? true,
        sort_order: Number(pkg.sort_order ?? 0),
      })
      .select('*')
      .single();
    if (error) throw error;
    notifyStudioSync('packages');
    return data as PhotographyPackage;
  }

  assertLocalPreviewAdmin();
  const all = readJsonStorage<PhotographyPackage[]>(STORAGE_KEYS.packages, () => [
    ...DEFAULT_PACKAGES,
  ]);
  if (pkg.id) {
    const updated = all.map((item) =>
      item.id === pkg.id
        ? {
            ...item,
            name: pkg.name,
            category: pkg.category ?? item.category,
            duration_label: pkg.duration_label ?? item.duration_label,
            price_idr: Number(pkg.price_idr ?? item.price_idr),
            deliverables: pkg.deliverables ?? item.deliverables,
            is_active: pkg.is_active ?? item.is_active,
            sort_order: Number(pkg.sort_order ?? item.sort_order),
          }
        : item
    );
    writeJsonStorage(STORAGE_KEYS.packages, updated);
    const saved = updated.find((i) => i.id === pkg.id);
    if (!saved) throw new Error('PACKAGE_NOT_FOUND');
    notifyStudioSync('packages');
    return saved;
  }

  const created: PhotographyPackage = {
    id: generateUuid(),
    name: pkg.name,
    category: pkg.category ?? 'Wedding',
    duration_label: pkg.duration_label ?? '8 Jam Liputan',
    price_idr: Number(pkg.price_idr ?? 0),
    deliverables: pkg.deliverables ?? '',
    is_active: pkg.is_active ?? true,
    sort_order: Number(pkg.sort_order ?? all.length + 1),
    created_at: new Date().toISOString(),
  };
  writeJsonStorage(STORAGE_KEYS.packages, [...all, created]);
  notifyStudioSync('packages');
  return created;
}

export async function deletePackage(id: string): Promise<void> {
  const sb = getSupabase();
  if (sb) {
    await assertSupabaseAdmin(sb);
    const { error } = await sb.from('packages').delete().eq('id', id);
    if (error) throw error;
    notifyStudioSync('packages');
    return;
  }

  assertLocalPreviewAdmin();
  const all = readJsonStorage<PhotographyPackage[]>(STORAGE_KEYS.packages, () => [
    ...DEFAULT_PACKAGES,
  ]);
  writeJsonStorage(
    STORAGE_KEYS.packages,
    all.filter((item) => item.id !== id)
  );
  notifyStudioSync('packages');
}

export async function getPublicCalendar(
  startDate: string,
  endDate: string
): Promise<PublicCalendarEntry[]> {
  const sb = getSupabase();
  if (sb) {
    const { data, error } = await sb.rpc('get_public_calendar', {
      p_start: startDate,
      p_end: endDate,
    });
    if (error) throw error;
    return ((data ?? []) as Array<Record<string, unknown>>).map((row) => ({
      booking_date: String(row.booking_date ?? ''),
      status: (row.status as 'pending' | 'confirmed' | 'blocked') ?? 'pending',
      session_time: typeof row.session_time === 'string' ? row.session_time : undefined,
      slot_time_key:
        typeof row.slot_time_key === 'string'
          ? row.slot_time_key
          : typeof row.session_time === 'string'
          ? normalizeSlotTimeKey(row.session_time)
          : undefined,
    }));
  }

  const all = readJsonStorage<BookingRecord[]>(STORAGE_KEYS.bookings, createDefaultSeedBookings);
  return all
    .filter(
      (b) =>
        b.booking_date >= startDate &&
        b.booking_date <= endDate &&
        ACTIVE_CALENDAR_STATUSES.has(b.status)
    )
    .map((b) => ({
      booking_date: b.booking_date,
      status: b.status as 'pending' | 'confirmed' | 'blocked',
      session_time: b.session_time,
      slot_time_key: b.slot_time_key ?? normalizeSlotTimeKey(b.session_time),
    }))
    .sort(
      (a, b) =>
        a.booking_date.localeCompare(b.booking_date) ||
        (a.slot_time_key ?? '').localeCompare(b.slot_time_key ?? '')
    );
}

export async function submitBooking(
  input: BookingSubmissionInput,
  options?: { knownPackagePriceIdr?: number }
): Promise<BookingReceipt> {
  const today = getTodayWibDateString();
  const resolvedOption = resolvePaymentOptionForDate(
    input.payment_option,
    input.booking_date,
    today
  );
  const sb = getSupabase();

  if (sb) {
    const baseRpcParams = {
      p_booking_date: input.booking_date,
      p_session_time: input.session_time,
      p_package_id: input.package_id,
      p_package_name: input.package_name,
      p_client_name: input.client_name,
      p_partner_or_brand: input.partner_or_brand,
      p_client_whatsapp: input.client_whatsapp,
      p_client_email: input.client_email,
      p_client_instagram: input.client_instagram,
      p_event_location: input.event_location,
      p_notes: input.notes,
    };

    let { data, error } = await sb.rpc('submit_booking', {
      ...baseRpcParams,
      p_payment_option: resolvedOption,
    });

    // Fallback gracefully if Supabase SQL hasn't been migrated to 12-arg submit_booking yet
    if (error && error.code === 'PGRST202') {
      const legacy = await sb.rpc('submit_booking', baseRpcParams);
      data = legacy.data;
      error = legacy.error;
    }

    if (error) {
      if (error.message.includes('SLOT_ALREADY_BOOKED')) {
        throw new Error('SLOT_ALREADY_BOOKED');
      }
      if (error.code === '23505' || error.message.includes('DATE_ALREADY_BOOKED')) {
        throw new Error('DATE_ALREADY_BOOKED');
      }
      if (error.message.includes('INVALID_OR_PAST_DATE')) {
        throw new Error('INVALID_OR_PAST_DATE');
      }
      if (error.message.includes('MISSING_REQUIRED_FIELDS')) {
        throw new Error('MISSING_REQUIRED_FIELDS');
      }
      throw error;
    }
    const row = (Array.isArray(data) ? data[0] : data) as Record<string, unknown>;
    const fallbackAmounts = calculatePaymentAmounts(
      options?.knownPackagePriceIdr ?? 0,
      resolvedOption
    );
    const receipt: BookingReceipt = {
      booking_code: String(row.booking_code ?? ''),
      booking_date: String(row.booking_date ?? input.booking_date),
      package_name: String(row.package_name ?? input.package_name),
      status: (row.status as BookingStatus) ?? 'pending',
      client_name: input.client_name.trim(),
      session_time: input.session_time,
      event_location: input.event_location.trim(),
      client_whatsapp: input.client_whatsapp.trim(),
      package_price_idr:
        row.package_price_idr !== undefined
          ? Number(row.package_price_idr)
          : fallbackAmounts.packagePriceIdr,
      payment_option: (row.payment_option as PaymentOption) ?? resolvedOption,
      dp_percentage:
        row.dp_percentage !== undefined
          ? Number(row.dp_percentage)
          : fallbackAmounts.dpPercentage,
      dp_amount_idr:
        row.dp_amount_idr !== undefined
          ? Number(row.dp_amount_idr)
          : fallbackAmounts.dpAmountIdr,
      remaining_amount_idr:
        row.remaining_amount_idr !== undefined
          ? Number(row.remaining_amount_idr)
          : fallbackAmounts.remainingAmountIdr,
      payment_status: (row.payment_status as PaymentStatus) ?? 'unpaid',
    };
    const sheetUrl = resolveGoogleSheetWebhookUrl(
      import.meta.env.VITE_GOOGLE_SHEET_WEBHOOK_URL as string | undefined
    );
    await syncBookingToGoogleSheet(receipt, input, { webhookUrl: sheetUrl });
    notifyStudioSync('bookings');
    return receipt;
  }

  // Local preview mode: mirror exact server RPC validation and partial unique index
  if (!parseIsoDateParts(input.booking_date) || input.booking_date < today) {
    throw new Error('INVALID_OR_PAST_DATE');
  }
  if (
    !input.client_name.trim() ||
    !input.client_whatsapp.trim() ||
    !input.event_location.trim()
  ) {
    throw new Error('MISSING_REQUIRED_FIELDS');
  }

  const all = readJsonStorage<BookingRecord[]>(STORAGE_KEYS.bookings, createDefaultSeedBookings);
  const slotKey = normalizeSlotTimeKey(input.session_time);
  const activeEntries = all
    .filter((b) => b.booking_date === input.booking_date && ACTIVE_CALENDAR_STATUSES.has(b.status))
    .map((b) => ({
      booking_date: b.booking_date,
      status: b.status as 'pending' | 'confirmed' | 'blocked',
      session_time: b.session_time,
      slot_time_key: b.slot_time_key ?? normalizeSlotTimeKey(b.session_time),
    }));
  if (isSlotConflicting(input.booking_date, slotKey, activeEntries)) {
    throw new Error(
      activeEntries.some((e) => e.slot_time_key === FULL_DAY_SLOT_KEY)
        ? 'DATE_ALREADY_BOOKED'
        : 'SLOT_ALREADY_BOOKED'
    );
  }

  const packages = readJsonStorage<PhotographyPackage[]>(STORAGE_KEYS.packages, () => [
    ...DEFAULT_PACKAGES,
  ]);
  const matchedPkg = input.package_id
    ? packages.find((p) => p.id === input.package_id && p.is_active)
    : undefined;
  const resolvedPackageName =
    matchedPkg?.name ?? (input.package_name.trim() || 'Custom Session');
  const resolvedPrice = matchedPkg
    ? Math.max(0, matchedPkg.price_idr)
    : Math.max(0, options?.knownPackagePriceIdr ?? 0);
  const amounts = calculatePaymentAmounts(resolvedPrice, resolvedOption);

  const nowIso = new Date().toISOString();
  const code = generateBookingCode(input.booking_date);
  const record: BookingRecord = {
    id: generateUuid(),
    booking_code: code,
    booking_date: input.booking_date,
    session_time: input.session_time || formatSlotLabel(slotKey),
    slot_time_key: slotKey,
    package_id: matchedPkg ? matchedPkg.id : null,
    package_name: resolvedPackageName,
    package_price_idr: amounts.packagePriceIdr,
    payment_option: amounts.paymentOption,
    dp_percentage: amounts.dpPercentage,
    dp_amount_idr: amounts.dpAmountIdr,
    paid_amount_idr: 0,
    payment_method: 'Bank Nagari',
    payment_history: [],
    settled_at: null,
    remaining_amount_idr: amounts.remainingAmountIdr,
    payment_status: 'unpaid',
    payment_proof_url: '',
    payment_proof_name: '',
    payment_sender_name: '',
    payment_uploaded_at: null,
    client_name: input.client_name.trim(),
    partner_or_brand: input.partner_or_brand.trim(),
    client_whatsapp: input.client_whatsapp.trim(),
    client_email: input.client_email.trim(),
    client_instagram: input.client_instagram.trim(),
    event_location: input.event_location.trim(),
    notes: input.notes.trim(),
    admin_note: '',
    status: 'pending',
    created_at: nowIso,
    updated_at: nowIso,
  };

  writeJsonStorage(STORAGE_KEYS.bookings, [record, ...all]);
  const localReceipt: BookingReceipt = {
    booking_code: record.booking_code,
    booking_date: record.booking_date,
    package_name: record.package_name,
    status: record.status,
    client_name: record.client_name,
    session_time: record.session_time,
    event_location: record.event_location,
    client_whatsapp: record.client_whatsapp,
    package_price_idr: record.package_price_idr,
    payment_option: record.payment_option,
    dp_percentage: record.dp_percentage,
    dp_amount_idr: record.dp_amount_idr,
    remaining_amount_idr: record.remaining_amount_idr,
    payment_status: record.payment_status,
  };
  const sheetUrl = resolveGoogleSheetWebhookUrl(
    import.meta.env.VITE_GOOGLE_SHEET_WEBHOOK_URL as string | undefined
  );
  await syncBookingToGoogleSheet(localReceipt, input, { webhookUrl: sheetUrl });
  notifyStudioSync('bookings');
  return localReceipt;
}

export async function uploadPaymentProofToStudioDrive(params: {
  receipt: BookingReceipt;
  clientWhatsapp: string;
  senderName: string;
  file: File;
}): Promise<{
  payment_proof_url: string;
  payment_proof_name: string;
  payment_sender_name: string;
  payment_status: PaymentStatus;
}> {
  const { receipt, clientWhatsapp, senderName, file } = params;
  const compressed = await compressGalleryImageFile(file, {
    maxDimension: 1280,
    quality: 0.82,
  });

  const base64Marker = ';base64,';
  const markerIdx = compressed.dataUrl.indexOf(base64Marker);
  const rawBase64 = markerIdx >= 0 ? compressed.dataUrl.slice(markerIdx + base64Marker.length) : '';
  if (!rawBase64) {
    throw new Error('Gagal membaca data foto bukti transfer.');
  }

  const cleanSender = senderName.trim() || receipt.client_name;
  const cleanFileName = `${receipt.booking_code}_${cleanSender.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 32)}.jpg`;
  const sb = getSupabase();

  let uploadedUrl = '';
  let uploadedName = cleanFileName;

  const response = await fetch('/api/upload-payment-proof', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      booking_code: receipt.booking_code,
      booking_date: receipt.booking_date,
      client_name: receipt.client_name,
      package_name: receipt.package_name,
      payment_option: receipt.payment_option ?? 'dp_30',
      payment_option_label: getPaymentOptionLabel(receipt.payment_option),
      dp_amount_idr: receipt.dp_amount_idr ?? 0,
      sender_name: cleanSender,
      file_name: cleanFileName,
      mime_type: compressed.mimeType,
      file_base64: rawBase64,
    }),
  }).catch(() => null);

  if (response && (response.status === 404 || response.status === 405)) {
    if (!sb) {
      // Local Vite preview without serverless proxy: retain local compressed image preview
      uploadedUrl = compressed.dataUrl;
    } else {
      throw new Error(
        'Endpoint upload Google Drive belum aktif. Pastikan perubahan sudah di-deploy di Vercel.'
      );
    }
  } else if (!response) {
    if (!sb) {
      uploadedUrl = compressed.dataUrl;
    } else {
      throw new Error('Koneksi terputus saat mengunggah bukti transfer.');
    }
  } else {
    const json = (await response.json().catch(() => ({}))) as {
      ok?: boolean;
      fileUrl?: string;
      fileName?: string;
      error?: string;
    };
    if (!response.ok || !json.ok || !json.fileUrl) {
      throw new Error(
        json.error ||
          'Gagal menyimpan bukti transfer ke Google Drive. Pastikan Google Apps Script sudah diperbarui.'
      );
    }
    uploadedUrl = json.fileUrl;
    uploadedName = json.fileName || cleanFileName;
  }

  let nextPaymentStatus: PaymentStatus = 'waiting_verification';

  if (sb) {
    const { data, error } = await sb.rpc('submit_payment_proof', {
      p_booking_code: receipt.booking_code,
      p_client_whatsapp: clientWhatsapp,
      p_proof_url: uploadedUrl,
      p_proof_name: uploadedName,
      p_sender_name: cleanSender,
    });
    if (error && error.code !== 'PGRST202') {
      throw error;
    }
    const row = Array.isArray(data) ? data[0] : data;
    if (row && typeof row === 'object' && 'payment_status' in row) {
      nextPaymentStatus = (row.payment_status as PaymentStatus) || 'waiting_verification';
    }
  } else {
    const all = readJsonStorage<BookingRecord[]>(STORAGE_KEYS.bookings, createDefaultSeedBookings);
    const updatedAll = all.map((b) =>
      b.booking_code === receipt.booking_code
        ? {
            ...b,
            payment_proof_url: uploadedUrl,
            payment_proof_name: uploadedName,
            payment_sender_name: cleanSender,
            payment_uploaded_at: new Date().toISOString(),
            payment_status:
              b.payment_status === 'dp_paid' || b.payment_status === 'paid_in_full'
                ? b.payment_status
                : ('waiting_verification' as PaymentStatus),
            updated_at: new Date().toISOString(),
          }
        : b
    );
    writeJsonStorage(STORAGE_KEYS.bookings, updatedAll);
  }

  // Non-blocking sync to keep Spreadsheet columns in sync if needed
  const sheetUrl = resolveGoogleSheetWebhookUrl(
    import.meta.env.VITE_GOOGLE_SHEET_WEBHOOK_URL as string | undefined
  );
  if (sheetUrl && uploadedUrl.startsWith('http')) {
    const updatedReceipt: BookingReceipt = {
      ...receipt,
      payment_status: nextPaymentStatus,
      payment_proof_url: uploadedUrl,
      payment_proof_name: uploadedName,
      payment_sender_name: cleanSender,
    };
    const inputForSheet: BookingSubmissionInput = {
      booking_date: receipt.booking_date,
      session_time: receipt.session_time,
      package_id: null,
      package_name: receipt.package_name,
      payment_option: receipt.payment_option,
      client_name: receipt.client_name,
      partner_or_brand: '',
      client_whatsapp: clientWhatsapp,
      client_email: '',
      client_instagram: '',
      event_location: receipt.event_location,
      notes: '',
    };
    void syncBookingToGoogleSheet(updatedReceipt, inputForSheet, {
      webhookUrl: sheetUrl,
      waitBudgetMs: 4000,
    });
  }

  notifyStudioSync('bookings');
  return {
    payment_proof_url: uploadedUrl,
    payment_proof_name: uploadedName,
    payment_sender_name: cleanSender,
    payment_status: nextPaymentStatus,
  };
}

export async function getAdminBookings(): Promise<BookingRecord[]> {
  const sb = getSupabase();
  if (sb) {
    await assertSupabaseAdmin(sb);
    const { data, error } = await sb
      .from('bookings')
      .select('*')
      .order('booking_date', { ascending: true });
    if (error) throw error;
    return (data ?? []) as BookingRecord[];
  }

  assertLocalPreviewAdmin();
  const all = readJsonStorage<BookingRecord[]>(STORAGE_KEYS.bookings, createDefaultSeedBookings);
  return [...all].sort((a, b) => a.booking_date.localeCompare(b.booking_date));
}

export async function updateBooking(
  id: string,
  patch: {
    status?: BookingStatus;
    admin_note?: string;
    payment_status?: PaymentStatus;
    payment_option?: PaymentOption;
    dp_percentage?: number;
    dp_amount_idr?: number;
    paid_amount_idr?: number;
    remaining_amount_idr?: number;
    package_price_idr?: number;
    payment_method?: string;
    payment_history?: Array<{
      amount_idr: number;
      method: string;
      note?: string;
      recorded_at: string;
    }>;
    settled_at?: string | null;
  }
): Promise<BookingRecord> {
  const sb = getSupabase();
  if (sb) {
    await assertSupabaseAdmin(sb);
    const nowIso = new Date().toISOString();
    let { data, error } = await sb
      .from('bookings')
      .update({
        ...patch,
        updated_at: nowIso,
      })
      .eq('id', id)
      .select('*')
      .single();

    // Graceful fallback if new finance columns haven't been migrated in Supabase yet
    if (error && (error.code === 'PGRST204' || error.message.includes('column'))) {
      const safePatch = {
        status: patch.status,
        admin_note: patch.admin_note,
        payment_status: patch.payment_status,
        payment_option: patch.payment_option,
        dp_percentage: patch.dp_percentage,
        dp_amount_idr: patch.dp_amount_idr,
        remaining_amount_idr: patch.remaining_amount_idr,
        package_price_idr: patch.package_price_idr,
        updated_at: nowIso,
      };
      const cleaned = Object.fromEntries(
        Object.entries(safePatch).filter(([, v]) => v !== undefined)
      );
      const retry = await sb
        .from('bookings')
        .update(cleaned)
        .eq('id', id)
        .select('*')
        .single();
      data = retry.data;
      error = retry.error;
    }

    if (error) {
      if (error.code === '23505') {
        throw new Error('SLOT_ALREADY_BOOKED');
      }
      throw error;
    }
    const updatedRow = data as BookingRecord;
    notifyStudioSync('bookings');
    if (updatedRow.status !== 'blocked') {
      void syncExistingBookingToGoogleSheet(updatedRow);
    }
    return updatedRow;
  }

  assertLocalPreviewAdmin();
  const all = readJsonStorage<BookingRecord[]>(STORAGE_KEYS.bookings, createDefaultSeedBookings);
  const target = all.find((b) => b.id === id);
  if (!target) throw new Error('BOOKING_NOT_FOUND');

  if (patch.status && ACTIVE_CALENDAR_STATUSES.has(patch.status)) {
    const activeEntries = all
      .filter(
        (b) =>
          b.id !== id &&
          b.booking_date === target.booking_date &&
          ACTIVE_CALENDAR_STATUSES.has(b.status)
      )
      .map((b) => ({
        booking_date: b.booking_date,
        status: b.status as 'pending' | 'confirmed' | 'blocked',
        session_time: b.session_time,
        slot_time_key: b.slot_time_key ?? normalizeSlotTimeKey(b.session_time),
      }));
    if (
      isSlotConflicting(
        target.booking_date,
        target.slot_time_key ?? target.session_time,
        activeEntries
      )
    ) {
      throw new Error('SLOT_ALREADY_BOOKED');
    }
  }

  const updatedRecord: BookingRecord = {
    ...target,
    ...patch,
    updated_at: new Date().toISOString(),
  };
  writeJsonStorage(
    STORAGE_KEYS.bookings,
    all.map((b) => (b.id === id ? updatedRecord : b))
  );
  notifyStudioSync('bookings');
  if (updatedRecord.status !== 'blocked') {
    void syncExistingBookingToGoogleSheet(updatedRecord);
  }
  return updatedRecord;
}

export async function deleteBooking(id: string): Promise<void> {
  const sb = getSupabase();
  if (sb) {
    await assertSupabaseAdmin(sb);
    const { error } = await sb.from('bookings').delete().eq('id', id);
    if (error) throw error;
    notifyStudioSync('bookings');
    return;
  }

  assertLocalPreviewAdmin();
  const all = readJsonStorage<BookingRecord[]>(STORAGE_KEYS.bookings, createDefaultSeedBookings);
  const exists = all.some((b) => b.id === id);
  if (!exists) throw new Error('BOOKING_NOT_FOUND');

  writeJsonStorage(
    STORAGE_KEYS.bookings,
    all.filter((b) => b.id !== id)
  );
  notifyStudioSync('bookings');
}

export async function syncExistingBookingToGoogleSheet(
  booking: BookingRecord
): Promise<boolean> {
  const sheetUrl = resolveGoogleSheetWebhookUrl(
    import.meta.env.VITE_GOOGLE_SHEET_WEBHOOK_URL as string | undefined
  );
  if (!sheetUrl) return false;

  const { receipt, input } = buildGoogleSheetPayloadFromRecord(booking);
  return syncBookingToGoogleSheet(receipt, input, {
    webhookUrl: sheetUrl,
    timeoutMs: 15000,
    waitBudgetMs: 15000,
    strictConfirmation: true,
  });
}

export async function blockDateManually(
  date: string,
  note: string,
  slotTimeKey: string = FULL_DAY_SLOT_KEY
): Promise<BookingRecord> {
  if (!parseIsoDateParts(date)) {
    throw new Error('INVALID_OR_PAST_DATE');
  }
  const normalizedKey =
    slotTimeKey === FULL_DAY_SLOT_KEY ? FULL_DAY_SLOT_KEY : normalizeSlotTimeKey(slotTimeKey);
  const sessionLabel =
    normalizedKey === FULL_DAY_SLOT_KEY ? 'Full Day (Fleksibel)' : formatSlotLabel(normalizedKey);

  const sb = getSupabase();
  if (sb) {
    await assertSupabaseAdmin(sb);
    let { data, error } = await sb
      .from('bookings')
      .insert({
        booking_code: generateBookingCode(date),
        booking_date: date,
        session_time: sessionLabel,
        slot_time_key: normalizedKey,
        package_id: null,
        package_name: normalizedKey === FULL_DAY_SLOT_KEY ? 'Studio Block' : `Blokir Slot ${normalizedKey}`,
        client_name: 'Jadwal Internal Studio',
        partner_or_brand: '',
        client_whatsapp: '',
        client_email: '',
        client_instagram: '',
        event_location: '-',
        notes: note.trim() || 'Jadwal diblokir oleh admin.',
        admin_note: note.trim() || 'Diblokir manual.',
        status: 'blocked',
      })
      .select('*')
      .single();

    if (error && (error.code === 'PGRST204' || error.message.includes('slot_time_key'))) {
      const retry = await sb
        .from('bookings')
        .insert({
          booking_code: generateBookingCode(date),
          booking_date: date,
          session_time: sessionLabel,
          package_id: null,
          package_name: normalizedKey === FULL_DAY_SLOT_KEY ? 'Studio Block' : `Blokir Slot ${normalizedKey}`,
          client_name: 'Jadwal Internal Studio',
          partner_or_brand: '',
          client_whatsapp: '',
          client_email: '',
          client_instagram: '',
          event_location: '-',
          notes: note.trim() || 'Jadwal diblokir oleh admin.',
          admin_note: note.trim() || 'Diblokir manual.',
          status: 'blocked',
        })
        .select('*')
        .single();
      data = retry.data;
      error = retry.error;
    }

    if (error) {
      if (error.code === '23505') throw new Error('SLOT_ALREADY_BOOKED');
      throw error;
    }
    notifyStudioSync('bookings');
    return data as BookingRecord;
  }

  assertLocalPreviewAdmin();
  const all = readJsonStorage<BookingRecord[]>(STORAGE_KEYS.bookings, createDefaultSeedBookings);
  const activeEntries = all
    .filter((b) => b.booking_date === date && ACTIVE_CALENDAR_STATUSES.has(b.status))
    .map((b) => ({
      booking_date: b.booking_date,
      status: b.status as 'pending' | 'confirmed' | 'blocked',
      session_time: b.session_time,
      slot_time_key: b.slot_time_key ?? normalizeSlotTimeKey(b.session_time),
    }));
  if (isSlotConflicting(date, normalizedKey, activeEntries)) {
    throw new Error('SLOT_ALREADY_BOOKED');
  }
  const nowIso = new Date().toISOString();
  const created: BookingRecord = {
    id: generateUuid(),
    booking_code: generateBookingCode(date),
    booking_date: date,
    session_time: sessionLabel,
    slot_time_key: normalizedKey,
    package_id: null,
    package_name: normalizedKey === FULL_DAY_SLOT_KEY ? 'Studio Block' : `Blokir Slot ${normalizedKey}`,
    client_name: 'Jadwal Internal Studio',
    partner_or_brand: '',
    client_whatsapp: '',
    client_email: '',
    client_instagram: '',
    event_location: '-',
    notes: note.trim() || 'Jadwal diblokir oleh admin.',
    admin_note: note.trim() || 'Diblokir manual.',
    status: 'blocked',
    created_at: nowIso,
    updated_at: nowIso,
  };
  writeJsonStorage(STORAGE_KEYS.bookings, [created, ...all]);
  notifyStudioSync('bookings');
  return created;
}

interface StoredLocalAdminCredential {
  email: string;
  saltHex: string;
  hashHex: string;
}

export function hasLocalAdminSetup(): boolean {
  try {
    return Boolean(window.localStorage.getItem(STORAGE_KEYS.localAdmin));
  } catch {
    return false;
  }
}

export async function setupLocalAdmin(
  email: string,
  password: string,
  rememberSession = true
): Promise<{ email: string }> {
  const cleanEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Masukkan email admin yang valid.');
  }
  if (password.length < 6) {
    throw new Error('Kata sandi minimal 6 karakter.');
  }
  if (hasLocalAdminSetup()) {
    throw new Error('Akun admin lokal sudah terdaftar. Silakan masuk.');
  }
  const saltHex = generateSaltHex();
  const hashHex = await hashPasscodeWithSalt(password, saltHex);
  const payload: StoredLocalAdminCredential = {
    email: cleanEmail,
    saltHex,
    hashHex,
  };
  writeJsonStorage(STORAGE_KEYS.localAdmin, payload);
  persistLocalAdminSession(cleanEmail, rememberSession);
  return { email: cleanEmail };
}

export async function getAdminSession(): Promise<{
  authenticated: boolean;
  email?: string;
  mode: 'supabase' | 'local-preview';
}> {
  const sb = getSupabase();
  if (sb) {
    const { data } = await sb.auth.getSession();
    const user = data.session?.user;
    if (user && user.app_metadata?.role === 'admin') {
      return {
        authenticated: true,
        email: user.email,
        mode: 'supabase',
      };
    }
    return { authenticated: false, mode: 'supabase' };
  }

  const localSession = readPersistedLocalAdminSession();
  return {
    authenticated: Boolean(localSession?.authenticated),
    email: localSession?.email,
    mode: 'local-preview',
  };
}

export async function signInAdmin(
  email: string,
  password: string,
  rememberSession = true
): Promise<{ email: string }> {
  const cleanEmail = email.trim().toLowerCase();
  const sb = getSupabase();
  if (sb) {
    const { data, error } = await sb.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      throw new Error('Email atau kata sandi admin tidak valid.');
    }
    if (data.user?.app_metadata?.role !== 'admin') {
      await sb.auth.signOut();
      throw new Error('Akun ini tidak memiliki hak akses admin (app_metadata.role).');
    }
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.rememberedAdminEmail,
        data.user.email ?? email.trim()
      );
    } catch {
      // Ignore storage error
    }
    return { email: data.user.email ?? email.trim() };
  }

  const stored = readJsonStorage<StoredLocalAdminCredential | null>(
    STORAGE_KEYS.localAdmin,
    () => null
  );
  if (!stored) {
    throw new Error('ADMIN_NOT_CLAIMED');
  }
  const attemptHash = await hashPasscodeWithSalt(password, stored.saltHex);
  if (cleanEmail !== stored.email || attemptHash !== stored.hashHex) {
    throw new Error('Email atau kata sandi admin tidak sesuai.');
  }
  persistLocalAdminSession(stored.email, rememberSession);
  return { email: stored.email };
}

export async function signOutAdmin(): Promise<void> {
  const sb = getSupabase();
  if (sb) {
    await sb.auth.signOut();
    return;
  }
  memoryLocalAdminSession = null;
  try {
    window.localStorage.removeItem(STORAGE_KEYS.localAdminSession);
  } catch {
    // Ignore storage error
  }
}

export function subscribeToStudioChanges(handlers: {
  includeAdminBookings?: boolean;
  onSync: (scope: 'bookings' | 'packages' | 'settings' | 'portfolio' | 'all') => void;
}): () => void {
  const cleanups: Array<() => void> = [];

  if (typeof BroadcastChannel !== 'undefined') {
    try {
      const channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
      channel.onmessage = (event) => {
        const scope = event.data?.scope ?? 'all';
        handlers.onSync(scope);
      };
      cleanups.push(() => channel.close());
    } catch {
      // Ignore BroadcastChannel unavailability
    }
  }

  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEYS.syncPing && e.newValue) {
      try {
        const parsed = JSON.parse(e.newValue) as { scope?: string };
        handlers.onSync((parsed.scope as 'bookings' | 'packages' | 'settings' | 'portfolio') ?? 'all');
      } catch {
        handlers.onSync('all');
      }
    } else if (e.key === STORAGE_KEYS.bookings) {
      handlers.onSync('bookings');
    } else if (e.key === STORAGE_KEYS.packages) {
      handlers.onSync('packages');
    } else if (e.key === STORAGE_KEYS.settings) {
      handlers.onSync('settings');
    }
  };
  window.addEventListener('storage', onStorage);
  cleanups.push(() => window.removeEventListener('storage', onStorage));

  const sb = getSupabase();
  if (sb) {
    const rtChannel = sb.channel(`noetic_sync_${handlers.includeAdminBookings ? 'admin' : 'public'}`);
    rtChannel
      .on('postgres_changes', { event: '*', schema: 'public', table: 'site_settings' }, () =>
        handlers.onSync('settings')
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'packages' }, () =>
        handlers.onSync('packages')
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'portfolio_photos' }, () =>
        handlers.onSync('portfolio')
      );

    if (handlers.includeAdminBookings) {
      rtChannel.on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, () =>
        handlers.onSync('bookings')
      );
    }

    rtChannel.subscribe();
    cleanups.push(() => {
      void sb.removeChannel(rtChannel);
    });
  }

  return () => {
    for (const fn of cleanups) {
      fn();
    }
  };
}
