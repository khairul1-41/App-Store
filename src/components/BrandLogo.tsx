import { validateSafeUrl } from '../utils/fileHelpers';

export function BrandLogo({
  siteName,
  mainLogoUrl,
  subLogoUrl,
  variant = 'header',
}: {
  siteName: string;
  mainLogoUrl?: string;
  subLogoUrl?: string;
  variant?: 'header' | 'drawer' | 'footer';
}) {
  const hasMain = Boolean(mainLogoUrl?.trim() && validateSafeUrl(mainLogoUrl, true));
  const hasSub = Boolean(subLogoUrl?.trim() && validateSafeUrl(subLogoUrl, true));
  const initial = (siteName || 'P').trim().charAt(0).toUpperCase() || 'P';

  if (variant === 'footer') {
    return (
      <div className="inline-flex items-center gap-2.5">
        {hasSub ? (
          <img
            src={subLogoUrl}
            alt={`${siteName} icon`}
            referrerPolicy="no-referrer"
            className="h-8 w-8 rounded-lg object-cover bg-white/10 shrink-0"
          />
        ) : (
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500 text-white text-sm font-bold shrink-0">
            {initial}
          </span>
        )}
        <span className="text-base font-extrabold tracking-tight text-white">{siteName}</span>
      </div>
    );
  }

  if (hasMain) {
    return (
      <div className="flex items-center gap-2">
        <img
          src={mainLogoUrl}
          alt={siteName}
          referrerPolicy="no-referrer"
          className={`${variant === 'drawer' ? 'h-8 max-w-[160px]' : 'h-9 max-w-[175px]'} w-auto object-contain shrink-0`}
        />
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      {hasSub ? (
        <img
          src={subLogoUrl}
          alt={`${siteName} sub logo`}
          referrerPolicy="no-referrer"
          className="h-8 w-8 rounded-xl object-cover shrink-0 bg-emerald-50 dark:bg-emerald-950/40"
        />
      ) : (
        <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500 text-white text-sm font-bold shrink-0">
          {initial}
        </span>
      )}
      <span className="whitespace-nowrap">{siteName}</span>
    </div>
  );
}
