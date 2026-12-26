import type { Category, DownloadFile, SiteSettings } from '../types';
import { validateSafeUrl } from './fileHelpers';

export interface SeoCheckItem {
  id: string;
  label: string;
  passed: boolean;
  tip: string;
}

export function extractVerificationToken(raw?: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  const metaMatch = trimmed.match(/content\s*=\s*["']([^"']+)["']/i);
  if (metaMatch && metaMatch[1]) {
    return metaMatch[1].trim().slice(0, 160);
  }
  return trimmed.replace(/[^a-zA-Z0-9_\-.=]/g, '').slice(0, 160);
}

export function buildRobotsDirective(allowIndex = true, allowFollow = true): string {
  return `${allowIndex ? 'index' : 'noindex'}, ${allowFollow ? 'follow' : 'nofollow'}`;
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function normalizeBaseUrl(canonicalUrl?: string, fallbackOrigin = 'https://example.com'): string {
  const raw = (canonicalUrl || '').trim();
  if (raw && validateSafeUrl(raw)) {
    return raw.replace(/\/+$/, '');
  }
  return fallbackOrigin.replace(/\/+$/, '');
}

export function buildRobotsTxt(settings: SiteSettings, fallbackOrigin = 'https://example.com'): string {
  const base = normalizeBaseUrl(settings.seoCanonicalUrl, fallbackOrigin);
  const allowIndex = settings.seoAllowIndex !== false;
  return [
    'User-agent: *',
    allowIndex ? 'Allow: /' : 'Disallow: /',
    '',
    `Sitemap: ${base}/sitemap.xml`,
    '',
  ].join('\n');
}

export function buildSitemapXml(
  settings: SiteSettings,
  categories: Category[],
  files: DownloadFile[],
  fallbackOrigin = 'https://example.com',
  nowIsoDate?: string
): string {
  const base = normalizeBaseUrl(settings.seoCanonicalUrl, fallbackOrigin);
  const lastmod = nowIsoDate || new Date().toISOString().slice(0, 10);

  const entries: { loc: string; changefreq: string; priority: string }[] = [
    { loc: `${base}/`, changefreq: 'daily', priority: '1.0' },
  ];

  for (const cat of categories) {
    entries.push({
      loc: `${base}/#category-${encodeURIComponent(cat.slug || cat.id)}`,
      changefreq: 'weekly',
      priority: '0.8',
    });
  }

  for (const file of files) {
    entries.push({
      loc: `${base}/#file-${encodeURIComponent(file.slug || file.id)}`,
      changefreq: 'weekly',
      priority: '0.7',
    });
  }

  const urlsXml = entries
    .map(
      (entry) =>
        `  <url>\n    <loc>${escapeXml(entry.loc)}</loc>\n    <lastmod>${escapeXml(lastmod)}</lastmod>\n    <changefreq>${entry.changefreq}</changefreq>\n    <priority>${entry.priority}</priority>\n  </url>`
    )
    .join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    urlsXml,
    '</urlset>',
    '',
  ].join('\n');
}

export function computeSeoChecklist(
  settings: SiteSettings,
  files: DownloadFile[]
): { score: number; items: SeoCheckItem[] } {
  const titleLen = (settings.seoTitle || '').trim().length;
  const descLen = (settings.seoDescription || '').trim().length;
  const keywords = (settings.seoKeywords || '')
    .split(',')
    .map((k) => k.trim())
    .filter(Boolean);
  const hasCanonical = Boolean(settings.seoCanonicalUrl?.trim() && validateSafeUrl(settings.seoCanonicalUrl));
  const hasOg = Boolean(settings.seoOgImage?.trim() && validateSafeUrl(settings.seoOgImage, true));
  const hasLogo = Boolean(
    (settings.mainLogoUrl?.trim() && validateSafeUrl(settings.mainLogoUrl, true)) ||
      (settings.subLogoUrl?.trim() && validateSafeUrl(settings.subLogoUrl, true))
  );
  const hasGoogleCode = Boolean(extractVerificationToken(settings.seoGoogleVerification));
  const indexingOn = settings.seoAllowIndex !== false && settings.seoAllowFollow !== false;
  const richFilesCount = files.filter(
    (f) => f.description.trim().length >= 40 && (f.tags || []).length >= 2
  ).length;
  const filesReady = files.length > 0 && richFilesCount / files.length >= 0.7;

  const items: SeoCheckItem[] = [
    {
      id: 'title',
      label: 'SEO title length (30–60 characters)',
      passed: titleLen >= 30 && titleLen <= 60,
      tip: `Current length: ${titleLen} chars. Aim for 30–60 chars with main keywords.`,
    },
    {
      id: 'description',
      label: 'Meta description length (120–160 characters)',
      passed: descLen >= 120 && descLen <= 160,
      tip: `Current length: ${descLen} chars. Summarize value clearly for higher click-through rate.`,
    },
    {
      id: 'keywords',
      label: 'Target keywords defined (3+)',
      passed: keywords.length >= 3,
      tip: 'Add comma-separated search keywords users look for.',
    },
    {
      id: 'canonical',
      label: 'Canonical domain URL configured',
      passed: hasCanonical,
      tip: 'Set your live https:// domain so Google indexes one primary URL.',
    },
    {
      id: 'indexing',
      label: 'Search engine indexing & link following enabled',
      passed: indexingOn,
      tip: 'Keep both Index and Follow enabled so Google crawls every page.',
    },
    {
      id: 'logo',
      label: 'Main logo or Sub logo (favicon) uploaded',
      passed: hasLogo,
      tip: 'Custom icons improve brand recognition in Google search snippets and browser tabs.',
    },
    {
      id: 'og',
      label: 'Social share / OG image set',
      passed: hasOg,
      tip: 'Add a 1200×630 banner image for rich previews on Facebook, WhatsApp, Telegram & X.',
    },
    {
      id: 'google-verify',
      label: 'Google Search Console verification code added',
      passed: hasGoogleCode,
      tip: 'Paste your verification meta code from Google Search Console to verify ownership.',
    },
    {
      id: 'content-quality',
      label: 'File descriptions & tags ready (70%+ catalog)',
      passed: filesReady,
      tip: `${richFilesCount}/${files.length} files have detailed descriptions and 2+ tags.`,
    },
  ];

  const passedCount = items.filter((item) => item.passed).length;
  const score = Math.round((passedCount / items.length) * 100);
  return { score, items };
}
