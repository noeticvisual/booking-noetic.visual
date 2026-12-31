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
    <footer className="border-t border-[#F5F5F5]/10 bg-[#0D0D0D] text-[#F5F5F5]">
      <div className="mx-auto max-w-[1240px] px-5 py-12 md:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
          <div className="md:col-span-5">
            <p className="font-editorial text-2xl font-medium text-[#F5F5F5]">
              {settings.vendor_name}
            </p>
            <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.2em] text-[#C9A982]">
              storynv · nv.grads
            </p>
          </div>

          <div className="md:col-span-3">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#9A9893]">
              Menu
            </p>
            <ul className="mt-3 space-y-2 text-xs text-[#F5F5F5]/85">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('portfolio')}
                  className="hover:text-[#C9A982] transition-colors cursor-pointer"
                >
                  Portofolio
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('pricelist')}
                  className="hover:text-[#C9A982] transition-colors cursor-pointer"
                >
                  Pricelist Canva
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('booking')}
                  className="hover:text-[#C9A982] transition-colors cursor-pointer"
                >
                  Cek Jadwal &amp; Booking
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('sorting')}
                  className="hover:text-[#C9A982] transition-colors cursor-pointer"
                >
                  Sortir Foto
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#9A9893]">
              Kontak
            </p>
            <ul className="mt-3 space-y-2 text-xs text-[#F5F5F5]/85">
              {waNumber && (
                <li>
                  <a
                    href={`https://wa.me/${waNumber}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#C9A982] transition-colors"
                  >
                    WhatsApp (+{waNumber})
                  </a>
                </li>
              )}
              {settings.admin_email && (
                <li>
                  <a
                    href={`mailto:${settings.admin_email}`}
                    className="hover:text-[#C9A982] transition-colors"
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
                    className="hover:text-[#C9A982] transition-colors"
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
                    className="hover:text-[#C9A982] transition-colors"
                  >
                    TikTok @noetic.visual
                  </a>
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className="mt-10 border-t border-[#F5F5F5]/10 pt-5 text-[11px] text-[#9A9893]">
          © {new Date().getFullYear()} {settings.vendor_name}
        </div>
      </div>
    </footer>
  );
}
