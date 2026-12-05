import type { AppRoute } from '../types/studio';

export function resolveRouteFromPathname(pathname: string): AppRoute {
  const clean = pathname.replace(/\/+$/, '').toLowerCase() || '/';
  if (clean === '/admin/login') return 'admin-login';
  if (clean === '/admin') return 'admin';
  if (clean === '/portofolio' || clean === '/portfolio') return 'portfolio';
  if (clean === '/pricelist') return 'pricelist';
  if (clean === '/booking') return 'booking';
  if (clean === '/sortir-foto' || clean === '/sorting') return 'sorting';
  if (clean === '/client' || clean === '/klien') return 'home';
  return 'home';
}

export function routeToPathname(route: AppRoute): string {
  switch (route) {
    case 'portfolio':
      return '/portofolio';
    case 'pricelist':
      return '/pricelist';
    case 'booking':
      return '/booking';
    case 'sorting':
      return '/sortir-foto';
    case 'admin':
      return '/admin';
    case 'admin-login':
      return '/admin/login';
    default:
      return '/';
  }
}

/**
 * Detects Vercel Preview Deployment hostnames (e.g. project-git-branch-user.vercel.app
 * or project-hash123-user.vercel.app) where Vercel Authentication blocks public clients
 * by default, unlike a clean production domain (e.g. booking-noeticvisual-oz53.vercel.app).
 */
export function isVercelPreviewHostname(hostname: string): boolean {
  const host = hostname.trim().toLowerCase();
  if (!host.endsWith('.vercel.app')) return false;
  if (host.includes('-git-') || host.endsWith('-projects.vercel.app')) return true;

  const subdomain = host.slice(0, -'.vercel.app'.length);
  // Vercel preview URLs embed a 9-char mixed alphanumeric deployment hash before the team/user slug
  return /-(?=[a-z0-9]*\d)(?=[a-z0-9]*[a-z])[a-z0-9]{9}-[a-z0-9-]+$/i.test(subdomain);
}

export function buildSeparatedStudioLinks(origin: string): {
  clientUrl: string;
  adminUrl: string;
} {
  const cleanOrigin = origin.replace(/\/+$/, '');
  return {
    clientUrl: `${cleanOrigin}/`,
    adminUrl: `${cleanOrigin}/admin`,
  };
}
