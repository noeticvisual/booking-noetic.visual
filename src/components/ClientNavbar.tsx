import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { AppRoute } from '../types/studio';
import { routeToPathname } from '../utils/appRouting';

interface ClientNavbarProps {
  vendorName: string;
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute, hash?: string) => void;
}

const NAV_ITEMS: Array<{ route: AppRoute; label: string }> = [
  { route: 'home', label: 'Beranda' },
  { route: 'portfolio', label: 'Portofolio' },
  { route: 'pricelist', label: 'Pricelist' },
  { route: 'sorting', label: 'Sortir Foto' },
];

export function ClientNavbar({ vendorName, currentRoute, onNavigate }: ClientNavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLinkClick = (route: AppRoute, hash?: string) => {
    setMobileOpen(false);
    onNavigate(route, hash);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#141413]/12 bg-[#F7F5F0]/95 backdrop-blur-xs">
      <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-8 px-5 py-4 md:px-8">
        {/* Zone 1: Single text element wordmark */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            handleLinkClick('home');
          }}
          className="font-editorial text-2xl font-medium tracking-tight text-[#141413] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#8C5E3C]"
        >
          {vendorName}
        </a>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Navigasi utama"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#5C5A55]"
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
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#8C5E3C] ${
                  active
                    ? 'text-[#141413] after:absolute after:right-0 after:bottom-0 after:left-0 after:h-[1px] after:bg-[#8C5E3C]'
                    : 'hover:text-[#141413]'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action + Mobile drawer toggle */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleLinkClick('booking')}
            className="bg-[#141413] px-5 py-2.5 text-xs font-medium tracking-wide text-[#F7F5F0] rounded-[2px] whitespace-nowrap shrink-0 transition-colors duration-150 hover:bg-[#8C5E3C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C5E3C] cursor-pointer"
          >
            Booking
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
            className="flex h-11 w-11 items-center justify-center border border-[#141413]/15 text-[#141413] rounded-[2px] md:hidden cursor-pointer"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          aria-label="Navigasi seluler"
          className="border-t border-[#141413]/12 bg-[#F7F5F0] px-5 py-4 md:hidden"
        >
          <div className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const active = currentRoute === item.route;
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => handleLinkClick(item.route)}
                  className={`flex min-h-[44px] items-center justify-between px-2 text-left text-sm font-medium border-b border-[#141413]/8 cursor-pointer ${
                    active ? 'text-[#8C5E3C]' : 'text-[#141413]'
                  }`}
                >
                  <span>{item.label}</span>
                  {active && <span className="text-xs text-[#8C5E3C]">Aktif</span>}
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </header>
  );
}
