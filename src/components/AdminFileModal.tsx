import { useState } from 'react';
import { ImagePlus, Plus, Trash2, Upload, X } from 'lucide-react';
import type { Category, DownloadFile, FileIconStyle, MirrorLink, VersionEntry } from '../types';
import {
  detectFileMeta,
  detectFormatFromName,
  extractFileNameFromUrl,
  formatFileSize,
  makeSafeId,
  slugify,
  validateSafeUrl,
} from '../utils/fileHelpers';
import { compressImageToDataUrl } from '../utils/imageHelpers';
import { sanitizeMirrorLinks, sanitizeSha256, sanitizeVersionHistory } from '../utils/proHelpers';

const ICON_STYLES: FileIconStyle[] = [
  'cut',
  'cinema',
  'lens',
  'enhance',
  'tube',
  'motion',
  'wave',
  'shield',
  'cloud',
  'spark',
  'frame',
  'launcher',
  'archive',
  'doc',
];

export function AdminFileModal({
  open,
  editingFile,
  categories,
  adminUid,
  onClose,
  onSave,
}: {
  open: boolean;
  editingFile: DownloadFile | null;
  categories: Category[];
  adminUid: string;
  onClose: () => void;
  onSave: (
    data: Omit<DownloadFile, 'createdAt' | 'updatedAt'>,
    isNew: boolean,
    autoNotify: boolean,
    sessionBlob?: { id: string; url: string }
  ) => Promise<void>;
}) {
  const [title, setTitle] = useState(editingFile?.title || '');
  const [categoryId, setCategoryId] = useState(editingFile?.categoryId || categories[0]?.id || 'video-editor');
  const [version, setVersion] = useState(editingFile?.version || '1.0.0');
  const [format, setFormat] = useState(editingFile?.format || 'APK');
  const [sizeBytes, setSizeBytes] = useState(editingFile?.sizeBytes || 0);
  const [sizeLabel, setSizeLabel] = useState(editingFile?.sizeLabel || '0 B');
  const [fileName, setFileName] = useState(editingFile?.fileName || '');
  const [downloadUrl, setDownloadUrl] = useState(editingFile?.downloadUrl || '');
  const [iconStyle, setIconStyle] = useState<FileIconStyle>(editingFile?.iconStyle || 'cut');
  const [iconImage, setIconImage] = useState(editingFile?.iconImage || '');
  const [bannerImage, setBannerImage] = useState(editingFile?.bannerImage || '');
  const [gallery, setGallery] = useState<string[]>(editingFile?.gallery || []);
  const [galleryUrlInput, setGalleryUrlInput] = useState('');
  const [description, setDescription] = useState(editingFile?.description || '');
  const [whatsNew, setWhatsNew] = useState(editingFile?.whatsNew || '');
  const [installHelp, setInstallHelp] = useState(editingFile?.installHelp || '');
  const [tagsText, setTagsText] = useState((editingFile?.tags || []).join(', '));
  const [sha256, setSha256] = useState(editingFile?.sha256 || '');
  const [verifiedDate, setVerifiedDate] = useState(editingFile?.verifiedDate || new Date().toISOString().slice(0, 10));
  const [mirrorLinks, setMirrorLinks] = useState<MirrorLink[]>(editingFile?.mirrorLinks || []);
  const [mirrorLabel, setMirrorLabel] = useState('');
  const [mirrorUrl, setMirrorUrl] = useState('');
  const [versionHistory, setVersionHistory] = useState<VersionEntry[]>(editingFile?.versionHistory || []);
  const [histVer, setHistVer] = useState('');
  const [histDate, setHistDate] = useState(new Date().toISOString().slice(0, 10));
  const [histNotes, setHistNotes] = useState('');
  const [featured, setFeatured] = useState(editingFile?.featured || false);
  const [popular, setPopular] = useState(editingFile?.popular || false);
  const [isNew, setIsNew] = useState(editingFile ? editingFile.isNew : true);
  const [autoNotify, setAutoNotify] = useState(!editingFile);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleLocalFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const meta = detectFileMeta({ name: file.name, size: file.size, type: file.type });
    setFileName(meta.fileName);
    setSizeBytes(meta.sizeBytes);
    setSizeLabel(meta.sizeLabel);
    setFormat(meta.format);
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));
    }
    const objUrl = URL.createObjectURL(file);
    setBlobUrl(objUrl);
  };

  const handleUrlBlur = () => {
    if (!downloadUrl.trim()) return;
    const extracted = extractFileNameFromUrl(downloadUrl, fileName || 'package.bin');
    if (!fileName) setFileName(extracted);
    if (!format || format === 'FILE') {
      setFormat(detectFormatFromName(downloadUrl));
    }
  };

  const handleImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'icon' | 'banner' | 'gallery'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const maxDim = target === 'icon' ? 256 : target === 'banner' ? 760 : 560;
      const quality = target === 'icon' ? 0.72 : 0.68;
      const dataUrl = await compressImageToDataUrl(file, maxDim, quality);
      if (target === 'icon') setIconImage(dataUrl);
      if (target === 'banner') setBannerImage(dataUrl);
      if (target === 'gallery') {
        if (gallery.length >= 6) {
          setError('Maximum 6 gallery photos allowed.');
          return;
        }
        setGallery((prev) => [...prev, dataUrl]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image processing failed.');
    }
  };

  const addGalleryUrl = () => {
    const trimmed = galleryUrlInput.trim();
    if (!trimmed) return;
    if (!validateSafeUrl(trimmed, true)) {
      setError('Please enter a valid http/https image URL.');
      return;
    }
    if (gallery.length >= 6) {
      setError('Maximum 6 gallery photos allowed.');
      return;
    }
    setGallery((prev) => [...prev, trimmed]);
    setGalleryUrlInput('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (title.trim().length < 2) {
      setError('Please enter a file title (at least 2 characters).');
      return;
    }
    if (downloadUrl.trim() && !validateSafeUrl(downloadUrl.trim())) {
      setError('Download URL must start with http:// or https://.');
      return;
    }
    if (iconImage.trim() && !validateSafeUrl(iconImage.trim(), true)) {
      setError('Icon image URL is invalid.');
      return;
    }
    if (bannerImage.trim() && !validateSafeUrl(bannerImage.trim(), true)) {
      setError('Banner image URL is invalid.');
      return;
    }

    const cat = categories.find((c) => c.id === categoryId) || categories[0];
    const id = editingFile?.id || makeSafeId(slugify(title).slice(0, 20) || 'file');
    const finalSizeLabel = sizeBytes > 0 ? formatFileSize(sizeBytes) : sizeLabel || '0 B';

    setSaving(true);
    try {
      await onSave(
        {
          id,
          title: title.trim(),
          slug: slugify(title),
          categoryId: cat?.id || 'video-editor',
          categoryName: cat?.name || 'General',
          version: version.trim() || '1.0.0',
          format: format.trim().toUpperCase() || 'FILE',
          sizeBytes,
          sizeLabel: finalSizeLabel,
          downloadUrl: downloadUrl.trim(),
          fileName: fileName.trim() || `${slugify(title)}.${format.toLowerCase()}`,
          iconStyle,
          iconImage: iconImage.trim() || undefined,
          bannerImage: bannerImage.trim() || undefined,
          gallery: gallery.slice(0, 6),
          description: description.trim() || `${title.trim()} ready for direct download.`,
          whatsNew: whatsNew.trim() || undefined,
          installHelp: installHelp.trim() || undefined,
          tags: tagsText
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean)
            .slice(0, 8),
          featured,
          popular,
          isNew,
          downloads: editingFile?.downloads || 0,
          views: editingFile?.views || 0,
          likes: editingFile?.likes || 0,
          ratingSum: editingFile?.ratingSum || 0,
          ratingCount: editingFile?.ratingCount || 0,
          sha256: sanitizeSha256(sha256) || undefined,
          verifiedDate: verifiedDate.trim() || undefined,
          mirrorLinks: sanitizeMirrorLinks(mirrorLinks),
          versionHistory: sanitizeVersionHistory(versionHistory),
          createdBy: editingFile?.createdBy || adminUid,
        },
        !editingFile,
        autoNotify,
        blobUrl ? { id, url: blobUrl } : undefined
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save file.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-file-modal-title"
    >
      <div className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-3xl bg-white dark:bg-[#131D21] p-6 shadow-2xl border border-slate-200 dark:border-slate-800">
        <div className="flex items-center justify-between gap-4 mb-5">
          <h2 id="admin-file-modal-title" className="text-xl font-bold text-slate-900 dark:text-white">
            {editingFile ? 'Edit File' : 'Upload New File'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close file editor"
            className="h-9 w-9 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Auto-detect local file picker */}
          <div className="rounded-2xl border border-dashed border-emerald-300 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/20 p-4">
            <label className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <Upload className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Select file to auto-detect size & format
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Detected: {fileName || 'No file selected'} · {sizeLabel} · {format}
                  </p>
                </div>
              </div>
              <span className="rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 text-center shrink-0">
                Choose File
              </span>
              <input type="file" onChange={handleLocalFilePick} className="sr-only" />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="f-title" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                File Title *
              </label>
              <input
                id="f-title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={120}
                placeholder="e.g. ClipCraft Video Editor"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1215] px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="f-category" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Category
              </label>
              <select
                id="f-category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1215] px-3 py-2 text-sm text-slate-900 dark:text-white"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="f-url" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Direct Download Link (Optional)
              </label>
              <input
                id="f-url"
                value={downloadUrl}
                onChange={(e) => setDownloadUrl(e.target.value)}
                onBlur={handleUrlBlur}
                maxLength={1000}
                placeholder="https://cdn.example.com/app.apk"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1215] px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="f-version" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Version
              </label>
              <input
                id="f-version"
                value={version}
                onChange={(e) => setVersion(e.target.value)}
                maxLength={32}
                placeholder="1.0.0"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1215] px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="f-format" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                File Format (Auto-detected)
              </label>
              <input
                id="f-format"
                value={format}
                onChange={(e) => setFormat(e.target.value.toUpperCase())}
                maxLength={20}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1215] px-3 py-2 text-sm text-slate-900 dark:text-white font-mono"
              />
            </div>

            <div>
              <label htmlFor="f-size" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                File Size Label (Auto-detected)
              </label>
              <input
                id="f-size"
                value={sizeLabel}
                onChange={(e) => setSizeLabel(e.target.value)}
                maxLength={24}
                placeholder="42 MB"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1215] px-3 py-2 text-sm text-slate-900 dark:text-white tabular-nums"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="f-icon-style" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Fallback Icon Theme
              </label>
              <select
                id="f-icon-style"
                value={iconStyle}
                onChange={(e) => setIconStyle(e.target.value as FileIconStyle)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1215] px-3 py-2 text-sm text-slate-900 dark:text-white"
              >
                {ICON_STYLES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Custom Icon Image (URL or Upload)
              </label>
              <div className="flex gap-2">
                <input
                  value={iconImage}
                  onChange={(e) => setIconImage(e.target.value)}
                  placeholder="https://..."
                  className="flex-1 min-w-0 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1215] px-3 py-2 text-sm text-slate-900 dark:text-white"
                />
                <label className="inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer shrink-0">
                  <ImagePlus className="h-4 w-4" />
                  <input type="file" accept="image/*" onChange={(e) => handleImageUpload(e, 'icon')} className="sr-only" />
                </label>
              </div>
            </div>
          </div>

          {/* File Banner */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              File Banner Image (URL or Upload)
            </label>
            <div className="flex gap-2">
              <input
                value={bannerImage}
                onChange={(e) => setBannerImage(e.target.value)}
                placeholder="https://... (optional banner image)"
                className="flex-1 min-w-0 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1215] px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
              <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer shrink-0">
                <ImagePlus className="h-4 w-4" />
                <span>Upload</span>
                <input type="file" accept="image/*" onChange={(e) => handleImageUpload(e, 'banner')} className="sr-only" />
              </label>
            </div>
          </div>

          {/* Feature Photo Gallery */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Feature Photo Gallery ({gallery.length}/6)
            </label>
            <div className="flex gap-2 mb-2">
              <input
                value={galleryUrlInput}
                onChange={(e) => setGalleryUrlInput(e.target.value)}
                placeholder="Paste image URL and click Add"
                className="flex-1 min-w-0 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1215] px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
              <button
                type="button"
                onClick={addGalleryUrl}
                className="inline-flex items-center gap-1 rounded-xl bg-slate-900 dark:bg-slate-700 px-3 text-xs font-semibold text-white cursor-pointer shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
              <label className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer shrink-0">
                <ImagePlus className="h-4 w-4" />
                <input type="file" accept="image/*" onChange={(e) => handleImageUpload(e, 'gallery')} className="sr-only" />
              </label>
            </div>
            {gallery.length > 0 && (
              <div className="flex gap-2 flex-wrap">
                {gallery.map((url, idx) => (
                  <div key={`${idx}-${url.slice(0, 20)}`} className="relative h-16 w-24 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700">
                    <img src={url} alt={`Gallery ${idx + 1}`} className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setGallery((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label={`Remove gallery image ${idx + 1}`}
                      className="absolute top-1 right-1 h-5 w-5 rounded-full bg-rose-600 text-white flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <label htmlFor="f-desc" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Description
            </label>
            <textarea
              id="f-desc"
              rows={3}
              maxLength={4000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1215] px-3 py-2 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="f-whatsnew" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                What's New
              </label>
              <textarea
                id="f-whatsnew"
                rows={2}
                maxLength={2000}
                value={whatsNew}
                onChange={(e) => setWhatsNew(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1215] px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label htmlFor="f-help" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Install Help
              </label>
              <textarea
                id="f-help"
                rows={2}
                maxLength={2000}
                value={installHelp}
                onChange={(e) => setInstallHelp(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1215] px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div>
            <label htmlFor="f-tags" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Tags (comma separated)
            </label>
            <input
              id="f-tags"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="video, editor, 4k, free"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1215] px-3 py-2 text-sm text-slate-900 dark:text-white"
            />
          </div>

          {/* Safety & Verification Info */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-[#0B1215] p-4 space-y-3">
            <p className="text-xs font-bold text-slate-900 dark:text-white">Safety Info (SHA-256 Checksum & Verified Date)</p>
            <div className="grid gap-3 sm:grid-cols-3">
              <input
                value={sha256}
                onChange={(e) => setSha256(e.target.value)}
                maxLength={64}
                placeholder="Optional SHA-256 hex digest"
                className="sm:col-span-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131D21] px-3 py-2 text-xs font-mono text-slate-900 dark:text-white"
              />
              <input
                type="date"
                value={verifiedDate}
                onChange={(e) => setVerifiedDate(e.target.value)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131D21] px-3 py-2 text-xs text-slate-900 dark:text-white"
              />
            </div>
          </div>

          {/* Mirror / Backup Download Links */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-[#0B1215] p-4 space-y-2.5">
            <p className="text-xs font-bold text-slate-900 dark:text-white">Mirror / Backup Links ({mirrorLinks.length}/5)</p>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                value={mirrorLabel}
                onChange={(e) => setMirrorLabel(e.target.value)}
                placeholder="Label (e.g. Fast CDN)"
                maxLength={48}
                className="sm:w-40 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131D21] px-3 py-2 text-xs text-slate-900 dark:text-white"
              />
              <input
                value={mirrorUrl}
                onChange={(e) => setMirrorUrl(e.target.value)}
                placeholder="https://mirror.example.com/file.zip"
                className="flex-1 min-w-0 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131D21] px-3 py-2 text-xs text-slate-900 dark:text-white"
              />
              <button
                type="button"
                onClick={() => {
                  if (!mirrorLabel.trim() || !validateSafeUrl(mirrorUrl.trim())) {
                    setError('Mirror needs a label and a valid http/https URL.');
                    return;
                  }
                  if (mirrorLinks.length >= 5) return;
                  setMirrorLinks((prev) => [...prev, { label: mirrorLabel.trim(), url: mirrorUrl.trim() }]);
                  setMirrorLabel('');
                  setMirrorUrl('');
                }}
                className="rounded-xl bg-slate-900 dark:bg-slate-700 px-3 py-2 text-xs font-semibold text-white cursor-pointer shrink-0"
              >
                Add Mirror
              </button>
            </div>
            {mirrorLinks.map((m, idx) => (
              <div key={`${m.label}-${idx}`} className="flex items-center justify-between gap-2 text-xs bg-white dark:bg-[#131D21] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800">
                <span className="truncate text-slate-700 dark:text-slate-300">
                  <strong>{m.label}:</strong> {m.url}
                </span>
                <button
                  type="button"
                  onClick={() => setMirrorLinks((prev) => prev.filter((_, i) => i !== idx))}
                  className="text-rose-500 cursor-pointer shrink-0"
                  aria-label="Remove mirror link"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          {/* Version History / Changelog */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-[#0B1215] p-4 space-y-2.5">
            <p className="text-xs font-bold text-slate-900 dark:text-white">Version History / Changelog ({versionHistory.length}/10)</p>
            <div className="grid gap-2 sm:grid-cols-[90px_130px_1fr_auto]">
              <input
                value={histVer}
                onChange={(e) => setHistVer(e.target.value)}
                placeholder="v1.2.0"
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131D21] px-2.5 py-2 text-xs text-slate-900 dark:text-white"
              />
              <input
                type="date"
                value={histDate}
                onChange={(e) => setHistDate(e.target.value)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131D21] px-2.5 py-2 text-xs text-slate-900 dark:text-white"
              />
              <input
                value={histNotes}
                onChange={(e) => setHistNotes(e.target.value)}
                placeholder="What changed in this release?"
                maxLength={300}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131D21] px-2.5 py-2 text-xs text-slate-900 dark:text-white"
              />
              <button
                type="button"
                onClick={() => {
                  if (!histVer.trim() || versionHistory.length >= 10) return;
                  setVersionHistory((prev) => [{ version: histVer.trim(), date: histDate, notes: histNotes.trim() }, ...prev]);
                  setHistVer('');
                  setHistNotes('');
                }}
                className="rounded-xl bg-slate-900 dark:bg-slate-700 px-3 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Add
              </button>
            </div>
            {versionHistory.map((v, idx) => (
              <div key={`${v.version}-${idx}`} className="flex items-center justify-between gap-2 text-xs bg-white dark:bg-[#131D21] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800">
                <span className="truncate text-slate-700 dark:text-slate-300">
                  <strong>v{v.version}</strong> ({v.date}) — {v.notes || 'Update'}
                </span>
                <button
                  type="button"
                  onClick={() => setVersionHistory((prev) => prev.filter((_, i) => i !== idx))}
                  className="text-rose-500 cursor-pointer shrink-0"
                  aria-label="Remove version entry"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-4 pt-1 text-xs font-medium text-slate-700 dark:text-slate-300">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={featured} onChange={(e) => setFeatured(e.target.checked)} className="rounded accent-emerald-600" />
              Recommend Carousel
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={popular} onChange={(e) => setPopular(e.target.checked)} className="rounded accent-emerald-600" />
              Popular Section
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={isNew} onChange={(e) => setIsNew(e.target.checked)} className="rounded accent-emerald-600" />
              Mark as New
            </label>
            {!editingFile && (
              <label className="inline-flex items-center gap-2 cursor-pointer text-emerald-700 dark:text-emerald-400">
                <input type="checkbox" checked={autoNotify} onChange={(e) => setAutoNotify(e.target.checked)} className="rounded accent-emerald-600" />
                Push notification to all visitors
              </label>
            )}
          </div>

          {error && <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">{error}</p>}

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 dark:border-slate-700 px-5 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {saving ? 'Saving...' : editingFile ? 'Save Changes' : 'Upload File'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
