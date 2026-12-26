import type {
  BackupPayload,
  CatalogSortKey,
  Category,
  DownloadFile,
  MirrorLink,
  VersionEntry,
} from '../types';
import { validateSafeUrl } from './fileHelpers';

const BOOKMARKS_KEY = 'potobox_bookmarks_v1';
const RECENT_KEY = 'potobox_recent_downloads_v1';
const COOLDOWN_PREFIX = 'potobox_cd_';

export function sanitizeSha256(raw?: string): string {
  const cleaned = (raw || '').trim().toLowerCase().replace(/[^a-f0-9]/g, '');
  return cleaned.slice(0, 64);
}

export function sanitizeMirrorLinks(links?: MirrorLink[]): MirrorLink[] {
  if (!Array.isArray(links)) return [];
  return links
    .map((m) => ({
      label: (m?.label || '').trim().slice(0, 48),
      url: (m?.url || '').trim().slice(0, 1000),
    }))
    .filter((m) => m.label.length > 0 && validateSafeUrl(m.url))
    .slice(0, 5);
}

export function sanitizeVersionHistory(entries?: VersionEntry[]): VersionEntry[] {
  if (!Array.isArray(entries)) return [];
  return entries
    .map((v) => {
      const cleanUrl = (v?.url || '').trim().slice(0, 1000);
      return {
        version: (v?.version || '').trim().slice(0, 32),
        date: (v?.date || '').trim().slice(0, 24),
        notes: (v?.notes || '').trim().slice(0, 300),
        ...(cleanUrl && validateSafeUrl(cleanUrl) ? { url: cleanUrl } : {}),
      };
    })
    .filter((v) => v.version.length > 0)
    .slice(0, 10);
}

export function extractAvailableFormats(files: DownloadFile[]): string[] {
  const set = new Set<string>();
  for (const f of files) {
    const fmt = (f.format || '').trim().toUpperCase();
    if (fmt) set.add(fmt);
  }
  return Array.from(set).sort();
}

export function getAverageRating(file: DownloadFile): number {
  if (!file.ratingCount || file.ratingCount <= 0) return 0;
  return file.ratingSum / file.ratingCount;
}

export function filterAndSortFiles(
  files: DownloadFile[],
  options: {
    search?: string;
    categoryId?: string | null;
    format?: string | null;
    sort?: CatalogSortKey;
  }
): DownloadFile[] {
  const q = (options.search || '').trim().toLowerCase();
  const cat = options.categoryId || null;
  const fmt = options.format ? options.format.trim().toUpperCase() : null;
  const sort = options.sort || 'latest';

  const filtered = files.filter((f) => {
    if (cat && f.categoryId !== cat) return false;
    if (fmt && fmt !== 'ALL' && (f.format || '').trim().toUpperCase() !== fmt) return false;
    if (!q) return true;
    return (
      f.title.toLowerCase().includes(q) ||
      f.categoryName.toLowerCase().includes(q) ||
      f.format.toLowerCase().includes(q) ||
      f.description.toLowerCase().includes(q) ||
      (f.tags || []).some((tag) => tag.toLowerCase().includes(q))
    );
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    if (sort === 'popular') return (b.downloads || 0) - (a.downloads || 0);
    if (sort === 'rating') {
      const diff = getAverageRating(b) - getAverageRating(a);
      if (Math.abs(diff) > 0.01) return diff;
      return (b.ratingCount || 0) - (a.ratingCount || 0);
    }
    if (sort === 'size') return (a.sizeBytes || 0) - (b.sizeBytes || 0);
    // 'latest': prioritize isNew, then higher downloads as tie-breaker
    if (Boolean(b.isNew) !== Boolean(a.isNew)) return b.isNew ? 1 : -1;
    return (b.views || 0) - (a.views || 0);
  });
  return sorted;
}

// Clean shareable hash deep-link helpers
export function buildShareHash(kind: 'home' | 'file' | 'category', slug?: string): string {
  if (kind === 'file' && slug) {
    return `#file-${encodeURIComponent(slug.toLowerCase().replace(/[^a-z0-9\-]/g, ''))}`;
  }
  if (kind === 'category' && slug) {
    return `#category-${encodeURIComponent(slug.toLowerCase().replace(/[^a-z0-9\-]/g, ''))}`;
  }
  return '#';
}

