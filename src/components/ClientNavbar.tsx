import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Menu, X } from 'lucide-react';
import type { AppRoute } from '../types/studio';
import { routeToPathname } from '../utils/appRouting';
import { EDITORIAL_EASE } from './MotionPrimitives';

interface ClientNavbarProps {
  vendorName: string;
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute, hash?: string) => void;
}

const NAV_ITEMS: Array<{ route: AppRoute; label: string }> = [
  { route: 'portfolio', label: 'Portofolio' },
  { route: 'pricelist', label: 'Pricelist Canva' },
  { route: 'booking', label: 'Cek Jadwal & Booking' },
  { route: 'sorting', label: 'Sortir Foto' },
];

export function ClientNavbar({ vendorName, currentRoute, onNavigate }: ClientNavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLinkClick = (route: AppRoute, hash?: string) => {
    setMobileOpen(false);
    onNavigate(route, hash);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#F5F5F5]/10 bg-[#0D0D0D]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1240px] items-center justify-between gap-6 px-5 py-4 md:px-8">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            handleLinkClick('home');
          }}
          className="flex flex-col leading-none whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C9A982]"
        >
          <span className="font-editorial text-2xl font-medium tracking-tight text-[#F5F5F5]">
            {vendorName}
          </span>
        </a>

        <nav
          aria-label="Navigasi utama"
          className="hidden md:flex items-center gap-7 text-xs font-medium tracking-wide text-[#9A9893]"
        >
          {NAV_ITEMS.map((item) => {
            const active = currentRoute === item.route;
            return (
              <a
                key={item.route}
                href={routeToPathname(item.route)}
                onClick={(e) => {
                  e.preventDefault();
                  handleLinkClick(item.route);
                }}
                aria-current={active ? 'page' : undefined}
                className={`relative py-1.5 whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C9A982] ${
                  active ? 'text-[#F5F5F5]' : 'hover:text-[#F5F5F5]'
                }`}
              >
                {item.label}
                {active && (
                  <motion.span
                    layoutId="client-nav-underline"
                    transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
                    className="absolute right-0 bottom-0 left-0 h-[1px] bg-[#C9A982]"
                  />
                )}
              </a>
            );
          })}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={() => handleLinkClick('booking')}
            className="bg-[#F5F5F5] px-4 py-2 text-xs font-medium tracking-wide text-[#0D0D0D] rounded-[2px] whitespace-nowrap shrink-0 transition-colors duration-150 hover:bg-[#C9A982] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9A982] cursor-pointer"
          >
            Booking
          </motion.button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
            className="flex h-10 w-10 items-center justify-center border border-[#F5F5F5]/16 text-[#F5F5F5] rounded-[2px] md:hidden cursor-pointer"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {mobileOpen && (
          <motion.nav
            key="mobile-drawer"
            aria-label="Navigasi seluler"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.24, ease: EDITORIAL_EASE }}
            className="overflow-hidden border-t border-[#F5F5F5]/10 bg-[#141414] md:hidden"
          >
            <div className="flex flex-col px-5 py-3">
              <button
                type="button"
                onClick={() => handleLinkClick('home')}
                className={`flex min-h-[44px] items-center justify-between px-1 text-left text-sm border-b border-[#F5F5F5]/8 cursor-pointer ${
                  currentRoute === 'home' ? 'text-[#C9A982]' : 'text-[#F5F5F5]'
                }`}
              >
                <span>Beranda</span>
                {currentRoute === 'home' && (
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#C9A982]">
                    Aktif
                  </span>
                )}
              </button>
              {NAV_ITEMS.map((item) => {
                const active = currentRoute === item.route;
                return (
                  <button
                    key={item.route}
                    type="button"
                    onClick={() => handleLinkClick(item.route)}
                    className={`flex min-h-[44px] items-center justify-between px-1 text-left text-sm border-b border-[#F5F5F5]/8 last:border-b-0 cursor-pointer ${
                      active ? 'text-[#C9A982]' : 'text-[#F5F5F5]'
                    }`}
                  >
                    <span>{item.label}</span>
                    {active && (
                      <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#C9A982]">
                        Aktif
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
