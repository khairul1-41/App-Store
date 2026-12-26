import { useState } from 'react';
import {
  Bookmark,
  ChevronRight,
  Clock,
  FileText,
  Globe,
  Info,
  Mail,
  MessageSquarePlus,
  Scale,
  Search,
  Shield,
  X,
} from 'lucide-react';
import type { Category, DownloadFile, InfoDocType, Language } from '../types';
import { t } from '../utils/i18n';
import { BrandLogo } from './BrandLogo';
import { CATEGORY_THEME, CategoryIcon } from './FileArtwork';
import { PWAInstallButton } from './PWAWidgets';

export function CategoryDrawer({
  open,
  siteName,
  mainLogoUrl,
  subLogoUrl,
  categories,
  bookmarkedFiles = [],
  recentFiles = [],
  language = 'en',
  selectedCategoryId,
  onClose,
  onSelectCategory,
  onSelectFile,
  onSearchSubmit,
  onToggleLanguage,
  onOpenRequestFile,
  onOpenContactForm,
  onOpenInfo,
}: {
  open: boolean;
  siteName: string;
  mainLogoUrl?: string;
  subLogoUrl?: string;
  categories: Category[];
  bookmarkedFiles?: DownloadFile[];
  recentFiles?: DownloadFile[];
  language?: Language;
  selectedCategoryId: string | null;
  onClose: () => void;
  onSelectCategory: (catId: string | null) => void;
  onSelectFile?: (fileId: string) => void;
  onSearchSubmit: (query: string) => void;
  onToggleLanguage?: () => void;
  onOpenRequestFile?: () => void;
  onOpenContactForm?: (kind: 'contact' | 'dmca') => void;
  onOpenInfo: (doc: Exclude<InfoDocType, null>) => void;
}) {
  const [query, setQuery] = useState('');

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex" role="dialog" aria-modal="true" aria-label="Navigation menu">
      <div
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 flex h-full w-[88vw] max-w-[360px] flex-col bg-white dark:bg-[#111A1E] shadow-2xl animate-slide-in-left overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={() => {
              onSelectCategory(null);
              onClose();
            }}
            className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-slate-900 dark:text-white cursor-pointer"
          >
            <BrandLogo
              siteName={siteName}
              mainLogoUrl={mainLogoUrl}
              subLogoUrl={subLogoUrl}
              variant="drawer"
            />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="h-9 w-9 rounded-full bg-rose-500 text-white flex items-center justify-center hover:bg-rose-600 transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-6 flex-1">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSearchSubmit(query);
              onClose();
            }}
            className="relative"
          >
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t(language, 'searchPlaceholder')}
              aria-label="Search files from menu"
              className="w-full rounded-full bg-slate-100 dark:bg-slate-800/80 pl-4 pr-11 py-3 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <button
              type="submit"
              aria-label="Submit menu search"
              className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full flex items-center justify-center text-sky-600 dark:text-sky-400 hover:bg-slate-200/70 dark:hover:bg-slate-700 cursor-pointer"
            >
              <Search className="h-4 w-4" />
            </button>
          </form>

          {/* Language & PWA Install Quick Bar */}
          <div className="space-y-2.5">
            {onToggleLanguage && (
              <button
                type="button"
                onClick={onToggleLanguage}
                className="w-full flex items-center justify-between rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-emerald-400 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <Globe className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Language / ভাষা</span>
                </span>
                <span className="font-bold text-emerald-700 dark:text-emerald-300">
                  {language === 'en' ? 'EN → বাংলা' : 'বাংলা → EN'}
                </span>
              </button>
            )}
            <PWAInstallButton label={t(language, 'installApp')} />
          </div>

          <div>
            <p className="text-[11px] font-semibold tracking-wider text-slate-400 dark:text-slate-500 mb-3">
              {t(language, 'categories')}
            </p>
            <div className="grid grid-cols-2 gap-3">
              {categories.map((cat) => {
                const theme = CATEGORY_THEME[cat.color] || CATEGORY_THEME.emerald;
                const active = selectedCategoryId === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      onSelectCategory(cat.id);
                      onClose();
                    }}
                    className={`rounded-2xl ${theme.bg} ${theme.darkBg} p-4 flex flex-col items-center justify-center gap-2.5 text-center transition-transform active:scale-[0.98] cursor-pointer ${
                      active ? 'ring-2 ring-emerald-500' : ''
                    }`}
                  >
                    <span className={`${theme.text} flex items-center justify-center`}>
                      <CategoryIcon icon={cat.icon} className="h-6 w-6" />
                    </span>
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 leading-tight">
                      {cat.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Personal Library: Bookmarks & Recent Downloads */}
          {(bookmarkedFiles.length > 0 || recentFiles.length > 0) && (
            <div className="space-y-3">
              <p className="text-[11px] font-semibold tracking-wider text-slate-400 dark:text-slate-500">
                {t(language, 'myLibrary')}
              </p>
              {bookmarkedFiles.length > 0 && (
                <div className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 p-3 space-y-2">
                  <p className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
                    <Bookmark className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    {t(language, 'savedBookmarks')} ({bookmarkedFiles.length})
                  </p>
                  <div className="space-y-1">
                    {bookmarkedFiles.slice(0, 4).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => {
                          onSelectFile?.(f.id);
                          onClose();
                        }}
                        className="w-full text-left text-xs text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 truncate py-1 cursor-pointer"
                      >
                        • {f.title}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {recentFiles.length > 0 && (
                <div className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 p-3 space-y-2">
                  <p className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
                    <Clock className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                    {t(language, 'recentDownloads')} ({recentFiles.length})
                  </p>
                  <div className="space-y-1">
                    {recentFiles.slice(0, 4).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => {
                          onSelectFile?.(f.id);
                          onClose();
                        }}
                        className="w-full text-left text-xs text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 truncate py-1 cursor-pointer"
                      >
                        • {f.title}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <div>
            <p className="text-[11px] font-semibold tracking-wider text-slate-400 dark:text-slate-500 mb-2">
              {t(language, 'information')}
            </p>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-2xl border border-slate-100 dark:border-slate-800 overflow-hidden bg-slate-50/70 dark:bg-slate-900/40">
              {onOpenRequestFile && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenRequestFile();
                    onClose();
                  }}
                  className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-emerald-700 dark:text-emerald-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-3">
                    <MessageSquarePlus className="h-4 w-4" />
                    {t(language, 'requestFile')}
                  </span>
                  <ChevronRight className="h-4 w-4 opacity-70" />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onOpenInfo('about');
                  onClose();
                }}
                className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-3">
                  <Info className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                  {t(language, 'aboutUs')}
                </span>
                <ChevronRight className="h-4 w-4 text-slate-400" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onOpenContactForm) onOpenContactForm('contact');
                  else onOpenInfo('contact');
                  onClose();
                }}
                className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-3">
                  <Mail className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                  {t(language, 'contactUs')}
                </span>
                <ChevronRight className="h-4 w-4 text-slate-400" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenInfo('terms');
                  onClose();
                }}
                className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-3">
                  <FileText className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                  {t(language, 'terms')}
                </span>
                <ChevronRight className="h-4 w-4 text-slate-400" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenInfo('privacy');
                  onClose();
                }}
                className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-3">
                  <Shield className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  {t(language, 'privacy')}
                </span>
                <ChevronRight className="h-4 w-4 text-slate-400" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenInfo('dmca');
                  onClose();
                }}
                className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-3">
                  <Scale className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                  {t(language, 'dmca')}
                </span>
                <ChevronRight className="h-4 w-4 text-slate-400" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
