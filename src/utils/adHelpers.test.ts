import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildAdSandboxSrcDoc,
  buildAdsTxtOutput,
  buildAdsenseSnippet,
  buildIndexHeadSnippet,
  clampAdHeight,
  getDeviceVisibilityClass,
  isAdRenderable,
  isValidAdsensePublisherId,
  parseSafeAdMetaTags,
  resolveAdDisplayMode,
  sanitizeAdsensePublisherId,
  sanitizeAdsenseSlotId,
} from './adHelpers.ts';
import type { AdUnit, SiteSettings } from '../types.ts';

const baseSettings: SiteSettings = {
  siteName: 'PotoBox',
  seoTitle: 'PotoBox Downloads',
  seoDescription: 'Fast direct downloads',
  adCountdownSeconds: 5,
  enableAds: true,
  enableVisitPopup: true,
};

test('sanitizeAdsensePublisherId normalizes valid publisher IDs and rejects invalid values', () => {
  assert.equal(sanitizeAdsensePublisherId('ca-pub-1234567890123456'), 'ca-pub-1234567890123456');
  assert.equal(sanitizeAdsensePublisherId('pub-1234567890123456'), 'ca-pub-1234567890123456');
  assert.equal(sanitizeAdsensePublisherId('1234567890123456'), 'ca-pub-1234567890123456');
  assert.equal(sanitizeAdsensePublisherId('not-a-pub-id'), '');
  assert.equal(isValidAdsensePublisherId('ca-pub-1234567890123456'), true);
  assert.equal(isValidAdsensePublisherId('pub-12345'), false);
});

test('sanitizeAdsenseSlotId extracts numeric slot IDs only', () => {
  assert.equal(sanitizeAdsenseSlotId(' 9876543210 '), '9876543210');
  assert.equal(sanitizeAdsenseSlotId('12'), '');
  assert.equal(buildAdsenseSnippet('ca-pub-1234567890123456', '9876543210', 'horizontal').includes('data-ad-slot="9876543210"'), true);
});

test('parseSafeAdMetaTags extracts allowed verification meta tags only', () => {
  const input = [
    '<meta name="google-adsense-account" content="ca-pub-1234567890123456">',
    '<meta name="monetag" content="abcdef123456">',
    '<script>alert(1)</script>',
    '<meta name="refresh" content="0;url=https://evil.test">',
  ].join('\n');
  const parsed = parseSafeAdMetaTags(input);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].name, 'google-adsense-account');
  assert.equal(parsed[1].name, 'monetag');
});

test('buildAdsTxtOutput generates valid ads.txt line from Publisher ID or custom content', () => {
  assert.equal(
    buildAdsTxtOutput({ ...baseSettings, adsensePublisherId: 'ca-pub-1234567890123456' }),
    'google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0\n'
  );
  assert.equal(
    buildAdsTxtOutput({ ...baseSettings, adsTxtContent: 'adsterra.com, 123, DIRECT' }),
    'adsterra.com, 123, DIRECT\n'
  );
});

test('buildAdSandboxSrcDoc wraps custom ad HTML cleanly with target blank base', () => {
  const html = buildAdSandboxSrcDoc('<div id="ad">Hello</div>', true);
  assert.equal(html.includes('<base target="_blank" />'), true);
  assert.equal(html.includes('<div id="ad">Hello</div>'), true);
});

test('device visibility, height clamping, and renderability checks work accurately', () => {
  assert.equal(getDeviceVisibilityClass('desktop'), 'hidden md:block');
  assert.equal(getDeviceVisibilityClass('mobile'), 'block md:hidden');
  assert.equal(getDeviceVisibilityClass('all'), 'block');
  assert.equal(clampAdHeight(0, 120), 120);
  assert.equal(clampAdHeight(999, 120), 600);
  assert.equal(clampAdHeight(20, 120), 50);

  const codeAd: AdUnit = {
    id: 'a1',
    name: 'Adsterra Banner',
    placement: 'top_banner',
    adType: 'html_code',
    headline: '',
    body: '',
    ctaText: '',
    targetUrl: '',
    adCode: '<script src="https://example.net/banner.js"></script>',
    active: true,
  };
  assert.equal(resolveAdDisplayMode(codeAd), 'html_code');
  assert.equal(isAdRenderable(codeAd), true);
  assert.equal(isAdRenderable({ ...codeAd, adCode: '' }), false);

  const head = buildIndexHeadSnippet({ ...baseSettings, adsensePublisherId: 'ca-pub-1234567890123456' });
  assert.equal(head.includes('pagead2.googlesyndication.com'), true);
});