export function parseShareHash(
  hash: string,
  files: DownloadFile[],
  categories: Category[]
): { kind: 'home' | 'file' | 'category'; id?: string } {
  const clean = (hash || '').replace(/^#\/?/, '').trim();
  if (!clean) return { kind: 'home' };

  if (clean.startsWith('file-')) {
    const slug = decodeURIComponent(clean.slice(5));
    const found = files.find((f) => f.slug === slug || f.id === slug);
    if (found) return { kind: 'file', id: found.id };
  }

  if (clean.startsWith('category-')) {
    const slug = decodeURIComponent(clean.slice(9));
    const found = categories.find((c) => c.slug === slug || c.id === slug);
    if (found) return { kind: 'category', id: found.id };
  }

  return { kind: 'home' };
}

// Client-side anti-spam submission cooldown
export function checkSubmissionCooldown(actionKey: string, cooldownSeconds = 20): {
  allowed: boolean;
  waitSeconds: number;
} {
  if (typeof window === 'undefined') return { allowed: true, waitSeconds: 0 };
  try {
    const raw = window.localStorage.getItem(`${COOLDOWN_PREFIX}${actionKey}`);
    if (!raw) return { allowed: true, waitSeconds: 0 };
    const lastMs = Number(raw);
    if (!Number.isFinite(lastMs)) return { allowed: true, waitSeconds: 0 };
    const elapsedSec = (Date.now() - lastMs) / 1000;
    if (elapsedSec >= cooldownSeconds) return { allowed: true, waitSeconds: 0 };
    return { allowed: false, waitSeconds: Math.ceil(cooldownSeconds - elapsedSec) };
  } catch {
    return { allowed: true, waitSeconds: 0 };
  }
}

export function markSubmissionTime(actionKey: string) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${COOLDOWN_PREFIX}${actionKey}`, String(Date.now()));
  } catch {
    // Ignore storage failures
  }
}

// Login-free Bookmarks & Recent Downloads in localStorage
export function loadBookmarkIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const parsed = JSON.parse(window.localStorage.getItem(BOOKMARKS_KEY) || '[]');
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string').slice(0, 60) : [];
  } catch {
    return [];
  }
}

export function toggleBookmarkId(current: string[], fileId: string): string[] {
  const next = current.includes(fileId)
    ? current.filter((id) => id !== fileId)
    : [fileId, ...current].slice(0, 60);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}

export function loadRecentDownloadIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const parsed = JSON.parse(window.localStorage.getItem(RECENT_KEY) || '[]');
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string').slice(0, 20) : [];
  } catch {
    return [];
  }
}

export function pushRecentDownloadId(current: string[], fileId: string): string[] {
  const next = [fileId, ...current.filter((id) => id !== fileId)].slice(0, 20);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }
  return next;
}

// 1-Click Full Backup JSON builder & strict validator
export function buildBackupPayload(data: Omit<BackupPayload, 'schemaVersion' | 'exportedAt'>): BackupPayload {
  return {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    ...data,
  };
}

export function validateBackupJson(rawText: string): {
  valid: boolean;
  error?: string;
  payload?: BackupPayload;
} {
  try {
    const parsed = JSON.parse(rawText) as Partial<BackupPayload>;
    if (!parsed || typeof parsed !== 'object') {
      return { valid: false, error: 'Backup JSON must be an object.' };
    }
    if (parsed.schemaVersion !== 1) {
      return { valid: false, error: 'Unsupported backup schema version (expected 1).' };
    }
    if (!Array.isArray(parsed.categories) || !Array.isArray(parsed.files)) {
      return { valid: false, error: 'Backup must include categories and files arrays.' };
    }
    return {
      valid: true,
      payload: {
        schemaVersion: 1,
        exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
        categories: parsed.categories,
        files: parsed.files,
        notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
        ads: Array.isArray(parsed.ads) ? parsed.ads : [],
        settings: parsed.settings,
      },
    };
  } catch {
    return { valid: false, error: 'Invalid JSON file format.' };
  }
}

export function computeCtrPercent(clicks?: number, impressions?: number): string {
  const c = Math.max(0, Number(clicks) || 0);
  const i = Math.max(0, Number(impressions) || 0);
  if (i === 0) return '0.0%';
  return `${((c / i) * 100).toFixed(1)}%`;
}
