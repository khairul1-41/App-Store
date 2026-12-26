import { useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, X } from 'lucide-react';
import type { AdUnit } from '../types';
import { validateSafeUrl } from '../utils/fileHelpers';
import {
  buildAdSandboxSrcDoc,
  buildAdsenseSandboxSrcDoc,
  clampAdHeight,
  getDeviceVisibilityClass,
  isAdRenderable,
  resolveAdDisplayMode,
} from '../utils/adHelpers';

export function AdBanner({
  ad,
  enabled,
  publisherId,
  darkMode = false,
  compact = false,
  sticky = false,
  onImpression,
  onAdClick,
}: {
  ad?: AdUnit;
  enabled: boolean;
  publisherId?: string;
  darkMode?: boolean;
  compact?: boolean;
  sticky?: boolean;
  onImpression?: (ad: AdUnit) => void;
  onAdClick?: (ad: AdUnit) => void;
}) {
  const [dismissed, setDismissed] = useState(false);
  const trackedRef = useRef<string | null>(null);

  const canRender = Boolean(enabled && ad && !dismissed && isAdRenderable(ad, publisherId));

  useEffect(() => {
    if (!canRender || !ad || !onImpression) return;
    if (trackedRef.current === ad.id) return;
    trackedRef.current = ad.id;
    onImpression(ad);
  }, [canRender, ad, onImpression]);

  const mode = ad ? resolveAdDisplayMode(ad) : 'sponsored';
  const heightPx = clampAdHeight(ad?.codeHeight, sticky ? 72 : compact ? 90 : 120);

  const sandboxSrcDoc = useMemo(() => {
    if (!ad) return '';
    if (mode === 'html_code') {
      return buildAdSandboxSrcDoc(ad.adCode || '', darkMode);
    }
    if (mode === 'adsense') {
      return buildAdsenseSandboxSrcDoc(
        publisherId || '',
        ad.adsenseSlotId || '',
        ad.adsenseFormat || 'auto',
        darkMode
      );
    }
    return '';
  }, [ad, mode, publisherId, darkMode]);

  if (!enabled || !ad || dismissed || !isAdRenderable(ad, publisherId)) return null;

  const deviceClass = getDeviceVisibilityClass(ad.deviceTarget);
  const safeHref = validateSafeUrl(ad.targetUrl) ? ad.targetUrl : '#';
  const safeEmbedUrl = ad.embedUrl && validateSafeUrl(ad.embedUrl) ? ad.embedUrl : '';
  const safeImageUrl = ad.imageUrl && validateSafeUrl(ad.imageUrl, true) ? ad.imageUrl : '';
  const canDismiss = Boolean(ad.dismissible || sticky);

  const wrapperClass = sticky
    ? `${deviceClass} fixed bottom-3 left-3 right-16 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:w-[min(760px,calc(100vw-140px))] z-30 shadow-2xl`
    : deviceClass;

  return (
    <aside
      aria-label={`Advertisement: ${ad.name}`}
      className={`${wrapperClass} relative rounded-2xl border border-emerald-200/70 dark:border-emerald-900/50 bg-white/95 dark:bg-[#131D21]/95 backdrop-blur-sm ${
        mode === 'image_banner' || mode === 'html_code' || mode === 'iframe_url' || mode === 'adsense'
          ? 'p-2 sm:p-2.5'
          : compact || sticky
          ? 'p-3 sm:p-3.5'
          : 'p-3.5 sm:p-5'
      }`}
    >
      {canDismiss && (
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Close advertisement"
          className="absolute -top-2.5 -right-2.5 z-10 h-6 w-6 rounded-full bg-slate-900 dark:bg-slate-700 text-white shadow flex items-center justify-center hover:bg-slate-700 cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}

      {!ad.hideLabel && (mode === 'image_banner' || mode === 'html_code' || mode === 'iframe_url' || mode === 'adsense') && (
        <p className="text-[10px] font-medium text-slate-400 dark:text-slate-500 mb-1 px-1">
          {ad.sponsorName || ad.network || 'Sponsored'} · Ad
        </p>
      )}

      {mode === 'html_code' || mode === 'adsense' ? (
        <iframe
          title={`Ad: ${ad.name}`}
          srcDoc={sandboxSrcDoc}
          sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-forms allow-top-navigation-by-user-activation"
          loading="lazy"
          referrerPolicy="no-referrer"
          className="w-full rounded-xl border-0 bg-transparent block"
          style={{ height: `${heightPx}px` }}
        />
      ) : mode === 'iframe_url' && safeEmbedUrl ? (
        <iframe
          title={`Ad: ${ad.name}`}
          src={safeEmbedUrl}
          sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-forms allow-top-navigation-by-user-activation"
          loading="lazy"
          referrerPolicy="no-referrer"
          className="w-full rounded-xl border-0 bg-transparent block"
          style={{ height: `${heightPx}px` }}
        />
      ) : mode === 'image_banner' && safeImageUrl ? (
        <a
          href={safeHref}
          target="_blank"
          rel="noopener noreferrer sponsored"
          onClick={() => onAdClick?.(ad)}
          className="block w-full overflow-hidden rounded-xl"
        >
          <img
            src={safeImageUrl}
            alt={ad.headline || ad.name}
            referrerPolicy="no-referrer"
            className="w-full object-cover rounded-xl bg-slate-100 dark:bg-slate-800"
            style={{ maxHeight: `${heightPx}px` }}
          />
        </a>
      ) : (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            {safeImageUrl && (
              <img
                src={safeImageUrl}
                alt={ad.headline}
                referrerPolicy="no-referrer"
                className={`${sticky ? 'h-10 w-14' : 'h-14 w-20'} rounded-xl object-cover shrink-0 bg-slate-100 dark:bg-slate-800`}
              />
            )}
            <div className="min-w-0">
              {!ad.hideLabel && (
                <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 mb-0.5">
                  {ad.sponsorName || ad.network || 'Sponsored'} · Ad
                </p>
              )}
              <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                {ad.headline}
              </p>
              {ad.body && !sticky && (
                <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 mt-0.5">
                  {ad.body}
                </p>
              )}
            </div>
          </div>

          <a
            href={safeHref}
            target="_blank"
            rel="noopener noreferrer sponsored"
            onClick={() => onAdClick?.(ad)}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 px-4 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition-colors whitespace-nowrap shrink-0"
          >
            <span>{ad.ctaText || 'Learn More'}</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      )}
    </aside>
  );
}
