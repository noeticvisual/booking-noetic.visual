-- Skema Database & Keamanan RLS untuk noetic.visual
-- Jalankan satu kali di Supabase SQL Editor sebelum menghubungkan VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY

-- 1. Tabel Pengaturan Web & Opening Layout (1 baris singleton id = 1)
CREATE TABLE IF NOT EXISTS public.site_settings (
  id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  vendor_name TEXT NOT NULL DEFAULT 'noetic.visual',
  hero_preset TEXT NOT NULL DEFAULT 'split' CHECK (hero_preset IN ('split', 'cover', 'trio')),
  hero_eyebrow TEXT NOT NULL DEFAULT 'EDITORIAL & DOCUMENTARY PHOTOGRAPHY',
  hero_headline TEXT NOT NULL DEFAULT 'Mengabadikan ruang, cahaya, dan momen tanpa dibuat-buat.',
  hero_accent_word TEXT NOT NULL DEFAULT 'tanpa dibuat-buat.',
  hero_subheadline TEXT NOT NULL DEFAULT 'Studio fotografi independen dengan pendekatan dokumenter dan kurasi visual yang intim untuk pernikahan, potret editorial, dan proyek komersial.',
  hero_primary_cta TEXT NOT NULL DEFAULT 'Cek Tanggal & Booking',
  hero_secondary_cta TEXT NOT NULL DEFAULT 'Lihat Pricelist',
  hero_image_main TEXT NOT NULL DEFAULT '/src/assets/images/hero_editorial_wedding_1796283896027.jpg',
  hero_image_secondary TEXT NOT NULL DEFAULT '/src/assets/images/hero_triptych_detail_1796283896668.jpg',
  hero_image_tertiary TEXT NOT NULL DEFAULT '/src/assets/images/hero_triptych_portrait_1796283897212.jpg',
  studio_note TEXT NOT NULL DEFAULT 'Berbasis di Indonesia — melayani pemotretan dalam kota & destinasi.',
  show_quick_hub BOOLEAN NOT NULL DEFAULT true,
  show_calendar_section BOOLEAN NOT NULL DEFAULT true,
  show_pricelist_highlights BOOLEAN NOT NULL DEFAULT true,
  admin_whatsapp TEXT NOT NULL DEFAULT '6281234567890',
  admin_email TEXT NOT NULL DEFAULT 'hello@noeticvisual.com',
  instagram_url TEXT NOT NULL DEFAULT 'https://instagram.com/noetic.visual',
  portfolio_url TEXT NOT NULL DEFAULT '',
  portfolio_mode TEXT NOT NULL DEFAULT 'embed' CHECK (portfolio_mode IN ('embed', 'card')),
  pricelist_url TEXT NOT NULL DEFAULT '',
  pricelist_mode TEXT NOT NULL DEFAULT 'embed' CHECK (pricelist_mode IN ('embed', 'card')),
  external_booking_url TEXT NOT NULL DEFAULT '',
  external_booking_mode TEXT NOT NULL DEFAULT 'native' CHECK (external_booking_mode IN ('native', 'embed', 'card')),
  photo_sorting_url TEXT NOT NULL DEFAULT '',
  photo_sorting_mode TEXT NOT NULL DEFAULT 'embed' CHECK (photo_sorting_mode IN ('embed', 'card')),
  booking_terms TEXT NOT NULL DEFAULT 'Tanggal resmi terkunci setelah verifikasi admin dan pembayaran uang muka (DP) 30%.',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.site_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- 2. Tabel Daftar Paket Fotografi (Dropdown Booking & Ringkasan Pricelist)
CREATE TABLE IF NOT EXISTS public.packages (
  id UUID PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Wedding',
  duration_label TEXT NOT NULL DEFAULT '8 Jam Liputan',
  price_idr BIGINT NOT NULL DEFAULT 0,
  deliverables TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.packages (name, category, duration_label, price_idr, deliverables, sort_order)
SELECT * FROM (
  VALUES
    ('Intimate Wedding Archive', 'Wedding', '8 Jam Liputan', 6500000, '2 Fotografer, 300+ Foto Terkurasi, Galeri Sortir Online', 1),
    ('Full-Day Editorial Wedding', 'Wedding', '12 Jam Liputan', 9500000, '2 Fotografer, Album Cetak Fine Art, Galeri Online 1 Tahun', 2),
    ('Prewedding Story Session', 'Prewedding', '4 Jam Sesi', 3500000, '1 Fotografer Utama, 2 Lokasi, 80+ Foto High-Res', 3),
    ('Portrait & Brand Lookbook', 'Commercial', '3 Jam Sesi', 2500000, 'Art Direction, 40 Foto Retouch Editorial', 4)
) AS v(name, category, duration_label, price_idr, deliverables, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM public.packages);

-- 3. Tabel Booking & Blokir Kalender
CREATE TABLE IF NOT EXISTS public.bookings (
  id UUID PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
  booking_code TEXT NOT NULL UNIQUE,
  booking_date DATE NOT NULL,
  session_time TEXT NOT NULL DEFAULT 'Full Day (Fleksibel)',
  package_id UUID REFERENCES public.packages(id) ON DELETE SET NULL,
  package_name TEXT NOT NULL DEFAULT '',
  client_name TEXT NOT NULL DEFAULT '',
  partner_or_brand TEXT NOT NULL DEFAULT '',
  client_whatsapp TEXT NOT NULL DEFAULT '',
  client_email TEXT NOT NULL DEFAULT '',
  client_instagram TEXT NOT NULL DEFAULT '',
  event_location TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  admin_note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'completed', 'cancelled', 'blocked')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indeks Unik Parsial: Mencegah Double-Booking secara atomik tanpa menahan tanggal yang sudah dibatalkan
CREATE UNIQUE INDEX IF NOT EXISTS idx_bookings_unique_active_date
  ON public.bookings (booking_date)
  WHERE status IN ('pending', 'confirmed', 'blocked');

CREATE INDEX IF NOT EXISTS idx_bookings_date_status
  ON public.bookings (booking_date, status);

-- 4. Aktifkan Row Level Security (RLS) & Cabut Grant Bawaan Berlebih
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.packages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.site_settings FROM anon, authenticated;
REVOKE ALL ON TABLE public.packages FROM anon, authenticated;
REVOKE ALL ON TABLE public.bookings FROM anon, authenticated;

GRANT SELECT ON TABLE public.site_settings TO anon, authenticated;
GRANT INSERT, UPDATE ON TABLE public.site_settings TO authenticated;

GRANT SELECT ON TABLE public.packages TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.packages TO authenticated;

-- Tabel bookings TIDAK diberi akses langsung untuk anon demi melindungi privasi klien
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.bookings TO authenticated;

-- 5. Kebijakan RLS (Cek peran admin lewat app_metadata pada JWT)
DROP POLICY IF EXISTS "Public read site settings" ON public.site_settings;
CREATE POLICY "Public read site settings"
  ON public.site_settings FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Admin update site settings" ON public.site_settings;
CREATE POLICY "Admin update site settings"
  ON public.site_settings FOR UPDATE
  TO authenticated
  USING ((((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'))
  WITH CHECK ((((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'));

DROP POLICY IF EXISTS "Admin insert site settings" ON public.site_settings;
CREATE POLICY "Admin insert site settings"
  ON public.site_settings FOR INSERT
  TO authenticated
  WITH CHECK ((((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'));

DROP POLICY IF EXISTS "Public read active packages" ON public.packages;
CREATE POLICY "Public read active packages"
  ON public.packages FOR SELECT
  TO anon, authenticated
  USING (is_active = true OR (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'));

DROP POLICY IF EXISTS "Admin manage packages" ON public.packages;
CREATE POLICY "Admin manage packages"
  ON public.packages FOR ALL
  TO authenticated
  USING ((((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'))
  WITH CHECK ((((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'));

DROP POLICY IF EXISTS "Admin full access bookings" ON public.bookings;
CREATE POLICY "Admin full access bookings"
  ON public.bookings FOR ALL
  TO authenticated
  USING ((((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'))
  WITH CHECK ((((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'));

-- 6. RPC Aman untuk Kalender Publik (Hanya mengembalikan tanggal & status, TANPA data pribadi klien)
CREATE OR REPLACE FUNCTION public.get_public_calendar(p_start DATE, p_end DATE)
RETURNS TABLE (booking_date DATE, status TEXT)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT b.booking_date, b.status
  FROM public.bookings b
  WHERE b.booking_date BETWEEN p_start AND p_end
    AND b.status IN ('pending', 'confirmed', 'blocked')
  ORDER BY b.booking_date ASC;
$$;

REVOKE ALL ON FUNCTION public.get_public_calendar(DATE, DATE) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_calendar(DATE, DATE) TO anon, authenticated;

-- 7. RPC Aman untuk Submit Booking Klien (Menghindari galat 42501 & validasi tanggal WIB)
CREATE OR REPLACE FUNCTION public.submit_booking(
  p_booking_date DATE,
  p_session_time TEXT,
  p_package_id UUID,
  p_package_name TEXT,
  p_client_name TEXT,
  p_partner_or_brand TEXT,
  p_client_whatsapp TEXT,
  p_client_email TEXT,
  p_client_instagram TEXT,
  p_event_location TEXT,
  p_notes TEXT
)
RETURNS TABLE (
  booking_code TEXT,
  booking_date DATE,
  package_name TEXT,
  status TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_code TEXT;
  v_pkg_name TEXT;
  v_status TEXT := 'pending';
BEGIN
  IF p_booking_date IS NULL OR p_booking_date < (now() AT TIME ZONE 'Asia/Jakarta')::date THEN
    RAISE EXCEPTION 'INVALID_OR_PAST_DATE';
  END IF;

  IF trim(coalesce(p_client_name, '')) = ''
     OR trim(coalesce(p_client_whatsapp, '')) = ''
     OR trim(coalesce(p_client_email, '')) = ''
     OR trim(coalesce(p_event_location, '')) = '' THEN
    RAISE EXCEPTION 'MISSING_REQUIRED_FIELDS';
  END IF;

  IF p_package_id IS NOT NULL THEN
    SELECT p.name INTO v_pkg_name FROM public.packages p WHERE p.id = p_package_id AND p.is_active = true;
  END IF;

  IF v_pkg_name IS NULL THEN
    v_pkg_name := COALESCE(NULLIF(trim(p_package_name), ''), 'Custom Session');
  END IF;

  v_code := 'NV-' || to_char(p_booking_date, 'YYMMDD') || '-' || upper(substring(replace(pg_catalog.gen_random_uuid()::text, '-', '') from 1 for 4));

  INSERT INTO public.bookings (
    booking_code, booking_date, session_time, package_id, package_name,
    client_name, partner_or_brand, client_whatsapp, client_email,
    client_instagram, event_location, notes, status
  )
  VALUES (
    v_code,
    p_booking_date,
    COALESCE(NULLIF(trim(p_session_time), ''), 'Full Day (Fleksibel)'),
    p_package_id,
    v_pkg_name,
    trim(p_client_name),
    COALESCE(trim(p_partner_or_brand), ''),
    trim(p_client_whatsapp),
    trim(p_client_email),
    COALESCE(trim(p_client_instagram), ''),
    trim(p_event_location),
    COALESCE(trim(p_notes), ''),
    v_status
  );

  RETURN QUERY SELECT v_code, p_booking_date, v_pkg_name, v_status;
EXCEPTION
  WHEN unique_violation THEN
    RAISE EXCEPTION 'DATE_ALREADY_BOOKED' USING ERRCODE = '23505';
END;
$$;

REVOKE ALL ON FUNCTION public.submit_booking(DATE, TEXT, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_booking(DATE, TEXT, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;
