import type {
  BookingRecord,
  PhotographyPackage,
  PortfolioShowcaseItem,
  SiteSettings,
} from '../types/studio';
import { addDaysToIsoDate, getTodayWibDateString } from '../utils/dates';

export const PORTAL_STUDIO_COVER_IMAGE = '/src/assets/images/portal_lookbook_studio_1796283897646.jpg';

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  id: 1,
  vendor_name: 'noetic.visual',
  hero_preset: 'split',
  hero_eyebrow: 'STORY BY NOETIC · BATUSANGKAR & DESTINASI',
  hero_headline: 'We turn moments into feelings — jujur, intim, dan abadi.',
  hero_accent_word: 'into feelings',
  hero_subheadline:
    'Noetic Visual started with one focus. Capture moments that feel honest. A lot of photos look good. Not all of them feel alive. Here, you get both.',
  hero_primary_cta: 'Cek Tanggal & Booking',
  hero_secondary_cta: 'Lihat Pricelist',
  hero_image_main: '/src/assets/images/hero_editorial_wedding_1796283896027.jpg',
  hero_image_secondary: '/src/assets/images/hero_triptych_detail_1796283896668.jpg',
  hero_image_tertiary: '/src/assets/images/hero_triptych_portrait_1796283897212.jpg',
  studio_note:
    'Batusangkar, Kab. Tanah Datar, Sumatra Barat — melayani pemotretan dalam kota & destinasi.',
  show_quick_hub: true,
  show_calendar_section: true,
  show_pricelist_highlights: true,
  admin_whatsapp: '6289504693849',
  admin_email: 'noeticvisual@gmail.com',
  instagram_url: 'https://www.instagram.com/noetic.visual',
  tiktok_url: 'https://www.tiktok.com/@noetic.visual',
  portfolio_url: 'https://noeticvisual.my.canva.site/portofolio-noetic-visual',
  portfolio_mode: 'card',
  pricelist_url: 'https://noeticvisual.my.canva.site/pricelistnoeticvisual',
  pricelist_mode: 'card',
  external_booking_url:
    'https://docs.google.com/forms/d/e/1FAIpQLScnQWDVpnDVfZAXS61VgSrNimDQjkigki2O4kCF8BvJHHTeLw/viewform?usp=header',
  external_booking_mode: 'native',
  photo_sorting_url: '',
  photo_sorting_mode: 'card',
  booking_terms:
    'Belum termasuk biaya akomodasi & transportasi luar kota (S&K berlaku). Soft file di Google Drive aktif selama 1 bulan. Studio terbuka menerima referensi visual dari klien.',
  bank_name: 'Bank Nagari',
  bank_account_number: '03030210022066',
  bank_account_holder: 'Habibullah',
};

export const PORTFOLIO_EDITORIAL = {
  aboutEyebrow: 'ABOUT NV · STORY BY NOETIC.',
  aboutHeadline: 'Not everything lasts, but there are some moments worth capturing.',
  aboutBody:
    'Noetic Visual started with one focus. Capture moments that feel honest. A lot of photos look good. Not all of them feel alive. Here, you get both. Clean visuals. Real emotion.',
  closingLine: "Let's create something timeless — Batusangkar, Sumatra Barat & sekitarnya.",
};

