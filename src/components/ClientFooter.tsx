import type { AppRoute, SiteSettings } from '../types/studio';
import { isSafeHttpUrl } from '../utils/urlNormalizer';
import { sanitizeWhatsAppNumber } from '../utils/bookingValidation';

interface ClientFooterProps {
  settings: SiteSettings;
  onNavigate: (route: AppRoute) => void;
}

export function ClientFooter({ settings, onNavigate }: ClientFooterProps) {
  const waNumber = sanitizeWhatsAppNumber(settings.admin_whatsapp);
  const safeInstagram = isSafeHttpUrl(settings.instagram_url) ? settings.instagram_url : null;
  const safeTiktok =
    settings.tiktok_url && isSafeHttpUrl(settings.tiktok_url) ? settings.tiktok_url : null;

  return (
    <footer className="border-t border-[#141413]/15 bg-[#EFECE4]/60 text-[#141413]">
      <div className="mx-auto max-w-[1200px] px-5 py-12 md:px-8">
        <div className="grid gap-8 md:grid-cols-12">
          <div className="md:col-span-5">
            <p className="font-editorial text-2xl font-medium">{settings.vendor_name}</p>
            <p className="mt-2 max-w-sm text-xs leading-relaxed text-[#5C5A55]">
              {settings.studio_note}
            </p>
          </div>

          <div className="md:col-span-3">
            <p className="text-xs font-medium uppercase tracking-wider text-[#5C5A55]">Navigasi</p>
            <ul className="mt-3 space-y-2 text-xs text-[#141413]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('home')}
                  className="hover:text-[#8C5E3C] cursor-pointer"
                >
                  Beranda
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('portfolio')}
                  className="hover:text-[#8C5E3C] cursor-pointer"
                >
                  Portofolio
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('pricelist')}
                  className="hover:text-[#8C5E3C] cursor-pointer"
                >
                  Pricelist
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('booking')}
                  className="hover:text-[#8C5E3C] cursor-pointer"
                >
                  Cek Tanggal &amp; Booking
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('sorting')}
                  className="hover:text-[#8C5E3C] cursor-pointer"
                >
                  Sortir Foto
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4">
            <p className="text-xs font-medium uppercase tracking-wider text-[#5C5A55]">
              Kontak Studio
            </p>
            <ul className="mt-3 space-y-2 text-xs text-[#141413]">
              {waNumber && (
                <li>
                  <a
                    href={`https://wa.me/${waNumber}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#8C5E3C]"
                  >
                    WhatsApp Studio (+{waNumber})
                  </a>
                </li>
              )}
              {settings.admin_email && (
                <li>
                  <a href={`mailto:${settings.admin_email}`} className="hover:text-[#8C5E3C]">
                    {settings.admin_email}
                  </a>
                </li>
              )}
              {safeInstagram && (
                <li>
                  <a
                    href={safeInstagram}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#8C5E3C]"
                  >
                    Instagram (@noetic.visual)
                  </a>
                </li>
              )}
              {safeTiktok && (
                <li>
                  <a
                    href={safeTiktok}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#8C5E3C]"
                  >
                    TikTok (@noetic.visual)
                  </a>
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className="mt-10 border-t border-[#141413]/12 pt-6 text-xs text-[#5C5A55]">
          © {new Date().getFullYear()} {settings.vendor_name}. Seluruh hak cipta dilindungi.
        </div>
      </div>
    </footer>
  );
}
