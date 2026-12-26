import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRobotsDirective,
  buildRobotsTxt,
  buildSitemapXml,
  computeSeoChecklist,
  escapeXml,
  extractVerificationToken,
} from './seoHelpers';
import { DEFAULT_SETTINGS, SEED_CATEGORIES, SEED_FILES } from '../data/seedData';

test('extractVerificationToken extracts raw token or full meta tag', () => {
  assert.equal(extractVerificationToken('abc123_XYZ-9'), 'abc123_XYZ-9');
  assert.equal(
    extractVerificationToken('<meta name="google-site-verification" content="gsc_token_42" />'),
    'gsc_token_42'
  );
  assert.equal(extractVerificationToken('   '), '');
});

test('buildRobotsDirective handles index/noindex and follow/nofollow', () => {
  assert.equal(buildRobotsDirective(true, true), 'index, follow');
  assert.equal(buildRobotsDirective(false, true), 'noindex, follow');
  assert.equal(buildRobotsDirective(true, false), 'index, nofollow');
  assert.equal(buildRobotsDirective(false, false), 'noindex, nofollow');
});

test('escapeXml escapes special XML characters', () => {
  assert.equal(escapeXml('a&b<c>"d"\'e'), 'a&amp;b&lt;c&gt;&quot;d&quot;&apos;e');
});

test('buildRobotsTxt respects indexing toggle and includes sitemap URL', () => {
  const allowTxt = buildRobotsTxt({
    ...DEFAULT_SETTINGS,
    seoCanonicalUrl: 'https://potobox.app/',
    seoAllowIndex: true,
  });
  assert.match(allowTxt, /Allow: \//);
  assert.match(allowTxt, /Sitemap: https:\/\/potobox\.app\/sitemap\.xml/);

  const disallowTxt = buildRobotsTxt({
    ...DEFAULT_SETTINGS,
    seoCanonicalUrl: 'https://potobox.app',
    seoAllowIndex: false,
  });
  assert.match(disallowTxt, /Disallow: \//);
});

test('buildSitemapXml generates valid XML with home, categories, and files', () => {
  const xml = buildSitemapXml(
    { ...DEFAULT_SETTINGS, seoCanonicalUrl: 'https://potobox.app' },
    SEED_CATEGORIES.slice(0, 1),
    SEED_FILES.slice(0, 2),
    'https://fallback.example',
    '2026-12-25'
  );
  assert.match(xml, /<\?xml version="1\.0" encoding="UTF-8"\?>/);
  assert.match(xml, /<loc>https:\/\/potobox\.app\/<\/loc>/);
  assert.match(xml, /<lastmod>2026-12-25<\/lastmod>/);
  assert.match(xml, /#category-video-editor/);
  assert.match(xml, /#file-clipcraft-video-editor/);
});

test('computeSeoChecklist scores complete SEO setup higher than incomplete setup', () => {
  const basic = computeSeoChecklist(
    {
      ...DEFAULT_SETTINGS,
      seoTitle: 'Short',
      seoDescription: 'Too short',
      seoKeywords: '',
      seoCanonicalUrl: '',
      seoOgImage: '',
      seoGoogleVerification: '',
    },
    SEED_FILES
  );
  const full = computeSeoChecklist(
    {
      ...DEFAULT_SETTINGS,
      seoTitle: 'PotoBox – Fast Free File & App Download Portal Online',
      seoDescription:
        'Download verified apps, video editors, photo tools, and utility files directly without signing in. Browse ratings, reviews, and instant updates on PotoBox.',
      seoKeywords: 'file download, free apps, video editor, photo editor',
      seoCanonicalUrl: 'https://potobox.app',
      seoOgImage: 'https://potobox.app/og-cover.jpg',
      mainLogoUrl: 'https://potobox.app/logo.png',
      seoGoogleVerification: 'verified-code-123',
      seoAllowIndex: true,
      seoAllowFollow: true,
    },
    SEED_FILES
  );
  assert.ok(full.score > basic.score);
  assert.equal(full.score, 100);
});
