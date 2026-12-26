import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCsvReport,
  calculateAverageRating,
  detectFileMeta,
  detectFormatFromName,
  extractFileNameFromUrl,
  filterAndSortFiles,
  formatFileSize,
  sanitizeCsvCell,
  slugify,
  validateSafeUrl,
} from './fileHelpers';
import type { DownloadFile } from '../types';

const sampleFiles: DownloadFile[] = [
  {
    id: 'f1',
    title: 'CutFlow Video Editor',
    slug: 'cutflow-video-editor',
    categoryId: 'video-editor',
    categoryName: 'Video Editor',
    version: '4.2.1',
    format: 'APK',
    sizeBytes: 52428800,
    sizeLabel: '50 MB',
    downloadUrl: 'https://example.com/cutflow.apk',
    fileName: 'cutflow.apk',
    iconStyle: 'cut',
    description: 'Fast timeline video editor',
    featured: true,
    popular: true,
    isNew: true,
    downloads: 1200,
    views: 2500,
    likes: 88,
    ratingSum: 46,
    ratingCount: 10,
    createdBy: 'admin',
  },
  {
    id: 'f2',
    title: 'LensMagic Photo Pro',
    slug: 'lensmagic-photo-pro',
    categoryId: 'photo-editor',
    categoryName: 'Photo Editor',
    version: '2.9.0',
    format: 'ZIP',
    sizeBytes: 15728640,
    sizeLabel: '15 MB',
    downloadUrl: 'https://example.com/lensmagic.zip',
    fileName: 'lensmagic.zip',
    iconStyle: 'lens',
    description: 'Color grading toolkit',
    featured: false,
    popular: true,
    isNew: false,
    downloads: 5400,
    views: 6200,
    likes: 210,
    ratingSum: 98,
    ratingCount: 20,
    createdBy: 'admin',
  },
];

test('formatFileSize formats bytes accurately', () => {
  assert.equal(formatFileSize(0), '0 B');
  assert.equal(formatFileSize(512), '512 B');
  assert.equal(formatFileSize(2048), '2 KB');
  assert.equal(formatFileSize(15728640), '15 MB');
  assert.equal(formatFileSize(1610612736), '1.5 GB');
});

test('detectFormatFromName detects extensions and mime fallbacks', () => {
  assert.equal(detectFormatFromName('app-release-v2.apk?token=abc'), 'APK');
  assert.equal(detectFormatFromName('archive.tar.zip#part'), 'ZIP');
  assert.equal(detectFormatFromName('noext', 'application/pdf'), 'PDF');
  assert.equal(detectFormatFromName('unknown'), 'FILE');
});

test('detectFileMeta returns consistent metadata', () => {
  const meta = detectFileMeta({ name: 'Movie_Box_HD.mp4', size: 10485760 });
  assert.equal(meta.format, 'MP4');
  assert.equal(meta.sizeLabel, '10 MB');
  assert.equal(meta.sizeBytes, 10485760);
});

test('extractFileNameFromUrl extracts trailing filename', () => {
  assert.equal(extractFileNameFromUrl('https://cdn.site.com/files/My%20Tool.zip?v=1'), 'My Tool.zip');
  assert.equal(extractFileNameFromUrl(''), 'download-package.zip');
});

test('slugify sanitizes names into lowercase slugs', () => {
  assert.equal(slugify('CapCut Pro & Video Maker 2026!'), 'capcut-pro-video-maker-2026');
  assert.equal(slugify('   '), 'item');
});

test('calculateAverageRating handles zero ratings safely', () => {
  assert.equal(calculateAverageRating(0, 0), 0);
  assert.equal(calculateAverageRating(46, 10), 4.6);
  assert.equal(calculateAverageRating(14, 3), 4.7);
});

test('validateSafeUrl blocks javascript URIs and allows safe links', () => {
  assert.equal(validateSafeUrl('https://example.com/file.zip'), true);
  assert.equal(validateSafeUrl('http://localhost:3000/test.pdf'), true);
  assert.equal(validateSafeUrl('/assets/sample.png'), true);
  assert.equal(validateSafeUrl('javascript:alert(1)'), false);
  assert.equal(validateSafeUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(validateSafeUrl('data:image/png;base64,abc', true), true);
  assert.equal(validateSafeUrl('data:image/png;base64,abc', false), false);
});

test('sanitizeCsvCell prevents formula injection and escapes quotes', () => {
  assert.equal(sanitizeCsvCell('=SUM(A1:A2)'), `"'=SUM(A1:A2)"`);
  assert.equal(sanitizeCsvCell('Hello "World"'), `"Hello ""World"""`);
});

test('buildCsvReport produces header and rows for files and logs', () => {
  const csv = buildCsvReport(
    [{ id: 'l1', action: 'download', targetId: 'f1', targetTitle: 'CutFlow', deviceType: 'Mobile', createdAtMs: 1700000000000 }],
    sampleFiles
  );
  const lines = csv.split('\n');
  assert.equal(lines.length, 4);
  assert.match(lines[1], /CutFlow Video Editor/);
  assert.match(lines[3], /download/);
});

test('filterAndSortFiles filters by search and category and sorts by metric', () => {
  assert.equal(filterAndSortFiles(sampleFiles, { search: 'lens' }).length, 1);
  assert.equal(filterAndSortFiles(sampleFiles, { categoryId: 'video-editor' })[0].id, 'f1');
  assert.equal(filterAndSortFiles(sampleFiles, { sort: 'downloads' })[0].id, 'f2');
  assert.equal(filterAndSortFiles(sampleFiles, { sort: 'rating' })[0].id, 'f2');
});
