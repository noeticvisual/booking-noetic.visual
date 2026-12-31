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
    <footer className="border-t border-[#141312]/10 bg-[#F8F7F4] text-[#141312]">
      <div className="mx-auto max-w-[1240px] px-5 py-14 md:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
          <div className="md:col-span-5">
            <p className="font-editorial text-2xl font-medium text-[#141312]">
              {settings.vendor_name}
            </p>
            <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.2em] text-[#8C683D]">
              storynv · nv.grads
            </p>
          </div>

          <div className="md:col-span-3">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#5F5B54]">
              Menu
            </p>
            <ul className="mt-3 space-y-2 text-xs text-[#141312]/80">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('portfolio')}
                  className="hover:text-[#8C683D] transition-colors cursor-pointer"
                >
                  Portofolio
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('pricelist')}
                  className="hover:text-[#8C683D] transition-colors cursor-pointer"
                >
                  Pricelist
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('booking')}
                  className="hover:text-[#8C683D] transition-colors cursor-pointer"
                >
                  Cek Jadwal &amp; Booking
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('sorting')}
                  className="hover:text-[#8C683D] transition-colors cursor-pointer"
                >
                  Sortir Foto
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#5F5B54]">
              Kontak
            </p>
            <ul className="mt-3 space-y-2 text-xs text-[#141312]/80">
              {waNumber && (
                <li>
                  <a
                    href={`https://wa.me/${waNumber}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#8C683D] transition-colors"
                  >
                    WhatsApp (+{waNumber})
                  </a>
                </li>
              )}
              {settings.admin_email && (
                <li>
                  <a
                    href={`mailto:${settings.admin_email}`}
                    className="hover:text-[#8C683D] transition-colors"
                  >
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
                    className="hover:text-[#8C683D] transition-colors"
                  >
                    Instagram @noetic.visual
                  </a>
                </li>
              )}
              {safeTiktok && (
                <li>
                  <a
                    href={safeTiktok}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#8C683D] transition-colors"
                  >
                    TikTok @noetic.visual
                  </a>
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className="mt-10 border-t border-[#141312]/10 pt-5 text-[11px] text-[#5F5B54]">
          © {new Date().getFullYear()} {settings.vendor_name}
        </div>
      </div>
    </footer>
  );
}
