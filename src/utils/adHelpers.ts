import type { AdDeviceTarget, AdsenseFormat, AdUnit, SiteSettings } from '../types';
import { validateSafeUrl } from './fileHelpers';

export interface ParsedMetaTag {
  name: string;
  content: string;
}

const ALLOWED_AD_META_NAMES = new Set([
  'google-adsense-account',
  'monetag',
  'propeller',
  'clckd',
  'adsterra',
  'popads',
  'a.validate.01',
  'a.validate.02',
  'galaksion-domain-verification',
  'hilltopads-site-verification',
  'mgid',
  'verification',
  'partner-boost-verification',
  'yandex-verification',
  'facebook-domain-verification',
]);

export function sanitizeAdsensePublisherId(raw?: string): string {
  const cleaned = (raw || '').trim();
  if (!cleaned) return '';
  const match = cleaned.match(/ca-pub-\d{10,20}/i);
  if (match) return match[0].toLowerCase();
  const pubOnly = cleaned.match(/^pub-(\d{10,20})$/i);
  if (pubOnly) return `ca-pub-${pubOnly[1]}`;
  const digitsOnly = cleaned.match(/^(\d{10,20})$/);
  if (digitsOnly) return `ca-pub-${digitsOnly[1]}`;
  return '';
}

export function isValidAdsensePublisherId(raw?: string): boolean {
  return /^ca-pub-\d{10,20}$/.test((raw || '').trim());
}

export function sanitizeAdsenseSlotId(raw?: string): string {
  const digits = (raw || '').replace(/\D/g, '');
  return digits.length >= 5 && digits.length <= 20 ? digits : '';
}

export function buildAdsenseSnippet(
  publisherId: string,
  slotId: string,
  format: AdsenseFormat = 'auto'
): string {
  const pub = sanitizeAdsensePublisherId(publisherId);
  const slot = sanitizeAdsenseSlotId(slotId);
  if (!pub || !slot) return '';
  return [
    `<ins class="adsbygoogle"`,
    `  style="display:block"`,
    `  data-ad-client="${pub}"`,
    `  data-ad-slot="${slot}"`,
    `  data-ad-format="${format}"`,
    `  data-full-width-responsive="true"></ins>`,
    `<script>(adsbygoogle = window.adsbygoogle || []).push({});</script>`,
  ].join('\n');
}

export function buildAdSandboxSrcDoc(rawCode: string, darkMode = false): string {
  const textColor = darkMode ? '#e2e8f0' : '#0f172a';
  const trimmed = (rawCode || '').trim();
  return [
    '<!doctype html>',
    '<html><head>',
    '<meta charset="utf-8" />',
    '<meta name="viewport" content="width=device-width,initial-scale=1" />',
    '<base target="_blank" />',
    `<style>html,body{margin:0;padding:0;background:transparent;color:${textColor};font-family:system-ui,-apple-system,sans-serif;overflow:hidden;display:flex;align-items:center;justify-content:center;min-height:100%;width:100%;}img,iframe,ins{max-width:100%;}</style>`,
    '</head><body>',
    trimmed,
    '</body></html>',
  ].join('\n');
}

export function buildAdsenseSandboxSrcDoc(
  publisherId: string,
  slotId: string,
  format: AdsenseFormat = 'auto',
  darkMode = false
): string {
  const pub = sanitizeAdsensePublisherId(publisherId);
  const slot = sanitizeAdsenseSlotId(slotId);
  if (!pub || !slot) return '';
  const unit = [
    `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${pub}" crossorigin="anonymous"></script>`,
    `<div style="width:100%;text-align:center;">`,
    buildAdsenseSnippet(pub, slot, format),
    `</div>`,
  ].join('\n');
  return buildAdSandboxSrcDoc(unit, darkMode);
}

