import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Download, ExternalLink, X } from 'lucide-react';
import type { AdUnit, DownloadFile } from '../types';
import { validateSafeUrl } from '../utils/fileHelpers';
import {
  buildAdSandboxSrcDoc,
  buildAdsenseSandboxSrcDoc,
  clampAdHeight,
  isAdRenderable,
  resolveAdDisplayMode,
} from '../utils/adHelpers';

export function DownloadAdModal({
  open,
  file,
  ad,
  countdownSeconds,
  adsEnabled,
  publisherId,
  skipAllowed = true,
  darkMode = false,
  onClose,
  onConfirmDownload,
  onAdImpression,
  onAdClick,
}: {
  open: boolean;
  file: DownloadFile | null;
  ad?: AdUnit;
  countdownSeconds: number;
  adsEnabled: boolean;
  publisherId?: string;
  skipAllowed?: boolean;
  darkMode?: boolean;
  onClose: () => void;
  onConfirmDownload: (file: DownloadFile) => void;
  onAdImpression?: (ad: AdUnit) => void;
  onAdClick?: (ad: AdUnit) => void;
}) {
  const effectiveDuration = adsEnabled ? Math.max(0, countdownSeconds) : 0;
  const [remaining, setRemaining] = useState(effectiveDuration);
  const [started, setStarted] = useState(false);
  const trackedOpenRef = useRef(false);

  useEffect(() => {
    if (!open || !file) {
      trackedOpenRef.current = false;
      return;
    }
    setRemaining(effectiveDuration);
    setStarted(false);
    if (adsEnabled && ad && isAdRenderable(ad, publisherId) && !trackedOpenRef.current) {
      trackedOpenRef.current = true;
      onAdImpression?.(ad);
    }
  }, [open, file, effectiveDuration, adsEnabled, ad, publisherId, onAdImpression]);

  useEffect(() => {
    if (!open || !file) return;
    if (remaining <= 0) {
      if (!started) {
        setStarted(true);
        onConfirmDownload(file);
      }
      return;
    }
    const timer = window.setTimeout(() => {
      setRemaining((prev) => prev - 1);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [open, file, remaining, started, onConfirmDownload]);

  const mode = ad ? resolveAdDisplayMode(ad) : 'sponsored';
  const heightPx = clampAdHeight(ad?.codeHeight, 220);

  const sandboxSrcDoc = useMemo(() => {
    if (!ad) return '';
    if (mode === 'html_code') {
      return buildAdSandboxSrcDoc(ad.adCode || '', darkMode);
    }
    if (mode === 'adsense') {
      return buildAdsenseSandboxSrcDoc(
        publisherId || '',
        ad.adsenseSlotId || '',
        ad.adsenseFormat || 'rectangle',
        darkMode
      );
    }
    return '';
  }, [ad, mode, publisherId, darkMode]);

  if (!open || !file) return null;

  const progress =
    effectiveDuration > 0
      ? Math.round(((effectiveDuration - remaining) / effectiveDuration) * 100)
      : 100;
  const showAd = adsEnabled && isAdRenderable(ad, publisherId);
  const safeAdUrl = ad && validateSafeUrl(ad.targetUrl) ? ad.targetUrl : '#';
  const safeImageUrl = ad?.imageUrl && validateSafeUrl(ad.imageUrl, true) ? ad.imageUrl : '';
  const safeEmbedUrl = ad?.embedUrl && validateSafeUrl(ad.embedUrl) ? ad.embedUrl : '';
  const canClickDownload = started || remaining <= 0 || skipAllowed;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="download-modal-title"
    >
      <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#131D21] p-6 shadow-2xl border border-slate-200 dark:border-slate-800 animate-slide-up-soft">
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
              {started ? 'Download Ready' : 'Preparing Download Link'}
            </p>
            <h2
              id="download-modal-title"
              className="text-lg font-bold text-slate-900 dark:text-white mt-0.5 line-clamp-1"
            >
              {file.title}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              {file.format} · {file.sizeLabel} · v{file.version}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close download modal"
            className="h-9 w-9 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {showAd && ad && (
          <div className="rounded-2xl bg-[#F4FAF8] dark:bg-[#0B1215] border border-emerald-200/70 dark:border-emerald-900/40 p-3.5 sm:p-4 mb-5">
            {!ad.hideLabel && (
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-2">
                {ad.sponsorName || ad.network || 'Featured Sponsor'} · Advertisement
              </p>
            )}

            {mode === 'html_code' || mode === 'adsense' ? (
              <iframe
                title={`Interstitial Ad: ${ad.name}`}
                srcDoc={sandboxSrcDoc}
                sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-forms allow-top-navigation-by-user-activation"
                referrerPolicy="no-referrer"
                className="w-full rounded-xl border-0 bg-transparent block"
                style={{ height: `${heightPx}px` }}
              />
            ) : mode === 'iframe_url' && safeEmbedUrl ? (
              <iframe
                title={`Interstitial Ad: ${ad.name}`}
                src={safeEmbedUrl}
                sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-forms allow-top-navigation-by-user-activation"
                referrerPolicy="no-referrer"
                className="w-full rounded-xl border-0 bg-transparent block"
                style={{ height: `${heightPx}px` }}
              />
            ) : mode === 'image_banner' && safeImageUrl ? (
              <a
                href={safeAdUrl}
                target="_blank"
                rel="noopener noreferrer sponsored"
                onClick={() => onAdClick?.(ad)}
                className="block w-full overflow-hidden rounded-xl"
              >
                <img
                  src={safeImageUrl}
                  alt={ad.headline || ad.name}
                  referrerPolicy="no-referrer"
                  className="w-full rounded-xl object-cover bg-slate-200 dark:bg-slate-800"
                  style={{ maxHeight: `${heightPx}px` }}
                />
              </a>
            ) : (
              <>
                {safeImageUrl && (
                  <img
                    src={safeImageUrl}
                    alt={ad.headline}
                    referrerPolicy="no-referrer"
                    className="w-full h-32 rounded-xl object-cover mb-3 bg-slate-200 dark:bg-slate-800"
                  />
                )}
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {ad.headline}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                  {ad.body}
                </p>
                <a
                  href={safeAdUrl}
                  target="_blank"
                  rel="noopener noreferrer sponsored"
                  onClick={() => onAdClick?.(ad)}
                  className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                >
                  <span>{ad.ctaText || 'Visit Sponsor'}</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </>
            )}
          </div>
        )}

        <div className="mb-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-300 mb-2 tabular-nums">
            <span>
              {remaining > 0
                ? `Your download will start automatically in ${remaining}s...`
                : 'Download started! Tap below if it did not begin.'}
            </span>
            <span>{progress}%</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className="h-full bg-emerald-500 transition-[width] duration-700 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            disabled={!canClickDownload}
            onClick={() => {
              setRemaining(0);
              setStarted(true);
              onConfirmDownload(file);
            }}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            {started ? <CheckCircle2 className="h-4 w-4" /> : <Download className="h-4 w-4" />}
            <span>
              {started
                ? 'Download Again'
                : remaining > 0
                ? skipAllowed
                  ? `Skip & Download (${remaining}s)`
                  : `Please wait (${remaining}s)`
                : 'Start Download'}
            </span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-2xl border border-slate-200 dark:border-slate-700 px-5 py-3 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
