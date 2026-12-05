import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSeparatedStudioLinks,
  isVercelPreviewHostname,
  resolveRouteFromPathname,
  routeToPathname,
} from './appRouting';

test('resolveRouteFromPathname resolves client and admin routes cleanly', () => {
  assert.equal(resolveRouteFromPathname('/'), 'home');
  assert.equal(resolveRouteFromPathname('/client'), 'home');
  assert.equal(resolveRouteFromPathname('/klien/'), 'home');
  assert.equal(resolveRouteFromPathname('/portofolio'), 'portfolio');
  assert.equal(resolveRouteFromPathname('/portfolio'), 'portfolio');
  assert.equal(resolveRouteFromPathname('/pricelist/'), 'pricelist');
  assert.equal(resolveRouteFromPathname('/booking'), 'booking');
  assert.equal(resolveRouteFromPathname('/sortir-foto'), 'sorting');
  assert.equal(resolveRouteFromPathname('/sorting'), 'sorting');
  assert.equal(resolveRouteFromPathname('/admin'), 'admin');
  assert.equal(resolveRouteFromPathname('/admin/login'), 'admin-login');
});

test('routeToPathname outputs canonical client and admin URLs', () => {
  assert.equal(routeToPathname('home'), '/');
  assert.equal(routeToPathname('portfolio'), '/portofolio');
  assert.equal(routeToPathname('pricelist'), '/pricelist');
  assert.equal(routeToPathname('booking'), '/booking');
  assert.equal(routeToPathname('sorting'), '/sortir-foto');
  assert.equal(routeToPathname('admin'), '/admin');
  assert.equal(routeToPathname('admin-login'), '/admin/login');
});

test('isVercelPreviewHostname detects preview deployments vs production domains', () => {
  assert.equal(isVercelPreviewHostname('booking-noeticvisual-oz53.vercel.app'), false);
  assert.equal(isVercelPreviewHostname('noeticvisual.com'), false);
  assert.equal(
    isVercelPreviewHostname('booking-noeticvisual-oz53-git-main-koncoarek.vercel.app'),
    true
  );
  assert.equal(
    isVercelPreviewHostname('booking-noeticvisual-oz53-k9x8m2p1q-koncoareks-projects.vercel.app'),
    true
  );
  assert.equal(
    isVercelPreviewHostname('booking-noeticvisual-oz53-abc123def-team.vercel.app'),
    true
  );
});

test('buildSeparatedStudioLinks produces isolated client and admin URLs', () => {
  assert.deepEqual(buildSeparatedStudioLinks('https://booking-noeticvisual-oz53.vercel.app/'), {
    clientUrl: 'https://booking-noeticvisual-oz53.vercel.app/',
    adminUrl: 'https://booking-noeticvisual-oz53.vercel.app/admin',
  });
});
