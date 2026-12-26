import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBackupPayload,
  buildShareHash,
  computeCtrPercent,
  extractAvailableFormats,
  filterAndSortFiles,
  parseShareHash,
  sanitizeMirrorLinks,
  sanitizeSha256,
  sanitizeVersionHistory,
  validateBackupJson,
} from './proHelpers.ts';
import { t } from './i18n.ts';
import type { Category, DownloadFile } from '../types.ts';

const mockCategories: Category[] = [
  { id: 'video-editor', name: 'Video Editor', slug: 'video-editor', icon: 'video', color: 'amber', order: 1 },
  { id: 'photo-editor', name: 'Photo Editor', slug: 'photo-editor', icon: 'image', color: 'violet', order: 2 },
];

const mockFiles: DownloadFile[] = [
  {
    id: 'f1',
    title: 'ClipCraft Studio',
    slug: 'clipcraft-studio',
    categoryId: 'video-editor',
    categoryName: 'Video Editor',
    version: '2.0.0',
    format: 'APK',
    sizeBytes: 100,
    sizeLabel: '100 B',
    downloadUrl: '',
    fileName: 'clipcraft.apk',
    iconStyle: 'cut',
    description: 'Fast video editor',
    featured: true,
    popular: true,
    isNew: true,
    downloads: 500,
    views: 900,
    likes: 10,
    ratingSum: 48,
    ratingCount: 10,
    createdBy: 'admin',
  },
  {
    id: 'f2',
    title: 'ToneGrade Pack',
    slug: 'tonegrade-pack',
    categoryId: 'photo-editor',
    categoryName: 'Photo Editor',
    version: '1.2.0',
    format: 'ZIP',
    sizeBytes: 50,
    sizeLabel: '50 B',
    downloadUrl: '',
    fileName: 'tonegrade.zip',
    iconStyle: 'lens',
    description: 'RAW preset collection',
    featured: false,
    popular: false,
    isNew: false,
    downloads: 1200,
    views: 1500,
    likes: 20,
    ratingSum: 50,
    ratingCount: 10,
    createdBy: 'admin',
  },
];

test('sanitizeSha256 strips invalid characters and limits to 64 hex chars', () => {
  assert.equal(sanitizeSha256('A1B2-ZZZ-99'), 'a1b299');
  assert.equal(sanitizeSha256('f'.repeat(80)).length, 64);
});

test('sanitizeMirrorLinks rejects unsafe javascript URLs and caps at 5', () => {
  const result = sanitizeMirrorLinks([
    { label: 'Mirror 1', url: 'https://cdn.example.com/file.zip' },
    { label: 'Bad', url: 'javascript:alert(1)' },
    { label: 'Mirror 2', url: 'https://mirror.example.org/file.zip' },
    { label: 'Mirror 3', url: 'https://m3.example.com/a' },
    { label: 'Mirror 4', url: 'https://m4.example.com/a' },
    { label: 'Mirror 5', url: 'https://m5.example.com/a' },
    { label: 'Mirror 6', url: 'https://m6.example.com/a' },
  ]);
  assert.equal(result.length, 5);
  assert.equal(result.some((m) => m.label === 'Bad'), false);
});

test('sanitizeVersionHistory filters empty versions and invalid URLs', () => {
  const entries = sanitizeVersionHistory([
    { version: '', date: '2026-01-01', notes: 'ignored' },
    { version: '2.0', date: '2026-02-01', notes: 'Faster export', url: 'javascript:void(0)' },
    { version: '1.9', date: '2026-01-15', notes: 'Bug fixes', url: 'https://cdn.example.com/v1.9.apk' },
  ]);
  assert.equal(entries.length, 2);
  assert.equal(entries[0].url, undefined);
  assert.equal(entries[1].url, 'https://cdn.example.com/v1.9.apk');
});

test('extractAvailableFormats returns sorted unique uppercase formats', () => {
  assert.deepEqual(extractAvailableFormats(mockFiles), ['APK', 'ZIP']);
});

test('filterAndSortFiles filters by format and sorts by popular, rating, and size', () => {
  assert.equal(filterAndSortFiles(mockFiles, { format: 'ZIP' }).length, 1);
  assert.equal(filterAndSortFiles(mockFiles, { sort: 'popular' })[0].id, 'f2');
  assert.equal(filterAndSortFiles(mockFiles, { sort: 'rating' })[0].id, 'f2');
  assert.equal(filterAndSortFiles(mockFiles, { sort: 'size' })[0].id, 'f2');
  assert.equal(filterAndSortFiles(mockFiles, { sort: 'latest' })[0].id, 'f1');
});

test('buildShareHash and parseShareHash round-trip files and categories', () => {
  const fHash = buildShareHash('file', 'clipcraft-studio');
  assert.deepEqual(parseShareHash(fHash, mockFiles, mockCategories), { kind: 'file', id: 'f1' });

  const cHash = buildShareHash('category', 'photo-editor');
  assert.deepEqual(parseShareHash(cHash, mockFiles, mockCategories), { kind: 'category', id: 'photo-editor' });
});

test('buildBackupPayload and validateBackupJson accept valid and reject invalid payloads', () => {
  const payload = buildBackupPayload({
    categories: mockCategories,
    files: mockFiles,
    notifications: [],
    ads: [],
  });
  const ok = validateBackupJson(JSON.stringify(payload));
  assert.equal(ok.valid, true);
  assert.equal(ok.payload?.files.length, 2);

  assert.equal(validateBackupJson('not json').valid, false);
  assert.equal(validateBackupJson(JSON.stringify({ schemaVersion: 99 })).valid, false);
});

test('computeCtrPercent and i18n helper work cleanly', () => {
  assert.equal(computeCtrPercent(0, 0), '0.0%');
  assert.equal(computeCtrPercent(5, 200), '2.5%');
  assert.equal(t('en', 'downloadNow'), 'Download Now');
  assert.equal(t('bn', 'downloadNow'), 'ডাউনলোড করুন');
});