export const PORTFOLIO_SHOWCASE: PortfolioShowcaseItem[] = [
  {
    id: 'pf-graduation',
    category: 'Graduation',
    eyebrow: 'NV.GRADS',
    title: 'Graduation & Kampus Editorial',
    caption:
      'Potret kelulusan yang tenang dan berkarakter, mengabadikan momen personal bersama keluarga, pasangan, dan sahabat dekat.',
    image_src: '/src/assets/images/portfolio_graduation_editorial_1796389477046.jpg',
    image_alt: 'Potret wisuda editorial oleh noetic.visual di bawah cahaya alami',
    sort_order: 1,
    is_active: true,
  },
  {
    id: 'pf-wedding',
    category: 'Wedding',
    eyebrow: 'WEDDING ARCHIVE',
    title: 'Akad & Resepsi Pernikahan',
    caption:
      'Dokumentasi prosesi penuh dari persiapan pagi hingga resepsi, dengan perhatian pada detail busana, ekspresi, dan arsitektur tempat.',
    image_src: '/src/assets/images/hero_editorial_wedding_1796283896027.jpg',
    image_alt: 'Pasangan pengantin dalam komposisi editorial wedding noetic.visual',
    sort_order: 2,
    is_active: true,
  },
  {
    id: 'pf-prewedding',
    category: 'Prewedding',
    eyebrow: 'PREWEDDING STORY',
    title: 'Sesi Prewedding & Cerita Ruang',
    caption:
      'Arahan pose natural dan eksplorasi lokasi indoor maupun outdoor untuk merangkum karakter unik setiap pasangan.',
    image_src: '/src/assets/images/hero_triptych_detail_1796283896668.jpg',
    image_alt: 'Detail sesi prewedding dengan palet hangat alami',
    sort_order: 3,
    is_active: true,
  },
  {
    id: 'pf-candid-wedding',
    category: 'Candid Wedding',
    eyebrow: 'CANDID MOMENT',
    title: 'Dokumenter Spontan & Emosi Tamu',
    caption:
      'Fotografer spesialis candid yang menangkap tawa keluarga, momen haru orang tua, serta interaksi spontan tanpa dibuat-buat.',
    image_src: '/src/assets/images/hero_triptych_portrait_1796283897212.jpg',
    image_alt: 'Potret dokumenter candid yang menangkap emosi jujur',
    sort_order: 4,
    is_active: true,
  },
  {
    id: 'pf-couple-session',
    category: 'Couple Session',
    eyebrow: 'COUPLE SESSION',
    title: 'Potret Pasangan Intim',
    caption:
      'Sesi santai berdurasi 1 hingga 3 jam dengan arahan gaya alami untuk merayakan momen berdua tanpa menunggu hari pernikahan.',
    image_src: '/src/assets/images/hero_editorial_wedding_1796283896027.jpg',
    image_alt: 'Sesi foto pasangan dengan pencahayaan lembut sore hari',
    sort_order: 5,
    is_active: true,
  },
  {
    id: 'pf-self-potret',
    category: 'Self Potret',
    eyebrow: 'SELF POTRET / MODEL',
    title: 'Potret Personal & Lookbook Model',
    caption:
      'Sesi solo dengan arahan ekspresi dan komposisi terkurasi untuk profil kreatif, personal branding, maupun arsip diri.',
    image_src: '/src/assets/images/hero_triptych_portrait_1796283897212.jpg',
    image_alt: 'Potret solo bergaya editorial minimalis di cahaya jendela',
    sort_order: 6,
    is_active: true,
  },
  {
    id: 'pf-event-grup',
    category: 'Event/Grup',
    eyebrow: 'EVENT & GROUP',
    title: 'Dokumentasi Acara & Foto Grup',
    caption:
      'Liputan acara komunitas, gathering keluarga besar, hingga konser atau seminar dengan komposisi rapi dan terarah.',
    image_src: '/src/assets/images/portal_lookbook_studio_1796283897646.jpg',
    image_alt: 'Dokumentasi ruang acara dan arsip cetak studio',
    sort_order: 7,
    is_active: true,
  },
  {
    id: 'pf-produk-building',
    category: 'Produk/Building',
    eyebrow: 'PRODUCT & ARCHITECTURE',
    title: 'Komersial Produk, F&B & Properti',
    caption:
      'Fotografi katalog menu, tabletop lifestyle, interior kafe, vila, dan fasad bangunan dengan koreksi perspektif presisi.',
    image_src: '/src/assets/images/portfolio_architecture_minimal_1796389478148.jpg',
    image_alt: 'Fotografi arsitektur dan interior minimalis oleh noetic.visual',
    sort_order: 8,
    is_active: true,
  },
  {
    id: 'pf-editing-servises',
    category: 'Editing Servises',
    eyebrow: 'EDITING SERVICES',
    title: 'Color Grading & Desain Carousel',
    caption:
      'Layanan penyuntingan warna khas noetic.visual, perapihan foto, tipografi editorial, hingga rangkaian carousel media sosial.',
    image_src: '/src/assets/images/portal_lookbook_studio_1796283897646.jpg',
    image_alt: 'Meja kurasi dan penyuntingan foto noetic.visual',
    sort_order: 9,
    is_active: true,
  },
];