export function parseSafeAdMetaTags(raw?: string): ParsedMetaTag[] {
  const text = (raw || '').trim();
  if (!text) return [];
  const results: ParsedMetaTag[] = [];
  const seen = new Set<string>();
  const metaRegex = /<meta\s+[^>]*>/gi;
  const matches = text.match(metaRegex) || [];

  for (const tag of matches) {
    const nameMatch = tag.match(/name\s*=\s*["']([^"']+)["']/i);
    const contentMatch = tag.match(/content\s*=\s*["']([^"']+)["']/i);
    if (!nameMatch || !contentMatch) continue;
    const name = nameMatch[1].trim().toLowerCase();
    const content = contentMatch[1].trim().slice(0, 200);
    if (!name || !content) continue;
    if (ALLOWED_AD_META_NAMES.has(name) || /verify|verification|adsense|monetag|propeller/i.test(name)) {
      if (!seen.has(name)) {
        seen.add(name);
        results.push({ name, content });
      }
    }
  }
  return results.slice(0, 12);
}

export function buildDefaultAdsTxt(publisherId?: string): string {
  const pub = sanitizeAdsensePublisherId(publisherId);
  if (!pub) {
    return '# Paste your ad network ads.txt lines here\n# Example (Google AdSense):\n# google.com, pub-0000000000000000, DIRECT, f08c47fec0942fa0\n';
  }
  const numericPub = pub.replace(/^ca-/, '');
  return `google.com, ${numericPub}, DIRECT, f08c47fec0942fa0\n`;
}

export function buildAdsTxtOutput(settings: SiteSettings): string {
  const custom = (settings.adsTxtContent || '').trim();
  if (custom) {
    return custom.endsWith('\n') ? custom : `${custom}\n`;
  }
  return buildDefaultAdsTxt(settings.adsensePublisherId);
}

export function getDeviceVisibilityClass(deviceTarget: AdDeviceTarget = 'all'): string {
  if (deviceTarget === 'desktop') return 'hidden md:block';
  if (deviceTarget === 'mobile') return 'block md:hidden';
  return 'block';
}

export function clampAdHeight(height?: number, fallback = 110): number {
  const num = Number(height);
  if (!Number.isFinite(num) || num <= 0) return fallback;
  return Math.max(50, Math.min(600, Math.round(num)));
}

export function resolveAdDisplayMode(ad: AdUnit): NonNullable<AdUnit['adType']> {
  if (ad.adType) return ad.adType;
  if (ad.adCode?.trim()) return 'html_code';
  if (ad.embedUrl?.trim() && validateSafeUrl(ad.embedUrl)) return 'iframe_url';
  if (ad.adsenseSlotId?.trim()) return 'adsense';
  return 'sponsored';
}

export function isAdRenderable(ad: AdUnit | undefined, publisherId?: string): boolean {
  if (!ad || !ad.active) return false;
  const mode = resolveAdDisplayMode(ad);
  if (mode === 'html_code') return Boolean(ad.adCode?.trim());
  if (mode === 'iframe_url') return Boolean(ad.embedUrl?.trim() && validateSafeUrl(ad.embedUrl));
  if (mode === 'adsense') {
    return Boolean(sanitizeAdsensePublisherId(publisherId) && sanitizeAdsenseSlotId(ad.adsenseSlotId));
  }
  if (mode === 'image_banner') {
    return Boolean(ad.imageUrl?.trim() && validateSafeUrl(ad.imageUrl, true));
  }
  return Boolean(ad.headline?.trim() || ad.body?.trim() || ad.imageUrl?.trim());
}

export function buildIndexHeadSnippet(settings: SiteSettings): string {
  const lines: string[] = [];
  const pub = sanitizeAdsensePublisherId(settings.adsensePublisherId);
  if (pub) {
    lines.push(`<meta name="google-adsense-account" content="${pub}" />`);
    lines.push(
      `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${pub}" crossorigin="anonymous"></script>`
    );
  }
  if (settings.adHeadMetaTags?.trim()) {
    lines.push(settings.adHeadMetaTags.trim());
  }
  if (settings.adCustomGlobalCode?.trim()) {
    lines.push(settings.adCustomGlobalCode.trim());
  }
  return lines.join('\n');
}
