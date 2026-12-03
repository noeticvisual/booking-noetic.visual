import type { BookingRecord, PhotographyPackage, SiteSettings } from '../types/studio';
import { addDaysToIsoDate, getTodayWibDateString } from '../utils/dates';

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  id: 1,
  vendor_name: 'noetic.visual',
  hero_preset: 'split',
  hero_eyebrow: 'Fotografi Editorial & Dokumenter',
  hero_headline: 'Mengabadikan ruang, cahaya, dan momen tanpa dibuat-buat.',
  hero_accent_word: 'tanpa dibuat-buat.',
  hero_subheadline:
    'Studio fotografi independen dengan pendekatan dokumenter dan kurasi visual yang intim untuk pernikahan, potret editorial, dan proyek komersial.',
  hero_primary_cta: 'Cek Tanggal & Booking',
  hero_secondary_cta: 'Lihat Pricelist',
  hero_image_main: '/src/assets/images/hero_editorial_wedding_1796283896027.jpg',
  hero_image_secondary: '/src/assets/images/hero_triptych_detail_1796283896668.jpg',
  hero_image_tertiary: '/src/assets/images/hero_triptych_portrait_1796283897212.jpg',
  studio_note: 'Berbasis di Indonesia — melayani pemotretan dalam kota & destinasi.',
  show_quick_hub: true,
  show_calendar_section: true,
  show_pricelist_highlights: true,
  admin_whatsapp: '6281234567890',
  admin_email: 'hello@noeticvisual.com',
  instagram_url: 'https://instagram.com/noetic.visual',
  portfolio_url: '',
  portfolio_mode: 'card',
  pricelist_url: '',
  pricelist_mode: 'card',
  external_booking_url: '',
  external_booking_mode: 'native',
  photo_sorting_url: '',
  photo_sorting_mode: 'card',
  booking_terms:
    'Tanggal resmi terkunci setelah verifikasi admin dan pembayaran uang muka (DP) 30%.',
};

export const DEFAULT_PACKAGES: PhotographyPackage[] = [
  {
    id: 'pkg-intimate-wedding',
    name: 'Intimate Wedding Archive',
    category: 'Wedding',
    duration_label: '8 Jam Liputan',
    price_idr: 6500000,
    deliverables: '2 Fotografer, 300+ Foto Terkurasi, Galeri Sortir Online',
    is_active: true,
    sort_order: 1,
  },
  {
    id: 'pkg-fullday-wedding',
    name: 'Full-Day Editorial Wedding',
    category: 'Wedding',
    duration_label: '12 Jam Liputan',
    price_idr: 9500000,
    deliverables: '2 Fotografer, Album Cetak Fine Art, Galeri Online 1 Tahun',
    is_active: true,
    sort_order: 2,
  },
  {
    id: 'pkg-prewedding-story',
    name: 'Prewedding Story Session',
    category: 'Prewedding',
    duration_label: '4 Jam Sesi',
    price_idr: 3500000,
    deliverables: '1 Fotografer Utama, 2 Lokasi, 80+ Foto High-Res',
    is_active: true,
    sort_order: 3,
  },
  {
    id: 'pkg-portrait-lookbook',
    name: 'Portrait & Brand Lookbook',
    category: 'Commercial',
    duration_label: '3 Jam Sesi',
    price_idr: 2500000,
    deliverables: 'Art Direction, 40 Foto Retouch Editorial',
    is_active: true,
    sort_order: 4,
  },
];

export const PORTAL_STUDIO_COVER_IMAGE = '/src/assets/images/portal_lookbook_studio_1796283897646.jpg';

export function createDefaultSeedBookings(): BookingRecord[] {
  const today = getTodayWibDateString();
  const d1 = addDaysToIsoDate(today, 4);
  const d2 = addDaysToIsoDate(today, 9);
  const d3 = addDaysToIsoDate(today, 14);
  const nowIso = new Date().toISOString();

  return [
    {
      id: 'bk-seed-1',
      booking_code: `NV-${d1.replace(/-/g, '').slice(2)}-A8F2`,
      booking_date: d1,
      session_time: 'Full Day (Fleksibel)',
      package_id: 'pkg-fullday-wedding',
      package_name: 'Full-Day Editorial Wedding',
      client_name: 'Alisha Rahma',
      partner_or_brand: 'Dimas Pratama',
      client_whatsapp: '6281298765432',
      client_email: 'alisha.rahma@example.com',
      client_instagram: '@alisharahma',
      event_location: 'Yogyakarta',
      notes: 'Akad pagi di pendopo, resepsi sore intim.',
      admin_note: 'DP 30% sudah masuk. Briefing H-7.',
      status: 'confirmed',
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: 'bk-seed-2',
      booking_code: `NV-${d2.replace(/-/g, '').slice(2)}-C4D1`,
      booking_date: d2,
      session_time: 'Sesi Sore / Golden Hour (15:00 - 18:30)',
      package_id: 'pkg-prewedding-story',
      package_name: 'Prewedding Story Session',
      client_name: 'Klara Wijaya',
      partner_or_brand: 'Bima Santoso',
      client_whatsapp: '6281355501928',
      client_email: 'klara.wijaya@example.com',
      client_instagram: '@klarawjy',
      event_location: 'Bandung',
      notes: 'Konsep arsitektur heritage dan hutan pinus.',
      admin_note: 'Menunggu konfirmasi jadwal lokasi.',
      status: 'pending',
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: 'bk-seed-3',
      booking_code: `NV-${d3.replace(/-/g, '').slice(2)}-BLK0`,
      booking_date: d3,
      session_time: 'Full Day (Fleksibel)',
      package_id: null,
      package_name: 'Studio Block',
      client_name: 'Jadwal Internal Studio',
      partner_or_brand: '',
      client_whatsapp: '',
      client_email: '',
      client_instagram: '',
      event_location: 'Jakarta',
      notes: 'Kurasi & cetak arsip klien.',
      admin_note: 'Diblokir manual oleh admin.',
      status: 'blocked',
      created_at: nowIso,
      updated_at: nowIso,
    },
  ];
}
