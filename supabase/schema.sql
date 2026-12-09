-- Skema Database & Keamanan RLS untuk noetic.visual
-- Jalankan satu kali di Supabase SQL Editor sebelum menghubungkan VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY

-- 1. Tabel Pengaturan Web & Opening Layout (1 baris singleton id = 1)
CREATE TABLE IF NOT EXISTS public.site_settings (
  id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  vendor_name TEXT NOT NULL DEFAULT 'noetic.visual',
  hero_preset TEXT NOT NULL DEFAULT 'split' CHECK (hero_preset IN ('split', 'cover', 'trio')),
  hero_eyebrow TEXT NOT NULL DEFAULT 'STORY BY NOETIC · BATUSANGKAR & DESTINASI',
  hero_headline TEXT NOT NULL DEFAULT 'We turn moments into feelings — jujur, intim, dan abadi.',
  hero_accent_word TEXT NOT NULL DEFAULT 'into feelings',
  hero_subheadline TEXT NOT NULL DEFAULT 'Noetic Visual started with one focus. Capture moments that feel honest. A lot of photos look good. Not all of them feel alive. Here, you get both.',
  hero_primary_cta TEXT NOT NULL DEFAULT 'Cek Tanggal & Booking',
  hero_secondary_cta TEXT NOT NULL DEFAULT 'Lihat Pricelist',
  hero_image_main TEXT NOT NULL DEFAULT '/src/assets/images/hero_editorial_wedding_1796283896027.jpg',
  hero_image_secondary TEXT NOT NULL DEFAULT '/src/assets/images/hero_triptych_detail_1796283896668.jpg',
  hero_image_tertiary TEXT NOT NULL DEFAULT '/src/assets/images/hero_triptych_portrait_1796283897212.jpg',
  studio_note TEXT NOT NULL DEFAULT 'Batusangkar, Kab. Tanah Datar, Sumatra Barat — melayani pemotretan dalam kota & destinasi.',
  show_quick_hub BOOLEAN NOT NULL DEFAULT true,
  show_calendar_section BOOLEAN NOT NULL DEFAULT true,
  show_pricelist_highlights BOOLEAN NOT NULL DEFAULT true,
  admin_whatsapp TEXT NOT NULL DEFAULT '6289504693849',
  admin_email TEXT NOT NULL DEFAULT 'noeticvisual@gmail.com',
  instagram_url TEXT NOT NULL DEFAULT 'https://www.instagram.com/noetic.visual',
  tiktok_url TEXT NOT NULL DEFAULT 'https://www.tiktok.com/@noetic.visual',
  portfolio_url TEXT NOT NULL DEFAULT 'https://noeticvisual.my.canva.site/portofolio-noetic-visual',
  portfolio_mode TEXT NOT NULL DEFAULT 'card' CHECK (portfolio_mode IN ('embed', 'card')),
  pricelist_url TEXT NOT NULL DEFAULT 'https://noeticvisual.my.canva.site/pricelistnoeticvisual',
  pricelist_mode TEXT NOT NULL DEFAULT 'card' CHECK (pricelist_mode IN ('embed', 'card')),
  external_booking_url TEXT NOT NULL DEFAULT 'https://docs.google.com/forms/d/e/1FAIpQLScnQWDVpnDVfZAXS61VgSrNimDQjkigki2O4kCF8BvJHHTeLw/viewform?usp=header',
  external_booking_mode TEXT NOT NULL DEFAULT 'native' CHECK (external_booking_mode IN ('native', 'embed', 'card')),
  photo_sorting_url TEXT NOT NULL DEFAULT '',
  photo_sorting_mode TEXT NOT NULL DEFAULT 'card' CHECK (photo_sorting_mode IN ('embed', 'card')),
  booking_terms TEXT NOT NULL DEFAULT 'Belum termasuk biaya akomodasi & transportasi luar kota (S&K berlaku). Soft file di Google Drive aktif selama 1 bulan. Studio terbuka menerima referensi visual dari klien.',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.site_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.site_settings
  ADD COLUMN IF NOT EXISTS portfolio_mode TEXT NOT NULL DEFAULT 'card',
  ADD COLUMN IF NOT EXISTS pricelist_mode TEXT NOT NULL DEFAULT 'card',
  ADD COLUMN IF NOT EXISTS external_booking_url TEXT NOT NULL DEFAULT 'https://docs.google.com/forms/d/e/1FAIpQLScnQWDVpnDVfZAXS61VgSrNimDQjkigki2O4kCF8BvJHHTeLw/viewform?usp=header',
  ADD COLUMN IF NOT EXISTS external_booking_mode TEXT NOT NULL DEFAULT 'native',
  ADD COLUMN IF NOT EXISTS photo_sorting_url TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS photo_sorting_mode TEXT NOT NULL DEFAULT 'card',
  ADD COLUMN IF NOT EXISTS booking_terms TEXT NOT NULL DEFAULT 'Belum termasuk biaya akomodasi & transportasi luar kota (S&K berlaku). Soft file di Google Drive aktif selama 1 bulan. Studio terbuka menerima referensi visual dari klien.';

-- 2. Tabel Daftar Paket Fotografi (Dropdown Booking & Ringkasan Pricelist)
CREATE TABLE IF NOT EXISTS public.packages (
  id UUID PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Graduation',
  duration_label TEXT NOT NULL DEFAULT '1 Jam Sesi',
  price_idr BIGINT NOT NULL DEFAULT 0,
  deliverables TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.packages (name, category, duration_label, price_idr, deliverables, sort_order)
SELECT * FROM (
  VALUES
    ('Graduation — Silver', 'Graduation', '1 Jam Sesi', 400000, '1 Wisudawan, 1 lokasi (indoor/outdoor), unlimited file di Google Drive (aktif 1 bulan), 20 foto edit.', 1),
    ('Graduation — Gold', 'Graduation', '1 Jam Sesi', 500000, '1 Wisudawan + teman/keluarga/pasangan, 1 lokasi, unlimited file Google Drive (1 bulan), 20 foto edit.', 2),
    ('Graduation — Platinum', 'Graduation', '1 Jam Sesi', 800000, '1 Wisudawan + teman/keluarga/pasangan, 1 lokasi, 30 foto edit, 1 cetak foto 20R + bingkai, Drive 1 bulan.', 3),
    ('Graduation — Exclusive', 'Graduation', '2 Jam Sesi', 1500000, '1 Wisudawan + teman/keluarga/pasangan, 2 lokasi, 30 foto edit, cetak foto 20R + bingkai, Drive 1 bulan.', 4),
    ('Prewedding — Silver', 'Prewedding', '1–2 Jam Sesi', 1300000, '1 Pasangan, 1 kostum, indoor/outdoor, arahan pose, 20 foto color grading, master file Google Drive (1 bulan).', 5),
    ('Prewedding — Gold', 'Prewedding', '3–4 Jam Sesi', 1800000, '1 Pasangan, 2 ganti kostum, 1 fotografer utama + 1 asisten, 20 foto color grading, cetak 16R + bingkai minimalis.', 6),
    ('Prewedding — Platinum', 'Prewedding', 'Full Day (Maks. 6 Jam)', 2400000, '1 Pasangan, 3 ganti kostum, 1 fotografer utama + 1 asisten, 30 foto color grading, cetak 20R + bingkai minimalis.', 7),
    ('Candid Wedding — Akad Session', 'Candid Wedding', 'Sesi Akad', 1200000, '1 Fotografer spesialis candid & dokumenter, 20 foto pilihan color grading, file Google Drive (1 bulan).', 8),
    ('Candid Wedding — Wedding Session', 'Candid Wedding', 'Full Day (Maks. 8 Jam)', 1500000, '1 Fotografer spesialis candid, liputan spontan tamu, panggung & persiapan, 30 foto color grading.', 9),
    ('Candid Wedding — Gold Candid', 'Candid Wedding', 'Full Prosesi', 2500000, '1 Fotografer spesialis candid (Akad & Resepsi), 40 foto color grading, cetak 20R + bingkai, Drive 1 bulan.', 10),
    ('Candid Wedding — Platinum Candid', 'Candid Wedding', 'Full Prosesi', 3000000, '1 Fotografer candid + 1 fotografer/asisten, 50 foto color grading, cetak 20R + bingkai, 1 album 100 foto.', 11),
    ('Wedding — Akad Session', 'Wedding', 'Sesi Akad', 1500000, '2 Fotografer profesional, 20 foto color grading, seluruh file dokumentasi di Google Drive (1 bulan).', 12),
    ('Wedding — Wedding Session', 'Wedding', 'Full Day (Maks. 8 Jam)', 2500000, '2 Fotografer profesional, 20 foto color grading, seluruh file dokumentasi di Google Drive (1 bulan).', 13),
    ('Wedding — Gold Package', 'Wedding', 'Full Prosesi', 5000000, '2 Fotografer profesional, 30 foto color grading, cetak 20R + bingkai, 1 album 100 foto, Drive 1 bulan.', 14),
    ('Wedding — Platinum Package', 'Wedding', 'Full Prosesi', 6500000, '1 Fotografer utama + 1 spesialis candid + 1 asisten, 40 foto color grading, 2x cetak 20R + bingkai, 2x album 100 foto.', 15),
    ('Couple Session — Silver', 'Couple Session', '1 Jam Sesi', 800000, '1 Pasangan, 1 kostum, indoor/outdoor, arahan pose, 20 foto color grading, Drive 1 bulan.', 16),
    ('Couple Session — Gold', 'Couple Session', '2–3 Jam Sesi', 1200000, '1 Pasangan, 1 kostum, indoor/outdoor, arahan pose, 30 foto color grading, Drive 1 bulan.', 17),
    ('Self Potret — Silver', 'Self Potret', '1 Jam Sesi', 400000, '1 Kostum, indoor/outdoor, arahan pose, 20 foto color grading, Drive 1 bulan.', 18),
    ('Self Potret — Gold', 'Self Potret', '2–3 Jam Sesi', 700000, '2 Ganti kostum, indoor/outdoor, arahan pose, 30 foto color grading, Drive 1 bulan.', 19),
    ('Self Potret — Platinum', 'Self Potret', 'Full Day (Maks. 6 Jam)', 1200000, '3 Ganti kostum, 1 fotografer utama + 1 asisten, 40 foto color grading, Drive 1 bulan.', 20),
    ('Grup Session — Silver', 'Event/Grup', '1 Jam Sesi', 1500000, 'Maksimal 10 orang, 1 kostum, 1 fotografer, 20 foto color grading, Drive 1 bulan.', 21),
    ('Grup Session — Gold', 'Event/Grup', '2–3 Jam Sesi', 2500000, 'Maksimal 25 orang, 2 kostum, 1 fotografer + 1 asisten, 40 foto color grading, Drive 1 bulan.', 22),
    ('Event Coverage — Silver', 'Event/Grup', '2 Jam Liputan', 1800000, '1 Fotografer + 1 asisten, liputan acara, 30 foto color grading, Drive 1 bulan.', 23),
    ('Event Coverage — Gold', 'Event/Grup', '6 Jam Liputan', 3500000, '2 Fotografer + 1 asisten, liputan menyeluruh, 60 foto color grading, Drive 1 bulan.', 24),
    ('Product — Silver', 'Produk/Building', 'Maks. 2 Jam Sesi', 1200000, '5–10 menu/produk, pencahayaan natural tabletop & lifestyle, 20 foto color grading, Drive 1 bulan.', 25),
    ('Product — Gold', 'Produk/Building', '4–5 Jam Sesi', 2500000, '15–25 menu/produk, penataan properti kreatif, detail interior & human interest, 40 foto color grading.', 26),
    ('Building / Architecture — Silver', 'Produk/Building', 'Maks. 3 Jam Sesi', 3000000, '1–2 tipe kamar + 1 area utama, pencahayaan siang (daylight), koreksi perspektif arsitektur, 30 foto.', 27),
    ('Building / Architecture — Gold', 'Produk/Building', 'Full Day (Maks. 8 Jam)', 6000000, 'Semua tipe kamar, fasad, lobi & area pendukung, daylight + twilight/golden hour, 60 foto arsitektur.', 28),
    ('Editing — Color Grading Package', 'Editing Servises', 'Per 1 Foto', 10000, 'Koreksi warna dasar, crop/resize, hapus latar polos, pembersihan debu ringan, 1x revisi.', 29),
    ('Editing — Color Grading + Typography', 'Editing Servises', 'Per 1 Foto', 20000, 'Color grading, perapihan visual, tata letak tipografi editorial pada foto, hingga 2x revisi.', 30),
    ('Editing — Complete Package (Carousel)', 'Editing Servises', 'Min. 10 Foto', 150000, 'Penyuntingan penuh + tipografi + penyusunan carousel media sosial, hingga 2x revisi.', 31)
) AS v(name, category, duration_label, price_idr, deliverables, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM public.packages);

-- 3. Tabel Booking & Blokir Kalender
CREATE TABLE IF NOT EXISTS public.bookings (
  id UUID PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
  booking_code TEXT NOT NULL UNIQUE,
  booking_date DATE NOT NULL,
  session_time TEXT NOT NULL DEFAULT '09:00 WIB',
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
DROP FUNCTION IF EXISTS public.get_public_calendar(DATE, DATE);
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

-- 7. RPC Aman untuk Submit Booking Klien (Menghindari galat 42501 & validasi tanggal WIB; email opsional sesuai Google Form)
DROP FUNCTION IF EXISTS public.submit_booking(DATE, TEXT, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT);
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
    COALESCE(NULLIF(trim(p_session_time), ''), '09:00 WIB'),
    p_package_id,
    v_pkg_name,
    trim(p_client_name),
    COALESCE(trim(p_partner_or_brand), ''),
    trim(p_client_whatsapp),
    COALESCE(trim(p_client_email), ''),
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

-- 8. Tabel Foto Galeri Portofolio Personal & Album Tambahan (Persisten di PostgreSQL, hanya Admin yang dapat mengubah/menghapus)
CREATE TABLE IF NOT EXISTS public.portfolio_photos (
  id UUID PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
  category TEXT NOT NULL DEFAULT 'Graduation',
  eyebrow TEXT NOT NULL DEFAULT 'NOETIC ARCHIVE',
  title TEXT NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  image_src TEXT NOT NULL,
  image_alt TEXT NOT NULL DEFAULT '',
  album_images JSONB NOT NULL DEFAULT '[]'::jsonb,
  sort_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.portfolio_photos
  ADD COLUMN IF NOT EXISTS album_images JSONB NOT NULL DEFAULT '[]'::jsonb;

INSERT INTO public.portfolio_photos (category, eyebrow, title, caption, image_src, image_alt, sort_order)
SELECT * FROM (
  VALUES
    ('Graduation', 'NV.GRADS', 'Graduation & Kampus Editorial', 'Potret kelulusan yang tenang dan berkarakter, mengabadikan momen personal bersama keluarga, pasangan, dan sahabat dekat.', '/src/assets/images/portfolio_graduation_editorial_1796389477046.jpg', 'Potret wisuda editorial oleh noetic.visual di bawah cahaya alami', 1),
    ('Wedding', 'WEDDING ARCHIVE', 'Akad & Resepsi Pernikahan', 'Dokumentasi prosesi penuh dari persiapan pagi hingga resepsi, dengan perhatian pada detail busana, ekspresi, dan arsitektur tempat.', '/src/assets/images/hero_editorial_wedding_1796283896027.jpg', 'Pasangan pengantin dalam komposisi editorial wedding noetic.visual', 2),
    ('Prewedding', 'PREWEDDING STORY', 'Sesi Prewedding & Cerita Ruang', 'Arahan pose natural dan eksplorasi lokasi indoor maupun outdoor untuk merangkum karakter unik setiap pasangan.', '/src/assets/images/hero_triptych_detail_1796283896668.jpg', 'Detail sesi prewedding dengan palet hangat alami', 3),
    ('Candid Wedding', 'CANDID MOMENT', 'Dokumenter Spontan & Emosi Tamu', 'Fotografer spesialis candid yang menangkap tawa keluarga, momen haru orang tua, serta interaksi spontan tanpa dibuat-buat.', '/src/assets/images/hero_triptych_portrait_1796283897212.jpg', 'Potret dokumenter candid yang menangkap emosi jujur', 4),
    ('Couple Session', 'COUPLE SESSION', 'Potret Pasangan Intim', 'Sesi santai berdurasi 1 hingga 3 jam dengan arahan gaya alami untuk merayakan momen berdua tanpa menunggu hari pernikahan.', '/src/assets/images/hero_editorial_wedding_1796283896027.jpg', 'Sesi foto pasangan dengan pencahayaan lembut sore hari', 5),
    ('Self Potret', 'SELF POTRET / MODEL', 'Potret Personal & Lookbook Model', 'Sesi solo dengan arahan ekspresi dan komposisi terkurasi untuk profil kreatif, personal branding, maupun arsip diri.', '/src/assets/images/hero_triptych_portrait_1796283897212.jpg', 'Potret solo bergaya editorial minimalis di cahaya jendela', 6),
    ('Event/Grup', 'EVENT & GROUP', 'Dokumentasi Acara & Foto Grup', 'Liputan acara komunitas, gathering keluarga besar, hingga konser atau seminar dengan komposisi rapi dan terarah.', '/src/assets/images/portal_lookbook_studio_1796283897646.jpg', 'Dokumentasi ruang acara dan arsip cetak studio', 7),
    ('Produk/Building', 'PRODUCT & ARCHITECTURE', 'Komersial Produk, F&B & Properti', 'Fotografi katalog menu, tabletop lifestyle, interior kafe, vila, dan fasad bangunan dengan koreksi perspektif presisi.', '/src/assets/images/portfolio_architecture_minimal_1796389478148.jpg', 'Fotografi arsitektur dan interior minimalis oleh noetic.visual', 8),
    ('Editing Servises', 'EDITING SERVICES', 'Color Grading & Desain Carousel', 'Layanan penyuntingan warna khas noetic.visual, perapihan foto, tipografi editorial, hingga rangkaian carousel media sosial.', '/src/assets/images/portal_lookbook_studio_1796283897646.jpg', 'Meja kurasi dan penyuntingan foto noetic.visual', 9)
) AS v(category, eyebrow, title, caption, image_src, image_alt, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM public.portfolio_photos);

ALTER TABLE public.portfolio_photos ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.portfolio_photos FROM anon, authenticated;
GRANT SELECT ON TABLE public.portfolio_photos TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.portfolio_photos TO authenticated;

DROP POLICY IF EXISTS "Public read active portfolio photos" ON public.portfolio_photos;
CREATE POLICY "Public read active portfolio photos"
  ON public.portfolio_photos FOR SELECT
  TO anon, authenticated
  USING (is_active = true OR (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'));

DROP POLICY IF EXISTS "Admin manage portfolio photos" ON public.portfolio_photos;
CREATE POLICY "Admin manage portfolio photos"
  ON public.portfolio_photos FOR ALL
  TO authenticated
  USING ((((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'))
  WITH CHECK ((((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'));

-- 9. Bucket Penyimpanan Foto Studio (Supabase Storage - dibungkus aman agar tidak gagal bila izin owner storage.objects dibatasi)
DO $$
BEGIN
  BEGIN
    INSERT INTO storage.buckets (id, name, public)
    VALUES ('studio-media', 'studio-media', true)
    ON CONFLICT (id) DO NOTHING;
  EXCEPTION
    WHEN insufficient_privilege OR undefined_table OR undefined_object THEN
      RAISE NOTICE 'Pembuatan bucket studio-media dilewati.';
  END;

  BEGIN
    DROP POLICY IF EXISTS "Public read studio media" ON storage.objects;
    CREATE POLICY "Public read studio media"
      ON storage.objects FOR SELECT
      TO anon, authenticated
      USING (bucket_id = 'studio-media');

    DROP POLICY IF EXISTS "Admin upload studio media" ON storage.objects;
    CREATE POLICY "Admin upload studio media"
      ON storage.objects FOR INSERT
      TO authenticated
      WITH CHECK (bucket_id = 'studio-media' AND (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'));

    DROP POLICY IF EXISTS "Admin update studio media" ON storage.objects;
    CREATE POLICY "Admin update studio media"
      ON storage.objects FOR UPDATE
      TO authenticated
      USING (bucket_id = 'studio-media' AND (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'))
      WITH CHECK (bucket_id = 'studio-media' AND (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'));

    DROP POLICY IF EXISTS "Admin delete studio media" ON storage.objects;
    CREATE POLICY "Admin delete studio media"
      ON storage.objects FOR DELETE
      TO authenticated
      USING (bucket_id = 'studio-media' AND (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'));
  EXCEPTION
    WHEN insufficient_privilege OR undefined_table OR undefined_object THEN
      RAISE NOTICE 'Kebijakan storage.objects dilewati karena izin owner Supabase Storage; foto tetap tersimpan otomatis di PostgreSQL.';
  END;
END $$;

-- 10. Aktifkan Sinkronisasi Realtime Client ↔ Admin di Supabase
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['bookings', 'packages', 'site_settings', 'portfolio_photos']
  LOOP
    BEGIN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', t);
    EXCEPTION
      WHEN duplicate_object OR undefined_object OR insufficient_privilege THEN NULL;
      WHEN OTHERS THEN NULL;
    END;
  END LOOP;
END $$;
