export type HeroPreset = 'split' | 'cover' | 'trio';
export type PortalMode = 'embed' | 'card';
export type ExternalBookingMode = 'native' | 'embed' | 'card';
export type BookingStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'blocked';
export type PaymentOption = 'dp_30' | 'dp_50' | 'full';
export type PaymentStatus = 'unpaid' | 'waiting_verification' | 'dp_paid' | 'paid_in_full';
export type PaymentMethod = 'Bank Nagari' | 'Cash' | 'QRIS';

export const PAYMENT_METHODS: readonly PaymentMethod[] = [
  'Bank Nagari',
  'Cash',
  'QRIS',
] as const;

export interface PaymentHistoryEntry {
  amount_idr: number;
  method: PaymentMethod | string;
  note?: string;
  recorded_at: string;
}

export const SERVICE_CATEGORIES = [
  'Graduation',
  'Wedding',
  'Prewedding',
  'Candid Wedding',
  'Self Potret',
  'Couple Session',
  'Event/Grup',
  'Produk/Building',
  'Editing Servises',
] as const;

export type ServiceCategory = (typeof SERVICE_CATEGORIES)[number];

export type AppRoute =
  | 'home'
  | 'portfolio'
  | 'pricelist'
  | 'booking'
  | 'sorting'
  | 'admin'
  | 'admin-login';

export interface SiteSettings {
  id: number;
  vendor_name: string;
  hero_preset: HeroPreset;
  hero_eyebrow: string;
  hero_headline: string;
  hero_accent_word: string;
  hero_subheadline: string;
  hero_primary_cta: string;
  hero_secondary_cta: string;
  hero_image_main: string;
  hero_image_secondary: string;
  hero_image_tertiary: string;
  studio_note: string;
  show_quick_hub: boolean;
  show_calendar_section: boolean;
  show_pricelist_highlights: boolean;
  admin_whatsapp: string;
  admin_email: string;
  instagram_url: string;
  tiktok_url?: string;
  portfolio_url: string;
  portfolio_mode: PortalMode;
  pricelist_url: string;
  pricelist_mode: PortalMode;
  external_booking_url: string;
  external_booking_mode: ExternalBookingMode;
  photo_sorting_url: string;
  photo_sorting_mode: PortalMode;
  booking_terms: string;
  bank_name: string;
  bank_account_number: string;
  bank_account_holder: string;
  default_time_slots?: string[];
  max_bookings_per_date?: number;
  updated_at?: string;
}

export interface PhotographyPackage {
  id: string;
  name: string;
  category: string;
  duration_label: string;
  price_idr: number;
  deliverables: string;
  is_active: boolean;
  sort_order: number;
  created_at?: string;
}

export interface PortfolioShowcaseItem {
  id: string;
  category: ServiceCategory | string;
  eyebrow: string;
  title: string;
  caption: string;
  image_src: string;
  image_alt: string;
  album_images?: string[];
  sort_order?: number;
  is_active?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface BookingRecord {
  id: string;
  booking_code: string;
  booking_date: string; // YYYY-MM-DD pure date string
  session_time: string;
  slot_time_key?: string;
  package_id: string | null;
  package_name: string;
  package_price_idr?: number;
  payment_option?: PaymentOption;
  dp_percentage?: number;
  dp_amount_idr?: number;
  paid_amount_idr?: number;
  remaining_amount_idr?: number;
  payment_status?: PaymentStatus;
  payment_method?: PaymentMethod | string;
  payment_history?: PaymentHistoryEntry[];
  settled_at?: string | null;
  payment_proof_url?: string;
  payment_proof_name?: string;
  payment_sender_name?: string;
  payment_uploaded_at?: string | null;
  client_name: string;
  partner_or_brand: string;
  client_whatsapp: string;
  client_email: string;
  client_instagram: string;
  event_location: string;
  notes: string;
  admin_note: string;
  status: BookingStatus;
  created_at: string;
  updated_at: string;
}

export interface PublicCalendarEntry {
  booking_date: string;
  status: 'pending' | 'confirmed' | 'blocked';
  session_time?: string;
  slot_time_key?: string;
}

export interface BookingSubmissionInput {
  booking_date: string;
  session_time: string;
  package_id: string | null;
  package_name: string;
  payment_option?: PaymentOption;
  client_name: string;
  partner_or_brand: string;
  client_whatsapp: string;
  client_email: string;
  client_instagram: string;
  event_location: string;
  notes: string;
}

export interface BookingReceipt {
  booking_code: string;
  booking_date: string;
  package_name: string;
  status: BookingStatus;
  client_name: string;
  session_time: string;
  event_location: string;
  client_whatsapp?: string;
  package_price_idr?: number;
  payment_option?: PaymentOption;
  dp_percentage?: number;
  dp_amount_idr?: number;
  remaining_amount_idr?: number;
  payment_status?: PaymentStatus;
  payment_method?: PaymentMethod | string;
  payment_proof_url?: string;
  payment_proof_name?: string;
  payment_sender_name?: string;
}
