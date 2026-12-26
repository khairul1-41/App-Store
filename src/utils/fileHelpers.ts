import type { ActivityLog, DownloadFile } from '../types';

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const exp = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, exp);
  const formatted = exp === 0 ? String(Math.round(value)) : value >= 100 ? value.toFixed(0) : value.toFixed(1).replace(/\.0$/, '');
  return `${formatted} ${units[exp]}`;
}

export function formatCompactNumber(value: number): string {
  if (!Number.isFinite(value) || value < 0) return '0';
  return new Intl.NumberFormat('en-US').format(Math.floor(value));
}

export function detectFormatFromName(fileNameOrUrl: string, mimeType?: string): string {
  const cleaned = fileNameOrUrl.split('?')[0].split('#')[0].trim();
  const match = cleaned.match(/\.([a-zA-Z0-9]{1,10})$/);
  if (match && match[1]) {
    return match[1].toUpperCase();
  }
  if (mimeType) {
    const map: Record<string, string> = {
      'application/vnd.android.package-archive': 'APK',
      'application/zip': 'ZIP',
      'application/x-rar-compressed': 'RAR',
      'application/x-7z-compressed': '7Z',
      'application/pdf': 'PDF',
      'video/mp4': 'MP4',
      'audio/mpeg': 'MP3',
      'image/png': 'PNG',
      'image/jpeg': 'JPG',
      'image/webp': 'WEBP',
      'application/octet-stream': 'BIN',
    };
    if (map[mimeType.toLowerCase()]) {
      return map[mimeType.toLowerCase()];
    }
    const sub = mimeType.split('/')[1];
    if (sub) return sub.slice(0, 8).toUpperCase();
  }
  return 'FILE';
}

export function extractFileNameFromUrl(url: string, fallback = 'download-package.zip'): string {
  const trimmed = url.trim();
  if (!trimmed) return fallback;
  try {
    const parsed = new URL(trimmed);
    const segment = parsed.pathname.split('/').filter(Boolean).pop();
    if (segment) {
      return decodeURIComponent(segment).slice(0, 160);
    }
  } catch {
    const segment = trimmed.split('?')[0].split('/').filter(Boolean).pop();
    if (segment) return segment.slice(0, 160);
  }
  return fallback;
}

export function detectFileMeta(file: { name: string; size: number; type?: string }): {
  fileName: string;
  sizeBytes: number;
  sizeLabel: string;
  format: string;
} {
  const safeBytes = Math.max(0, Math.floor(file.size || 0));
  const safeName = (file.name || 'file.bin').trim().slice(0, 180);
  return {
    fileName: safeName,
    sizeBytes: safeBytes,
    sizeLabel: formatFileSize(safeBytes),
    format: detectFormatFromName(safeName, file.type),
  };
}

export function slugify(text: string): string {
  const normalized = text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return normalized || 'item';
}

export function calculateAverageRating(ratingSum: number, ratingCount: number): number {
  if (!Number.isFinite(ratingSum) || !Number.isFinite(ratingCount) || ratingCount <= 0) {
    return 0;
  }
  return Math.round((ratingSum / ratingCount) * 10) / 10;
}

export function validateSafeUrl(url: string, allowDataImage = false): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/')) return true;
  if (allowDataImage && /^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);base64,/i.test(trimmed)) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function sanitizeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  const formulaSafe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  const escaped = formulaSafe.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function buildCsvReport(logs: ActivityLog[], files: DownloadFile[]): string {
  const lines: string[] = [];
  lines.push(['Section', 'Action / Title', 'Target / Category', 'Format / Device', 'Value / Downloads', 'Rating / Date'].map(sanitizeCsvCell).join(','));

  for (const file of files) {
    const avg = calculateAverageRating(file.ratingSum, file.ratingCount).toFixed(1);
    lines.push(
      [
        'File Summary',
        file.title,
        file.categoryName,
        `${file.format} (${file.sizeLabel})`,
        file.downloads,
        `${avg} (${file.ratingCount} reviews)`,
      ]
        .map(sanitizeCsvCell)
        .join(',')
    );
  }

  for (const log of logs) {
    const dateStr = log.createdAtMs ? new Date(log.createdAtMs).toISOString() : '';
    lines.push(
      ['Activity Log', log.action, log.targetTitle || log.targetId, log.deviceType, 1, dateStr]
        .map(sanitizeCsvCell)
        .join(',')
    );
  }

  return lines.join('\n');
}

export type SortMode = 'latest' | 'popular' | 'rating' | 'downloads';

export function filterAndSortFiles(
  files: DownloadFile[],
  options: {
    search?: string;
    categoryId?: string | null;
    sort?: SortMode;
  }
): DownloadFile[] {
  const q = (options.search || '').trim().toLowerCase();
  const categoryId = options.categoryId || null;
  const sort = options.sort || 'latest';

  const filtered = files.filter((file) => {
    if (categoryId && file.categoryId !== categoryId) return false;
    if (!q) return true;
    const hay = [
      file.title,
      file.categoryName,
      file.format,
      file.version,
      file.description,
      ...(file.tags || []),
    ]
      .join(' ')
      .toLowerCase();
    return hay.includes(q);
  });

  return [...filtered].sort((a, b) => {
    if (sort === 'downloads' || sort === 'popular') {
      return b.downloads - a.downloads;
    }
    if (sort === 'rating') {
      return calculateAverageRating(b.ratingSum, b.ratingCount) - calculateAverageRating(a.ratingSum, a.ratingCount);
    }
    // latest: prioritize isNew, then views/downloads tiebreaker
    if (a.isNew !== b.isNew) return a.isNew ? -1 : 1;
    return b.views - a.views;
  });
}

export function detectDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Desktop';
  const ua = navigator.userAgent.toLowerCase();
  if (/tablet|ipad/.test(ua)) return 'Tablet';
  if (/mobile|android|iphone|ipod/.test(ua)) return 'Mobile';
  return 'Desktop';
}

export function makeSafeId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${prefix}-${ts}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}