export const DEFAULT_PACKAGES: PhotographyPackage[] = [
  // 1. Graduation
  {
    id: 'pkg-grad-silver',
    name: 'Graduation — Silver',
    category: 'Graduation',
    duration_label: '1 Jam Sesi',
    price_idr: 400000,
    deliverables:
      '1 Wisudawan, 1 lokasi (indoor/outdoor), unlimited file di Google Drive (aktif 1 bulan), 20 foto edit.',
    is_active: true,
    sort_order: 1,
  },
  {
    id: 'pkg-grad-gold',
    name: 'Graduation — Gold',
    category: 'Graduation',
    duration_label: '1 Jam Sesi',
    price_idr: 500000,
    deliverables:
      '1 Wisudawan + teman/keluarga/pasangan, 1 lokasi (indoor/outdoor), unlimited file Google Drive (1 bulan), 20 foto edit.',
    is_active: true,
    sort_order: 2,
  },
  {
    id: 'pkg-grad-platinum',
    name: 'Graduation — Platinum',
    category: 'Graduation',
    duration_label: '1 Jam Sesi',
    price_idr: 800000,
    deliverables:
      '1 Wisudawan + teman/keluarga/pasangan, 1 lokasi, 30 foto edit, 1 cetak foto 20R + bingkai, unlimited file Google Drive (1 bulan).',
    is_active: true,
    sort_order: 3,
  },
  {
    id: 'pkg-grad-exclusive',
    name: 'Graduation — Exclusive',
    category: 'Graduation',
    duration_label: '2 Jam Sesi',
    price_idr: 1500000,
    deliverables:
      '1 Wisudawan + teman/keluarga/pasangan, 2 lokasi, 30 foto edit, cetak foto 20R + bingkai, unlimited file Google Drive (1 bulan).',
    is_active: true,
    sort_order: 4,
  },

  // 2. Prewedding
  {
    id: 'pkg-prewed-silver',
    name: 'Prewedding — Silver',
    category: 'Prewedding',
    duration_label: '1–2 Jam Sesi',
    price_idr: 1300000,
    deliverables:
      '1 Pasangan, 1 kostum, indoor/outdoor, arahan pose, 20 foto color grading, master file Google Drive (1 bulan).',
    is_active: true,
    sort_order: 5,
  },
  {
    id: 'pkg-prewed-gold',
    name: 'Prewedding — Gold',
    category: 'Prewedding',
    duration_label: '3–4 Jam Sesi',
    price_idr: 1800000,
    deliverables:
      '1 Pasangan, 2 ganti kostum, 1 fotografer utama + 1 asisten, 20 foto color grading, cetak 16R + bingkai minimalis, Drive 1 bulan.',
    is_active: true,
    sort_order: 6,
  },
  {
    id: 'pkg-prewed-platinum',
    name: 'Prewedding — Platinum',
    category: 'Prewedding',
    duration_label: 'Full Day (Maks. 6 Jam)',
    price_idr: 2400000,
    deliverables:
      '1 Pasangan, 3 ganti kostum, 1 fotografer utama + 1 asisten, 30 foto color grading, cetak 20R + bingkai minimalis, Drive 1 bulan.',
    is_active: true,
    sort_order: 7,
  },

  // 3. Candid Wedding
  {
    id: 'pkg-candid-akad',
    name: 'Candid Wedding — Akad Session',
    category: 'Candid Wedding',
    duration_label: 'Sesi Akad',
    price_idr: 1200000,
    deliverables:
      '1 Fotografer spesialis candid & dokumenter, 20 foto pilihan color grading, seluruh file Google Drive (1 bulan).',
    is_active: true,
    sort_order: 8,
  },
  {
    id: 'pkg-candid-wedding',
    name: 'Candid Wedding — Wedding Session',
    category: 'Candid Wedding',
    duration_label: 'Full Day (Maks. 8 Jam)',
    price_idr: 1500000,
    deliverables:
      '1 Fotografer spesialis candid, liputan spontan tamu, panggung & persiapan, 30 foto color grading, Drive 1 bulan.',
    is_active: true,
    sort_order: 9,
  },
  {
    id: 'pkg-candid-gold',
    name: 'Candid Wedding — Gold Candid',
    category: 'Candid Wedding',
    duration_label: 'Full Prosesi',
    price_idr: 2500000,
    deliverables:
      '1 Fotografer spesialis candid (Akad/Pemberkatan & Resepsi), 40 foto color grading, cetak 20R + bingkai, Drive 1 bulan.',
    is_active: true,
    sort_order: 10,
  },
  {
    id: 'pkg-candid-platinum',
    name: 'Candid Wedding — Platinum Candid',
    category: 'Candid Wedding',
    duration_label: 'Full Prosesi',
    price_idr: 3000000,
    deliverables:
      '1 Fotografer candid + 1 fotografer/asisten, 50 foto color grading, cetak 20R + bingkai, 1 album 100 foto, Drive 1 bulan.',
    is_active: true,
    sort_order: 11,
  },

  // 4. Wedding
  {
    id: 'pkg-wed-akad',
    name: 'Wedding — Akad Session',
    category: 'Wedding',
    duration_label: 'Sesi Akad',
    price_idr: 1500000,
    deliverables:
      '2 Fotografer profesional, 20 foto color grading, seluruh file dokumentasi di Google Drive (1 bulan).',
    is_active: true,
    sort_order: 12,
  },
  {
    id: 'pkg-wed-session',
    name: 'Wedding — Wedding Session',
    category: 'Wedding',
    duration_label: 'Full Day (Maks. 8 Jam)',
    price_idr: 2500000,
    deliverables:
      '2 Fotografer profesional, 20 foto color grading, seluruh file dokumentasi di Google Drive (1 bulan).',
    is_active: true,
    sort_order: 13,
  },
  {
    id: 'pkg-wed-gold',
    name: 'Wedding — Gold Package',
    category: 'Wedding',
    duration_label: 'Full Prosesi',
    price_idr: 5000000,
    deliverables:
      '2 Fotografer profesional, 30 foto color grading, cetak 20R + bingkai, 1 album kapasitas 100 foto, Drive 1 bulan.',
    is_active: true,
    sort_order: 14,
  },
  {
    id: 'pkg-wed-platinum',
    name: 'Wedding — Platinum Package',
    category: 'Wedding',
    duration_label: 'Full Prosesi',
    price_idr: 6500000,
    deliverables:
      '1 Fotografer utama + 1 spesialis candid + 1 asisten, 40 foto color grading, 2x cetak 20R + bingkai, 2x album 100 foto, Drive 1 bulan.',
    is_active: true,
    sort_order: 15,
  },

  // 5. Couple Session
  {
    id: 'pkg-couple-silver',
    name: 'Couple Session — Silver',
    category: 'Couple Session',
    duration_label: '1 Jam Sesi',
    price_idr: 800000,
    deliverables:
      '1 Pasangan, 1 kostum, indoor/outdoor, arahan pose, 20 foto color grading, seluruh file di Google Drive (1 bulan).',
    is_active: true,
    sort_order: 16,
  },
  {
    id: 'pkg-couple-gold',
    name: 'Couple Session — Gold',
    category: 'Couple Session',
    duration_label: '2–3 Jam Sesi',
    price_idr: 1200000,
    deliverables:
      '1 Pasangan, 1 kostum, indoor/outdoor, arahan pose, 30 foto color grading, seluruh file di Google Drive (1 bulan).',
    is_active: true,
    sort_order: 17,
  },

  // 6. Self Potret
  {
    id: 'pkg-self-silver',
    name: 'Self Potret — Silver',
    category: 'Self Potret',
    duration_label: '1 Jam Sesi',
    price_idr: 400000,
    deliverables:
      '1 Kostum, indoor/outdoor, arahan pose, 20 foto color grading, seluruh file di Google Drive (1 bulan).',
    is_active: true,
    sort_order: 18,
  },
  {
    id: 'pkg-self-gold',
    name: 'Self Potret — Gold',
    category: 'Self Potret',
    duration_label: '2–3 Jam Sesi',
    price_idr: 700000,
    deliverables:
      '2 Ganti kostum, indoor/outdoor, arahan pose, 30 foto color grading, seluruh file di Google Drive (1 bulan).',
    is_active: true,
    sort_order: 19,
  },
  {
    id: 'pkg-self-platinum',
    name: 'Self Potret — Platinum',
    category: 'Self Potret',
    duration_label: 'Full Day (Maks. 6 Jam)',
    price_idr: 1200000,
    deliverables:
      '3 Ganti kostum, 1 fotografer utama + 1 asisten, 40 foto color grading, seluruh file di Google Drive (1 bulan).',
    is_active: true,
    sort_order: 20,
  },

  // 7. Event/Grup
  {
    id: 'pkg-grup-silver',
    name: 'Grup Session — Silver',
    category: 'Event/Grup',
    duration_label: '1 Jam Sesi',
    price_idr: 1500000,
    deliverables:
      'Maksimal 10 orang, 1 kostum, 1 fotografer, 20 foto color grading, seluruh file di Google Drive (1 bulan).',
    is_active: true,
    sort_order: 21,
  },
  {
    id: 'pkg-grup-gold',
    name: 'Grup Session — Gold',
    category: 'Event/Grup',
    duration_label: '2–3 Jam Sesi',
    price_idr: 2500000,
    deliverables:
      'Maksimal 25 orang, 2 kostum, 1 fotografer + 1 asisten, 40 foto color grading, seluruh file di Google Drive (1 bulan).',
    is_active: true,
    sort_order: 22,
  },
  {
    id: 'pkg-event-silver',
    name: 'Event Coverage — Silver',
    category: 'Event/Grup',
    duration_label: '2 Jam Liputan',
    price_idr: 1800000,
    deliverables:
      '1 Fotografer + 1 asisten, liputan acara, 30 foto color grading, seluruh file di Google Drive (1 bulan).',
    is_active: true,
    sort_order: 23,
  },
  {
    id: 'pkg-event-gold',
    name: 'Event Coverage — Gold',
    category: 'Event/Grup',
    duration_label: '6 Jam Liputan',
    price_idr: 3500000,
    deliverables:
      '2 Fotografer + 1 asisten, liputan menyeluruh, 60 foto color grading, seluruh file di Google Drive (1 bulan).',
    is_active: true,
    sort_order: 24,
  },

  // 8. Produk/Building
  {
    id: 'pkg-produk-silver',
    name: 'Product — Silver',
    category: 'Produk/Building',
    duration_label: 'Maks. 2 Jam Sesi',
    price_idr: 1200000,
    deliverables:
      '5–10 menu/produk, pencahayaan natural tabletop & lifestyle, 20 foto color grading, file di Google Drive (1 bulan).',
    is_active: true,
    sort_order: 25,
  },
  {
    id: 'pkg-produk-gold',
    name: 'Product — Gold',
    category: 'Produk/Building',
    duration_label: '4–5 Jam Sesi',
    price_idr: 2500000,
    deliverables:
      '15–25 menu/produk, penataan properti kreatif, detail interior & human interest, 40 foto color grading.',
    is_active: true,
    sort_order: 26,
  },
  {
    id: 'pkg-building-silver',
    name: 'Building / Architecture — Silver',
    category: 'Produk/Building',
    duration_label: 'Maks. 3 Jam Sesi',
    price_idr: 3000000,
    deliverables:
      '1–2 tipe kamar + 1 area utama, pencahayaan siang (daylight), koreksi perspektif arsitektur, 30 foto color grading.',
    is_active: true,
    sort_order: 27,
  },
  {
    id: 'pkg-building-gold',
    name: 'Building / Architecture — Gold',
    category: 'Produk/Building',
    duration_label: 'Full Day (Maks. 8 Jam)',
    price_idr: 6000000,
    deliverables:
      'Semua tipe kamar, fasad, lobi & area pendukung, sesi siang + senja/golden hour, high-end architectural editing, 60 foto.',
    is_active: true,
    sort_order: 28,
  },

  // 9. Editing Servises
  {
    id: 'pkg-edit-color',
    name: 'Editing — Color Grading Package',
    category: 'Editing Servises',
    duration_label: 'Per 1 Foto',
    price_idr: 10000,
    deliverables:
      'Koreksi warna dasar (basic color grading), crop/resize, hapus latar polos, pembersihan debu ringan, 1x revisi.',
    is_active: true,
    sort_order: 29,
  },
  {
    id: 'pkg-edit-typo',
    name: 'Editing — Color Grading + Typography',
    category: 'Editing Servises',
    duration_label: 'Per 1 Foto',
    price_idr: 20000,
    deliverables:
      'Color grading, perapihan visual, tata letak tipografi editorial pada foto, hingga 2x revisi.',
    is_active: true,
    sort_order: 30,
  },
  {
    id: 'pkg-edit-carousel',
    name: 'Editing — Complete Package (Carousel)',
    category: 'Editing Servises',
    duration_label: 'Min. 10 Foto',
    price_idr: 150000,
    deliverables:
      'Penyuntingan penuh + tipografi + penyusunan carousel siap unggah untuk media sosial, hingga 2x revisi.',
    is_active: true,
    sort_order: 31,
  },
];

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
      session_time: '08:00 WIB',
      package_id: 'pkg-wed-gold',
      package_name: 'Wedding — Gold Package',
      package_price_idr: 5000000,
      payment_option: 'dp_50',
      dp_percentage: 50,
      dp_amount_idr: 2500000,
      remaining_amount_idr: 2500000,
      payment_status: 'dp_paid',
      payment_proof_url: '',
      payment_proof_name: '',
      payment_sender_name: 'Alisha Rahma',
      payment_uploaded_at: null,
      client_name: 'Alisha Rahma',
      partner_or_brand: 'Dimas Pratama',
      client_whatsapp: '6281298765432',
      client_email: 'alisha.rahma@example.com',
      client_instagram: '@alisharahma',
      event_location: 'Batusangkar, Kab. Tanah Datar',
      notes: 'Akad pagi pukul 08.00, dilanjutkan resepsi adat.',
      admin_note: 'DP sudah terverifikasi. Briefing H-5.',
      status: 'confirmed',
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: 'bk-seed-2',
      booking_code: `NV-${d2.replace(/-/g, '').slice(2)}-C4D1`,
      booking_date: d2,
      session_time: '15:30 WIB',
      package_id: 'pkg-prewed-gold',
      package_name: 'Prewedding — Gold',
      package_price_idr: 1800000,
      payment_option: 'dp_50',
      dp_percentage: 50,
      dp_amount_idr: 900000,
      remaining_amount_idr: 900000,
      payment_status: 'waiting_verification',
      payment_proof_url: '',
      payment_proof_name: '',
      payment_sender_name: 'Klara Wijaya',
      payment_uploaded_at: null,
      client_name: 'Klara Wijaya',
      partner_or_brand: 'Bima Santoso',
      client_whatsapp: '6281355501928',
      client_email: '',
      client_instagram: '@klarawjy',
      event_location: 'Padang Panjang / Lembah Anai',
      notes: 'Referensi tone hangat editorial dan 2 kostum.',
      admin_note: 'Menunggu konfirmasi titik temu lokasi.',
      status: 'pending',
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: 'bk-seed-3',
      booking_code: `NV-${d3.replace(/-/g, '').slice(2)}-BLK0`,
      booking_date: d3,
      session_time: '09:00 WIB',
      package_id: null,
      package_name: 'Studio Block',
      client_name: 'Jadwal Internal Studio',
      partner_or_brand: '',
      client_whatsapp: '',
      client_email: '',
      client_instagram: '',
      event_location: 'Batusangkar',
      notes: 'Kurasi & cetak arsip album klien.',
      admin_note: 'Diblokir manual oleh admin.',
      status: 'blocked',
      created_at: nowIso,
      updated_at: nowIso,
    },
  ];
}
