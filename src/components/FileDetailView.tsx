import { useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Check,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Flag,
  GitBranch,
  Heart,
  ImageIcon,
  MessageSquare,
  Share2,
  ShieldCheck,
  Star,
  X,
} from 'lucide-react';
import type { AdUnit, DownloadFile, Review } from '../types';
import { calculateAverageRating, formatCompactNumber, validateSafeUrl } from '../utils/fileHelpers';
import { AdBanner } from './AdBanner';
import { FileAppIcon, FileFeatureBanner } from './FileArtwork';

type DetailTab = 'description' | 'whatsNew' | 'history' | 'help' | 'reviews';

export function FileDetailView({
  file,
  reviews,
  relatedFiles,
  recommendedFiles,
  inlineAd,
  adsEnabled,
  adsensePublisherId,
  darkMode = false,
  liked,
  bookmarked = false,
  onBack,
  onSelectCategory,
  onSelectFile,
  onDownloadClick,
  onLike,
  onToggleBookmark,
  onReportBroken,
  onShare,
  onSubmitReview,
  onAdImpression,
  onAdClick,
}: {
  file: DownloadFile;
  reviews: Review[];
  relatedFiles: DownloadFile[];
  recommendedFiles: DownloadFile[];
  inlineAd?: AdUnit;
  adsEnabled: boolean;
  adsensePublisherId?: string;
  darkMode?: boolean;
  liked: boolean;
  bookmarked?: boolean;
  onBack: () => void;
  onSelectCategory: (catId: string) => void;
  onSelectFile: (fileId: string) => void;
  onDownloadClick: (file: DownloadFile) => void;
  onLike: (file: DownloadFile) => void;
  onToggleBookmark?: (file: DownloadFile) => void;
  onReportBroken?: (file: DownloadFile) => void;
  onShare: (file: DownloadFile) => void;
  onSubmitReview: (file: DownloadFile, authorName: string, rating: number, comment: string) => Promise<void>;
  onAdImpression?: (ad: AdUnit) => void;
  onAdClick?: (ad: AdUnit) => void;
}) {
  const [activeTab, setActiveTab] = useState<DetailTab>('description');
  const [hoverRating, setHoverRating] = useState(0);
  const [selectedRating, setSelectedRating] = useState(5);
  const [authorName, setAuthorName] = useState('');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState('');
  const [reviewSuccess, setReviewSuccess] = useState('');
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const [copiedHash, setCopiedHash] = useState(false);

  const avgRating = calculateAverageRating(file.ratingSum, file.ratingCount);
  const fileReviews = reviews.filter((r) => r.fileId === file.id);
  const gallery = file.gallery || [];
  const mirrors = (file.mirrorLinks || []).filter((m) => m.label && validateSafeUrl(m.url));
  const versionHistory = file.versionHistory || [];

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewError('');
    setReviewSuccess('');
    if (!authorName.trim()) {
      setReviewError('Please enter your name.');
      return;
    }
    if (comment.trim().length < 2) {
      setReviewError('Please write a short review comment.');
      return;
    }
    setSubmitting(true);
    try {
      await onSubmitReview(file, authorName.trim(), selectedRating, comment.trim());
      setAuthorName('');
      setComment('');
      setSelectedRating(5);
      setReviewSuccess('Thank you! Your rating and review have been published.');
      setActiveTab('reviews');
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'Failed to submit review.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 pb-16 pt-4 space-y-6">
      {/* Breadcrumb bar */}
      <nav
        aria-label="Breadcrumb"
        className="flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-medium text-white overflow-x-auto scrollbar-none"
      >
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Home</span>
        </button>
        <ChevronRight className="h-3.5 w-3.5 opacity-80 shrink-0" />
        <button
          type="button"
          onClick={() => onSelectCategory(file.categoryId)}
          className="hover:underline whitespace-nowrap shrink-0 cursor-pointer"
        >
          {file.categoryName}
        </button>
        <ChevronRight className="h-3.5 w-3.5 opacity-80 shrink-0" />
        <span className="truncate opacity-95">{file.title}</span>
      </nav>

      {/* Main Hero Card */}
      <section className="rounded-3xl bg-white dark:bg-[#131D21] p-5 sm:p-8 shadow-sm border border-slate-100 dark:border-slate-800 space-y-6">
        <div className="flex flex-col items-center text-center">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight text-balance max-w-2xl mb-5">
            {file.title}
          </h1>
          <FileAppIcon
            style={file.iconStyle}
            iconImage={file.iconImage}
            title={file.title}
            format={file.format}
            size="lg"
          />
          <p className="mt-3 text-xs font-medium text-slate-500 dark:text-slate-400">
            {file.categoryName} · {file.format} · {file.sizeLabel}
          </p>
        </div>

        {/* 4-column Stats Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 border-y border-slate-100 dark:border-slate-800 py-5 text-center">
          <div>
            <Star className="h-5 w-5 mx-auto mb-1 text-amber-400 fill-amber-400" />
            <p className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
              {avgRating.toFixed(1)}
            </p>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Rating ({formatCompactNumber(file.ratingCount)})
            </p>
          </div>
          <div>
            <Download className="h-5 w-5 mx-auto mb-1 text-slate-600 dark:text-slate-300" />
            <p className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
              {formatCompactNumber(file.downloads)}
            </p>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Downloads
            </p>
          </div>
          <div>
            <Eye className="h-5 w-5 mx-auto mb-1 text-slate-600 dark:text-slate-300" />
            <p className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
              {formatCompactNumber(file.views)}
            </p>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Views
            </p>
          </div>
          <div>
            <GitBranch className="h-5 w-5 mx-auto mb-1 text-emerald-600 dark:text-emerald-400" />
            <p className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
              v{file.version}
            </p>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {file.sizeLabel} · {file.format}
            </p>
          </div>
        </div>

        {/* Rate / Like / Share Row */}
        <div className="flex flex-wrap items-center justify-center gap-3">
          <div className="flex items-center gap-1" role="group" aria-label="Quick star rating">
            {[1, 2, 3, 4, 5].map((star) => {
              const filled = star <= (hoverRating || selectedRating);
              return (
                <button
                  key={star}
                  type="button"
                  onMouseEnter={() => setHoverRating(star)}
                  onMouseLeave={() => setHoverRating(0)}
                  onClick={() => {
                    setSelectedRating(star);
                    setActiveTab('reviews');
                  }}
                  aria-label={`Rate ${star} stars`}
                  className="p-1 cursor-pointer transition-transform hover:scale-110"
                >
                  <Star
                    className={`h-5 w-5 ${
                      filled
                        ? 'text-amber-400 fill-amber-400'
                        : 'text-slate-300 dark:text-slate-600'
                    }`}
                  />
                </button>
              );
            })}
            <span className="ml-1 text-xs font-medium text-slate-600 dark:text-slate-300">Rate</span>
          </div>

          <button
            type="button"
            onClick={() => onLike(file)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer tabular-nums ${
              liked
                ? 'border-rose-300 bg-rose-50 text-rose-600 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-400'
                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Heart className={`h-3.5 w-3.5 ${liked ? 'fill-rose-500 text-rose-500' : ''}`} />
            <span>{formatCompactNumber(file.likes)}</span>
          </button>

          <button
            type="button"
            onClick={() => onShare(file)}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-slate-700 px-4 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Share2 className="h-3.5 w-3.5" />
            <span>Share</span>
          </button>

          {onToggleBookmark && (
            <button
              type="button"
              onClick={() => onToggleBookmark(file)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                bookmarked
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Bookmark className={`h-3.5 w-3.5 ${bookmarked ? 'fill-emerald-600 dark:fill-emerald-400' : ''}`} />
              <span>{bookmarked ? 'Saved' : 'Save'}</span>
            </button>
          )}

          {onReportBroken && (
            <button
              type="button"
              onClick={() => onReportBroken(file)}
              className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 px-4 py-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/50 transition-colors cursor-pointer"
            >
              <Flag className="h-3.5 w-3.5" />
              <span>Report Broken</span>
            </button>
          )}
        </div>

        {/* Big Emerald Download Button */}
        <button
          type="button"
          onClick={() => onDownloadClick(file)}
          className="w-full flex items-center justify-center gap-2.5 rounded-2xl bg-emerald-500 hover:bg-emerald-600 active:scale-[0.99] px-6 py-4 text-base font-bold text-white shadow-lg shadow-emerald-500/20 transition-all cursor-pointer"
        >
          <Download className="h-5 w-5" />
          <span>Download {file.format} ({file.sizeLabel})</span>
        </button>

        {/* Mirror / Backup Download Links */}
        {mirrors.length > 0 && (
          <div className="rounded-2xl bg-slate-50 dark:bg-[#0B1215] border border-slate-200/80 dark:border-slate-800 p-4 space-y-2.5">
            <p className="text-xs font-bold text-slate-800 dark:text-slate-200">Mirror / Backup Download Links</p>
            <div className="flex flex-wrap gap-2">
              {mirrors.map((m, idx) => (
                <a
                  key={`${m.label}-${idx}`}
                  href={m.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white dark:bg-[#131D21] border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>{m.label}</span>
                </a>
              ))}
            </div>
          </div>
        )}

        {/* File Safety & SHA-256 Checksum */}
        {(file.sha256 || file.verifiedDate) && (
          <div className="rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <p className="flex items-center gap-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span>Verified Clean File{file.verifiedDate ? ` · Checked ${file.verifiedDate}` : ''}</span>
              </p>
              {file.sha256 && (
                <p className="font-mono text-[11px] text-slate-600 dark:text-slate-300 break-all">
                  SHA-256: {file.sha256}
                </p>
              )}
            </div>
            {file.sha256 && (
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(file.sha256 || '');
                    setCopiedHash(true);
                    window.setTimeout(() => setCopiedHash(false), 1800);
                  } catch {
                    // ignore clipboard failure
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white dark:bg-[#131D21] border border-emerald-200 dark:border-emerald-800 px-3 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 cursor-pointer shrink-0"
              >
                {copiedHash ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedHash ? 'Copied' : 'Copy SHA-256'}</span>
              </button>
            )}
          </div>
        )}

        {/* Feature Banner */}
        <FileFeatureBanner
          style={file.iconStyle}
          bannerImage={file.bannerImage}
          iconImage={file.iconImage}
          title={file.title}
          format={file.format}
          sizeLabel={file.sizeLabel}
          version={file.version}
        />

        {/* Photo Gallery */}
        {gallery.length > 0 && (
          <div>
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white mb-3">
              <ImageIcon className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              Featured Photo Gallery
            </h2>
            <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-none">
              {gallery.map((imgUrl, idx) => (
                <button
                  key={`${imgUrl}-${idx}`}
                  type="button"
                  onClick={() => setLightboxImage(imgUrl)}
                  className="shrink-0 overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700 hover:opacity-90 transition-opacity cursor-pointer"
                  aria-label={`Open preview photo ${idx + 1}`}
                >
                  <img
                    src={imgUrl}
                    alt={`${file.title} preview ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="h-36 w-60 object-cover bg-slate-100 dark:bg-slate-800"
                  />
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Tabs Card */}
      <section className="rounded-3xl bg-white dark:bg-[#131D21] shadow-sm border border-slate-100 dark:border-slate-800 overflow-hidden">
        <div
          className="flex border-b border-slate-100 dark:border-slate-800 overflow-x-auto scrollbar-none"
          role="tablist"
          aria-label="File information tabs"
        >
          {(
            [
              { id: 'description', label: 'Description' },
              { id: 'whatsNew', label: 'Whats New' },
              { id: 'history', label: `History (${versionHistory.length})` },
              { id: 'help', label: 'Help' },
              { id: 'reviews', label: `Reviews (${fileReviews.length})` },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`px-5 py-3.5 text-sm font-semibold whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                  active
                    ? 'border-emerald-500 text-slate-900 dark:text-white'
                    : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="p-5 sm:p-7">
          {activeTab === 'description' && (
            <div className="space-y-4">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">File Description</h2>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300 whitespace-pre-line">
                {file.description}
              </p>
              {file.tags && file.tags.length > 0 && (
                <p className="text-xs text-slate-500 dark:text-slate-400 pt-2">
                  Keywords: {file.tags.join(' · ')}
                </p>
              )}
            </div>
          )}

          {activeTab === 'whatsNew' && (
            <div className="space-y-3">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">What's New in v{file.version}</h2>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300 whitespace-pre-line">
                {file.whatsNew || 'No update notes available for this release yet.'}
              </p>
            </div>
          )}

          {activeTab === 'history' && (
            <div className="space-y-3">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Version History & Changelog</h2>
              {versionHistory.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Current release: v{file.version}. Previous version logs will appear here when published by admins.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {versionHistory.map((entry, idx) => (
                    <div key={`${entry.version}-${idx}`} className="py-3 first:pt-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-slate-900 dark:text-white">
                          v{entry.version} <span className="font-normal text-xs text-slate-400 ml-1">{entry.date}</span>
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{entry.notes}</p>
                      </div>
                      {entry.url && validateSafeUrl(entry.url) && (
                        <a
                          href={entry.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline shrink-0"
                        >
                          Download v{entry.version}
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'help' && (
            <div className="space-y-3">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Download & Install Help</h2>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300 whitespace-pre-line">
                {file.installHelp ||
                  '1. Click the green Download button above.\n2. Wait for the link timer to finish.\n3. Open the downloaded file from your browser Downloads folder.\n4. Enjoy without signing in.'}
              </p>
            </div>
          )}

          {activeTab === 'reviews' && (
            <div className="space-y-6">
              <form
                onSubmit={handleReviewSubmit}
                className="rounded-2xl bg-[#F4FAF8] dark:bg-[#0B1215] p-4 sm:p-5 border border-emerald-100 dark:border-slate-800 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <MessageSquare className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    Write a Review (No Login Required)
                  </h2>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setSelectedRating(star)}
                        aria-label={`Select ${star} star rating`}
                        className="p-0.5 cursor-pointer"
                      >
                        <Star
                          className={`h-5 w-5 ${
                            star <= selectedRating
                              ? 'text-amber-400 fill-amber-400'
                              : 'text-slate-300 dark:text-slate-600'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="review-author" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                      Your Name
                    </label>
                    <input
                      id="review-author"
                      type="text"
                      maxLength={60}
                      value={authorName}
                      onChange={(e) => setAuthorName(e.target.value)}
                      placeholder="e.g. Rahim Uddin"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131D21] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="review-comment" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Your Review
                  </label>
                  <textarea
                    id="review-comment"
                    rows={3}
                    maxLength={600}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Share how this file worked for you..."
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131D21] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                {reviewError && <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{reviewError}</p>}
                {reviewSuccess && <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{reviewSuccess}</p>}
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {submitting ? 'Submitting...' : 'Submit Review'}
                </button>
              </form>

              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {fileReviews.length === 0 ? (
                  <p className="text-sm text-slate-500 dark:text-slate-400 py-4 text-center">
                    No reviews yet. Be the first to rate this file!
                  </p>
                ) : (
                  fileReviews.map((rev) => (
                    <article key={rev.id} className="py-4 first:pt-0">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">
                          {rev.authorName}
                        </p>
                        <div className="flex items-center gap-0.5" aria-label={`${rev.rating} out of 5 stars`}>
                          {[1, 2, 3, 4, 5].map((s) => (
                            <Star
                              key={s}
                              className={`h-3.5 w-3.5 ${
                                s <= rev.rating
                                  ? 'text-amber-400 fill-amber-400'
                                  : 'text-slate-200 dark:text-slate-700'
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                      <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        {rev.comment}
                      </p>
                      {rev.createdAtMs && (
                        <p className="mt-1 text-[11px] text-slate-400">
                          {new Date(rev.createdAtMs).toLocaleDateString()}
                        </p>
                      )}
                    </article>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Inline Ad Slot */}
      <AdBanner
        ad={inlineAd}
        enabled={adsEnabled}
        publisherId={adsensePublisherId}
        darkMode={darkMode}
        compact
        onImpression={onAdImpression}
        onAdClick={onAdClick}
      />

      {/* Related Files */}
      {relatedFiles.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Related Files</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
            {relatedFiles.slice(0, 4).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectFile(item.id)}
                className="group rounded-2xl bg-white dark:bg-[#131D21] p-4 text-center shadow-sm border border-slate-100 dark:border-slate-800 hover:border-emerald-300 dark:hover:border-emerald-700 transition-colors cursor-pointer flex flex-col items-center"
              >
                <FileAppIcon
                  style={item.iconStyle}
                  iconImage={item.iconImage}
                  title={item.title}
                  format={item.format}
                  size="md"
                />
                <p className="mt-3 text-xs font-bold text-slate-900 dark:text-white line-clamp-2 group-hover:text-emerald-600 dark:group-hover:text-emerald-400">
                  {item.title}
                </p>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {calculateAverageRating(item.ratingSum, item.ratingCount).toFixed(1)} rating · {item.format}
                </p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Recommended for You */}
      {recommendedFiles.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Recommended for you</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
            {recommendedFiles.slice(0, 4).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectFile(item.id)}
                className="group rounded-2xl bg-white dark:bg-[#131D21] p-4 text-center shadow-sm border border-slate-100 dark:border-slate-800 hover:border-emerald-300 dark:hover:border-emerald-700 transition-colors cursor-pointer flex flex-col items-center"
              >
                <FileAppIcon
                  style={item.iconStyle}
                  iconImage={item.iconImage}
                  title={item.title}
                  format={item.format}
                  size="md"
                />
                <p className="mt-3 text-xs font-bold text-slate-900 dark:text-white line-clamp-2 group-hover:text-emerald-600 dark:group-hover:text-emerald-400">
                  {item.title}
                </p>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {item.sizeLabel} · {item.format}
                </p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Lightbox Modal */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Gallery photo preview"
          onClick={() => setLightboxImage(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxImage(null)}
            aria-label="Close photo preview"
            className="fixed top-4 right-4 h-10 w-10 rounded-full bg-white/15 text-white flex items-center justify-center hover:bg-white/25 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={lightboxImage}
            alt="Expanded preview"
            referrerPolicy="no-referrer"
            className="max-h-[85vh] max-w-[92vw] rounded-2xl object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
