import { useCallback, useEffect, useState } from 'react';
import { AdminDashboardView } from './components/AdminDashboardView';
import { AdminLoginView } from './components/AdminLoginView';
import { BookingSection } from './components/BookingSection';
import { ClientFooter } from './components/ClientFooter';
import { ClientNavbar } from './components/ClientNavbar';
import { EditorialHero } from './components/EditorialHero';
import { PortalView } from './components/PortalView';
import { PricelistHighlights } from './components/PricelistHighlights';
import { StudioQuickHub } from './components/StudioQuickHub';
import { DEFAULT_PACKAGES, DEFAULT_SITE_SETTINGS, PORTFOLIO_SHOWCASE } from './data/defaultSeed';
import {
  getActivePackages,
  getActivePortfolioPhotos,
  getAdminSession,
  getPublicCalendar,
  getSiteSettings,
  subscribeToStudioChanges,
} from './services/studioRepository';
import {
  SERVICE_CATEGORIES,
  type AppRoute,
  type PhotographyPackage,
  type PortfolioShowcaseItem,
  type PublicCalendarEntry,
  type SiteSettings,
} from './types/studio';
import { getMonthRange, getTodayWibDateString, parseIsoDateParts } from './utils/dates';
import { resolveRouteFromPathname, routeToPathname } from './utils/appRouting';
import { normalizePortalUrl } from './utils/urlNormalizer';
import { ExternalLink } from 'lucide-react';

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() =>
    resolveRouteFromPathname(window.location.pathname)
  );
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [packages, setPackages] = useState<PhotographyPackage[]>(DEFAULT_PACKAGES);
  const [portfolioPhotos, setPortfolioPhotos] = useState<PortfolioShowcaseItem[]>(
    PORTFOLIO_SHOWCASE
  );
  const [selectedServiceCategory, setSelectedServiceCategory] = useState<string>(
    SERVICE_CATEGORIES[0]
  );
  const [selectedPackageId, setSelectedPackageId] = useState<string>(DEFAULT_PACKAGES[0]?.id ?? '');

  const todayWib = getTodayWibDateString();
  const todayParts = parseIsoDateParts(todayWib) ?? { year: 2026, month: 12, day: 1 };
  const [calendarYear, setCalendarYear] = useState(todayParts.year);
  const [calendarMonth0, setCalendarMonth0] = useState(todayParts.month - 1);
  const [selectedDate, setSelectedDate] = useState('');
  const [calendarEntries, setCalendarEntries] = useState<PublicCalendarEntry[]>([]);
  const [calendarLoading, setCalendarLoading] = useState(false);

  const [adminSession, setAdminSession] = useState<{
    checked: boolean;
    authenticated: boolean;
    email: string;
  }>({ checked: false, authenticated: false, email: '' });

  const navigate = useCallback((nextRoute: AppRoute, scrollTargetId?: string) => {
    const nextPath = routeToPathname(nextRoute);
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setRoute(nextRoute);

    if (scrollTargetId) {
      setTimeout(() => {
        document.getElementById(scrollTargetId)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setRoute(resolveRouteFromPathname(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const loadCorePublicData = useCallback(async () => {
    try {
      const [loadedSettings, loadedPackages, loadedPhotos] = await Promise.all([
        getSiteSettings(),
        getActivePackages(),
        getActivePortfolioPhotos(),
      ]);
      setSettings(loadedSettings);
      setPackages(loadedPackages);
      setPortfolioPhotos(loadedPhotos);
      setSelectedPackageId((prev) =>
        loadedPackages.some((p) => p.id === prev) ? prev : loadedPackages[0]?.id ?? 'custom'
      );
    } catch {
      // Keep deterministic default seed if network fails
    }
  }, []);

  const loadCalendarMonth = useCallback(async () => {
    setCalendarLoading(true);
    try {
      const { start, end } = getMonthRange(calendarYear, calendarMonth0);
      const entries = await getPublicCalendar(start, end);
      setCalendarEntries(entries);
    } catch {
      setCalendarEntries([]);
    } finally {
      setCalendarLoading(false);
    }
  }, [calendarYear, calendarMonth0]);

  useEffect(() => {
    void loadCorePublicData();
  }, [loadCorePublicData]);

  useEffect(() => {
    void loadCalendarMonth();
  }, [loadCalendarMonth]);

  useEffect(() => {
    const unsubscribe = subscribeToStudioChanges({
      includeAdminBookings: false,
      onSync: (scope) => {
        if (scope === 'bookings' || scope === 'all') {
          void loadCalendarMonth();
        }
        if (scope === 'settings' || scope === 'packages' || scope === 'portfolio' || scope === 'all') {
          void loadCorePublicData();
        }
      },
    });

    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        void loadCorePublicData();
        void loadCalendarMonth();
      }
    };
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);

    return () => {
      unsubscribe();
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
  }, [loadCorePublicData, loadCalendarMonth]);

  useEffect(() => {
    if (route === 'admin' || route === 'admin-login') {
      void getAdminSession().then((res) => {
        setAdminSession({
          checked: true,
          authenticated: res.authenticated,
          email: res.email ?? '',
        });
      });
    }
  }, [route]);

  const handlePrevMonth = () => {
    if (calendarMonth0 === 0) {
      setCalendarYear((y) => y - 1);
      setCalendarMonth0(11);
    } else {
      setCalendarMonth0((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (calendarMonth0 === 11) {
      setCalendarYear((y) => y + 1);
      setCalendarMonth0(0);
    } else {
      setCalendarMonth0((m) => m + 1);
    }
  };

  const handleSelectPackageAndBook = (pkgId?: string, serviceCategory?: string) => {
    if (serviceCategory) {
      setSelectedServiceCategory(serviceCategory);
      if (!pkgId) {
        const firstMatching = packages.find((p) => p.category === serviceCategory);
        if (firstMatching) {
          setSelectedPackageId(firstMatching.id);
        }
      }
    }
    if (pkgId) {
      setSelectedPackageId(pkgId);
      const found = packages.find((p) => p.id === pkgId);
      if (found) {
        setSelectedServiceCategory(found.category);
      }
    }
    if (route === 'home' && settings.show_calendar_section) {
      document.getElementById('booking-section')?.scrollIntoView({ behavior: 'smooth' });
    } else {
      navigate('booking');
    }
  };

  // Mode Admin Isolation: strictly rendered only on /admin and /admin/login, completely separated from Client routes
  if (route === 'admin' || route === 'admin-login') {
    if (!adminSession.checked) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F7F5F0] text-xs text-[#5C5A55]">
          Memverifikasi akses studio...
        </div>
      );
    }

    if (!adminSession.authenticated || route === 'admin-login') {
      return (
        <AdminLoginView
          vendorName={settings.vendor_name}
          onSuccess={() => {
            void getAdminSession().then((res) => {
              setAdminSession({
                checked: true,
                authenticated: res.authenticated,
                email: res.email ?? '',
              });
              navigate('admin');
            });
          }}
        />
      );
    }

    return (
      <AdminDashboardView
        adminEmail={adminSession.email}
        settings={settings}
        onSettingsUpdated={(next) => setSettings(next)}
        onPackagesUpdated={async () => {
          const active = await getActivePackages();
          setPackages(active);
        }}
        onPortfolioUpdated={async () => {
          const activePhotos = await getActivePortfolioPhotos();
          setPortfolioPhotos(activePhotos);
        }}
        onCalendarUpdated={loadCalendarMonth}
        onSignedOut={() => {
          setAdminSession({ checked: true, authenticated: false, email: '' });
          navigate('admin-login');
        }}
      />
    );
  }

  // Optional external booking mode override when configured in Admin
  const renderBookingPage = () => {
    const extNorm = normalizePortalUrl(settings.external_booking_url);
    if (settings.external_booking_mode !== 'native' && extNorm.valid) {
      const canFrame = settings.external_booking_mode === 'embed' && extNorm.canEmbed;
      return (
        <main className="min-h-[75vh] bg-[#F7F5F0]">
          <div className="mx-auto max-w-[1200px] px-5 py-12 md:px-8">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#141413]/12 pb-6">
              <div>
                <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#8C5E3C]">
                  Portal Reservasi
                </p>
                <h1 className="mt-2 font-editorial text-4xl text-[#141413]">
                  Ajukan Jadwal Pemotretan
                </h1>
              </div>
              <a
                href={extNorm.originalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-[#141413] px-5 py-2.5 text-xs font-medium text-[#F7F5F0] rounded-[2px] hover:bg-[#8C5E3C]"
              >
                <span>Buka Formulir di Tab Baru</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
            {canFrame ? (
              <iframe
                src={extNorm.embedUrl}
                title="Formulir Booking Eksternal"
                className="mt-8 h-[75vh] min-h-[560px] w-full border border-[#141413]/15 bg-white"
              />
            ) : (
              <div className="mt-8 border border-[#141413]/15 bg-[#FAF9F6] p-8">
                <p className="text-sm text-[#5C5A55]">
                  Lanjutkan pengajuan reservasi jadwal Anda melalui portal booking resmi{' '}
                  {settings.vendor_name}.
                </p>
                <a
                  href={extNorm.originalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-5 inline-flex items-center gap-2 bg-[#141413] px-5 py-3 text-sm font-medium text-[#F7F5F0] rounded-[2px] hover:bg-[#8C5E3C]"
                >
                  <span>Lanjut ke Portal Booking</span>
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>
              </div>
            )}
          </div>
        </main>
      );
    }

    return (
      <main>
        <BookingSection
          settings={settings}
          packages={packages}
          selectedServiceCategory={selectedServiceCategory}
          onChangeSelectedServiceCategory={setSelectedServiceCategory}
          selectedPackageId={selectedPackageId}
          onChangeSelectedPackageId={setSelectedPackageId}
          selectedDate={selectedDate}
          onSelectDate={setSelectedDate}
          calendarYear={calendarYear}
          calendarMonth0={calendarMonth0}
          todayWib={todayWib}
          calendarEntries={calendarEntries}
          calendarLoading={calendarLoading}
          onPrevMonth={handlePrevMonth}
          onNextMonth={handleNextMonth}
          onBookingCreated={loadCalendarMonth}
        />
      </main>
    );
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F5F0] text-[#141413]">
      <ClientNavbar
        vendorName={settings.vendor_name}
        currentRoute={route}
        onNavigate={(nextRoute, hash) => navigate(nextRoute, hash)}
      />

      {route === 'home' && (
        <main className="flex-1">
          <EditorialHero
            settings={settings}
            onPrimaryAction={() => handleSelectPackageAndBook()}
            onSecondaryAction={() => navigate('pricelist')}
          />

          {settings.show_quick_hub && (
            <StudioQuickHub
              onNavigate={(next) => navigate(next)}
              onJumpToCalendar={() => {
                if (settings.show_calendar_section) {
                  document.getElementById('booking-section')?.scrollIntoView({ behavior: 'smooth' });
                } else {
                  navigate('booking');
                }
              }}
            />
          )}

          {settings.show_pricelist_highlights && (
            <PricelistHighlights
              packages={packages}
              onSelectPackage={(pkgId, category) => handleSelectPackageAndBook(pkgId, category)}
              onOpenFullPricelist={() => navigate('pricelist')}
            />
          )}

          {settings.show_calendar_section && (
            <BookingSection
              settings={settings}
              packages={packages}
              selectedServiceCategory={selectedServiceCategory}
              onChangeSelectedServiceCategory={setSelectedServiceCategory}
              selectedPackageId={selectedPackageId}
              onChangeSelectedPackageId={setSelectedPackageId}
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
              calendarYear={calendarYear}
              calendarMonth0={calendarMonth0}
              todayWib={todayWib}
              calendarEntries={calendarEntries}
              calendarLoading={calendarLoading}
              onPrevMonth={handlePrevMonth}
              onNextMonth={handleNextMonth}
              onBookingCreated={loadCalendarMonth}
            />
          )}
        </main>
      )}

      {route === 'portfolio' && (
        <PortalView
          kind="portfolio"
          settings={settings}
          packages={packages}
          portfolioPhotos={portfolioPhotos}
          onBookPackage={handleSelectPackageAndBook}
        />
      )}

      {route === 'pricelist' && (
        <PortalView
          kind="pricelist"
          settings={settings}
          packages={packages}
          onBookPackage={handleSelectPackageAndBook}
        />
      )}

      {route === 'sorting' && (
        <PortalView
          kind="sorting"
          settings={settings}
          packages={packages}
          onBookPackage={handleSelectPackageAndBook}
        />
      )}

      {route === 'booking' && renderBookingPage()}

      <ClientFooter settings={settings} onNavigate={(next) => navigate(next)} />
    </div>
  );
}
