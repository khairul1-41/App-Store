import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  ChevronRight,
  ChevronsUp,
  Flame,
  Globe,
  Menu,
  Moon,
  Search,
  Sparkles,
  Sun,
} from 'lucide-react';
import { auth, testConnection } from './firebase';
import {
  DEFAULT_SETTINGS,
  DEFAULT_STATS,
  SEED_ACTIVITY_LOGS,
  SEED_ADS,
  SEED_CATEGORIES,
  SEED_FILES,
  SEED_NOTIFICATIONS,
  SEED_REVIEWS,
} from './data/seedData';
import {
  applyAdHeadToDocument,
  applySeoToDocument,
  deleteAdAdmin,
  deleteAdminMember,
  deleteBrokenReport,
  deleteCategoryAdmin,
  deleteContactMessage,
  deleteFileAdmin,
  deleteFileRequest,
  deleteNotificationAdmin,
  deleteReviewAdmin,
  fetchActivityLogs,
  fetchAdminMembers,
  fetchAds,
  fetchBrokenReports,
  fetchCategories,
  fetchContactMessages,
  fetchFileRequests,
  fetchFiles,
  fetchNotifications,
  fetchReviews,
  fetchSettings,
  fetchSiteStats,
  getAdminRole,
  incrementAdMetric,
  incrementFileMetric,
  incrementGlobalStat,
  recordActivityLog,
  restoreBackupJson,
  saveAdAdmin,
  saveAdminMember,
  saveCategoryAdmin,
  saveFileAdmin,
  saveNotificationAdmin,
  saveSettingsAdmin,
  signInAdminWithGoogle,
  signOutAdmin,
  submitBrokenReport,
  submitContactMessage,
  submitFileRequest,
  submitGuestReview,
  syncStarterCatalogToFirestore,
  triggerFileDownload,
  updateBrokenReportStatus,
  updateContactMessageStatus,
  updateFileRequestStatus,
} from './services/firestoreService';
import type {
  ActivityLog,
  AdminEmailRole,
  AdminMember,
  AdUnit,
  AppNotification,
  AppView,
  BrokenReport,
  CatalogSortKey,
  Category,
  ContactKind,
  ContactMessage,
  DownloadFile,
  FileRequest,
  InfoDocType,
  Language,
  Review,
  SiteSettings,
  SiteStats,
} from './types';
import {
  calculateAverageRating,
  formatCompactNumber,
  validateSafeUrl,
} from './utils/fileHelpers';
import { detectInitialLanguage, t } from './utils/i18n';
import {
  buildShareHash,
  extractAvailableFormats,
  filterAndSortFiles,
  loadBookmarkIds,
  loadRecentDownloadIds,
  parseShareHash,
  pushRecentDownloadId,
  toggleBookmarkId,
  validateBackupJson,
} from './utils/proHelpers';
import {
  clearAdminLockoutState,
  getConfiguredAdminRouteSlug,
  isAdminRouteHash,
  loadAdminLockoutState,
  nextLockoutAfterFailure,
  saveAdminLockoutState,
} from './utils/adminAccess';
import { AdBanner } from './components/AdBanner';
import { AdminPanel } from './components/AdminPanel';
import { BrandLogo } from './components/BrandLogo';
import { CategoryDrawer } from './components/CategoryDrawer';
import {
  AdBlockNotice,
  BrokenLinkModal,
  ContactDmcaModal,
  CookieConsentBanner,
  RequestFileModal,
} from './components/CommunityModals';
import { DownloadAdModal } from './components/DownloadAdModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { CATEGORY_THEME, CategoryIcon, FileAppIcon } from './components/FileArtwork';
import { FileDetailView } from './components/FileDetailView';
import { InfoModal } from './components/InfoModal';
import { OfflineIndicator, PWAInstallButton } from './components/PWAWidgets';
import { VisitPopup } from './components/VisitPopup';

const THEME_STORAGE_KEY = 'potobox_theme';
const LIKES_STORAGE_KEY = 'potobox_likes';
const LOCAL_VISITS_KEY = 'potobox_visits_local';
const ADMIN_ROUTE_SLUG = getConfiguredAdminRouteSlug();

function PortalApp() {
  const [view, setView] = useState<AppView>(() => {
    if (typeof window !== 'undefined' && isAdminRouteHash(window.location.hash, ADMIN_ROUTE_SLUG)) {
      return { name: 'admin' };
    }
    return { name: 'home' };
  });
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [infoDoc, setInfoDoc] = useState<InfoDocType>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const [selectedFormat, setSelectedFormat] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<CatalogSortKey>('latest');
  const [language, setLanguage] = useState<Language>(() => detectInitialLanguage(DEFAULT_SETTINGS.defaultLanguage));
  const [bookmarkIds, setBookmarkIds] = useState<string[]>(() => loadBookmarkIds());
  const [recentIds, setRecentIds] = useState<string[]>(() => loadRecentDownloadIds());
  const [brokenReportFile, setBrokenReportFile] = useState<DownloadFile | null>(null);
  const [requestModalOpen, setRequestModalOpen] = useState(false);
  const [contactModalState, setContactModalState] = useState<{ open: boolean; kind: ContactKind }>({
    open: false,
    kind: 'contact',
  });

  // Theme state synced with <html class="dark">
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem(THEME_STORAGE_KEY) === 'dark';
  });

  // Firebase Auth state
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminRole, setAdminRole] = useState<AdminEmailRole>('owner');
  const [authLoading, setAuthLoading] = useState(true);
  const [authDeniedMessage, setAuthDeniedMessage] = useState('');

  // Catalog & site data state (seeded immediately so guests experience instant first paint)
  const [categories, setCategories] = useState<Category[]>(SEED_CATEGORIES);
  const [files, setFiles] = useState<DownloadFile[]>(SEED_FILES);
  const [reviews, setReviews] = useState<Review[]>(SEED_REVIEWS);
  const [notifications, setNotifications] = useState<AppNotification[]>(SEED_NOTIFICATIONS);
  const [ads, setAds] = useState<AdUnit[]>(SEED_ADS);
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SETTINGS);
  const [stats, setStats] = useState<SiteStats>(DEFAULT_STATS);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>(SEED_ACTIVITY_LOGS);
  const [brokenReports, setBrokenReports] = useState<BrokenReport[]>([]);
  const [fileRequests, setFileRequests] = useState<FileRequest[]>([]);
  const [contactMessages, setContactMessages] = useState<ContactMessage[]>([]);
  const [adminMembers, setAdminMembers] = useState<AdminMember[]>([]);
  const [usingCloudData, setUsingCloudData] = useState(false);

  // Session blob URLs for freshly picked local admin files
  const sessionBlobsRef = useRef<Map<string, string>>(new Map());
  const visitRecordedRef = useRef(false);
  const hashInitializedRef = useRef(false);

  // UI interactions
  const [downloadFileTarget, setDownloadFileTarget] = useState<DownloadFile | null>(null);
  const [popupVisible, setPopupVisible] = useState(false);
  const [toastText, setToastText] = useState('');
  const [likedIds, setLikedIds] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      return JSON.parse(localStorage.getItem(LIKES_STORAGE_KEY) || '[]');
    } catch {
      return [];
    }
  });

  // Sync theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem(THEME_STORAGE_KEY, 'light');
    }
  }, [darkMode]);

  // Apply SEO tags & AdSense/verification meta tags dynamically whenever settings change
  // Force noindex/nofollow and neutral title while inside the private console route
  useEffect(() => {
    if (view.name === 'admin') {
      document.title = 'Console';
      let robotsMeta = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
      if (!robotsMeta) {
        robotsMeta = document.createElement('meta');
        robotsMeta.name = 'robots';
        document.head.appendChild(robotsMeta);
      }
      robotsMeta.content = 'noindex, nofollow';
      return;
    }
    applySeoToDocument(settings);
    applyAdHeadToDocument(settings);
  }, [settings, view.name]);

  // Firebase Auth listener with verified-email check and automatic unauthorized sign-out + lockout
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setAuthUser(u);
      if (u) {
        const role = await getAdminRole(u.email, u.uid, u.emailVerified);
        const adminOk = role !== null;
        if (!adminOk) {
          setIsAdmin(false);
          saveAdminLockoutState(nextLockoutAfterFailure(loadAdminLockoutState()));
          setAuthDeniedMessage('Access denied. This account is not authorized.');
          void signOutAdmin();
          setAuthLoading(false);
          return;
        }
        clearAdminLockoutState();
        setAuthDeniedMessage('');
        setIsAdmin(true);
        setAdminRole(role);
        const [logsRes, brkRes, reqRes, msgRes, memRes] = await Promise.allSettled([
          fetchActivityLogs(),
          fetchBrokenReports(),
          fetchFileRequests(),
          fetchContactMessages(),
          fetchAdminMembers(),
        ]);
        if (logsRes.status === 'fulfilled' && logsRes.value.length > 0) setActivityLogs(logsRes.value);
        if (brkRes.status === 'fulfilled') setBrokenReports(brkRes.value);
        if (reqRes.status === 'fulfilled') setFileRequests(reqRes.value);
        if (msgRes.status === 'fulfilled') setContactMessages(msgRes.value);
        if (memRes.status === 'fulfilled') setAdminMembers(memRes.value);
      } else {
        setIsAdmin(false);
      }
      setAuthLoading(false);
    });
    return unsub;
  }, []);

  // Load Firestore data and increment visit count on mount / refresh
  useEffect(() => {
    let active = true;
    (async () => {
      await testConnection();

      // Load public collections gracefully; fall back cleanly to starter catalog if Firestore is empty
      const [catsRes, filesRes, revsRes, notifsRes, adsRes, settingsRes, statsRes] =
        await Promise.allSettled([
          fetchCategories(),
          fetchFiles(),
          fetchReviews(),
          fetchNotifications(),
          fetchAds(),
          fetchSettings(),
          fetchSiteStats(),
        ]);

      if (!active) return;

      let foundCloud = false;
      if (catsRes.status === 'fulfilled' && catsRes.value.length > 0) {
        setCategories(catsRes.value);
        foundCloud = true;
      }
      if (filesRes.status === 'fulfilled' && filesRes.value.length > 0) {
        setFiles(filesRes.value);
        foundCloud = true;
      }
      if (revsRes.status === 'fulfilled' && revsRes.value.length > 0) {
        setReviews(revsRes.value);
      }
      if (notifsRes.status === 'fulfilled' && notifsRes.value.length > 0) {
        setNotifications(notifsRes.value);
      }
      if (adsRes.status === 'fulfilled' && adsRes.value.length > 0) {
        setAds(adsRes.value);
      }
      if (settingsRes.status === 'fulfilled' && settingsRes.value) {
        setSettings(settingsRes.value);
      }
      if (statsRes.status === 'fulfilled' && statsRes.value) {
        const fileDownloadsSum =
          filesRes.status === 'fulfilled' && filesRes.value.length > 0
            ? filesRes.value.reduce((acc, f) => acc + f.downloads, 0)
            : SEED_FILES.reduce((acc, f) => acc + f.downloads, 0);
        const fileViewsSum =
          filesRes.status === 'fulfilled' && filesRes.value.length > 0
            ? filesRes.value.reduce((acc, f) => acc + f.views, 0)
            : SEED_FILES.reduce((acc, f) => acc + f.views, 0);
        setStats({
          ...statsRes.value,
          totalDownloads: Math.max(statsRes.value.totalDownloads, fileDownloadsSum),
          totalViews: Math.max(statsRes.value.totalViews, fileViewsSum),
        });
      }
      setUsingCloudData(foundCloud);

      // Increment visit count once per public page load / refresh (never on hidden console route)
      const landedOnAdmin = isAdminRouteHash(window.location.hash, ADMIN_ROUTE_SLUG);
      if (!visitRecordedRef.current && !landedOnAdmin) {
        visitRecordedRef.current = true;
        const localVisits = Number(localStorage.getItem(LOCAL_VISITS_KEY) || '0') + 1;
        localStorage.setItem(LOCAL_VISITS_KEY, String(localVisits));
        setStats((prev) => ({
          ...prev,
          totalVisits: Math.max(prev.totalVisits + 1, DEFAULT_STATS.totalVisits + localVisits),
        }));
        void incrementGlobalStat('totalVisits');
        void recordActivityLog('visit', 'home', 'Home Portal');

        const allowPopup =
          settingsRes.status === 'fulfilled' && settingsRes.value
            ? settingsRes.value.enableVisitPopup
            : DEFAULT_SETTINGS.enableVisitPopup;
        if (allowPopup) {
          setPopupVisible(true);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastText(msg);
    window.setTimeout(() => setToastText(''), 2800);
  }, []);

  const toggleLanguage = useCallback(() => {
    setLanguage((prev) => {
      const next: Language = prev === 'en' ? 'bn' : 'en';
      try {
        window.localStorage.setItem('potobox_lang', next);
      } catch {
        // ignore storage error
      }
      return next;
    });
  }, []);

  // Resolve initial clean shareable hash deep-link (#file-slug / #category-slug) or secret console route
  useEffect(() => {
    if (hashInitializedRef.current || files.length === 0) return;
    if (isAdminRouteHash(window.location.hash, ADMIN_ROUTE_SLUG)) {
      setView({ name: 'admin' });
      hashInitializedRef.current = true;
      return;
    }
    const parsed = parseShareHash(window.location.hash, files, categories);
    if (parsed.kind === 'file' && parsed.id) {
      setView({ name: 'detail', fileId: parsed.id });
    } else if (parsed.kind === 'category' && parsed.id) {
      setView({ name: 'category', categoryId: parsed.id });
    }
    hashInitializedRef.current = true;
  }, [files, categories]);

  // Listen for direct navigation to the secret console hash route or public deep-links
  useEffect(() => {
    const onHashChange = () => {
      if (isAdminRouteHash(window.location.hash, ADMIN_ROUTE_SLUG)) {
        setView({ name: 'admin' });
        return;
      }
      const parsed = parseShareHash(window.location.hash, files, categories);
      if (parsed.kind === 'file' && parsed.id) {
        setView({ name: 'detail', fileId: parsed.id });
      } else if (parsed.kind === 'category' && parsed.id) {
        setView({ name: 'category', categoryId: parsed.id });
      } else if (view.name === 'admin') {
        setView({ name: 'home' });
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [files, categories, view.name]);

  // Keep shareable hash URL & document title synced with current view
  useEffect(() => {
    if (!hashInitializedRef.current) return;
    if (view.name === 'admin') {
      return;
    }
    if (view.name === 'detail') {
      const f = files.find((item) => item.id === view.fileId);
      if (f) {
        window.history.replaceState(null, '', buildShareHash('file', f.slug));
        document.title = `${f.title} – ${settings.siteName}`;
      }
    } else if (view.name === 'category') {
      const c = categories.find((item) => item.id === view.categoryId);
      if (c) {
        window.history.replaceState(null, '', buildShareHash('category', c.slug));
        document.title = `${c.name} – ${settings.siteName}`;
      }
    } else if (view.name === 'home') {
      if (window.location.hash) {
        window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
      }
      document.title = settings.seoTitle || settings.siteName;
    }
  }, [view, files, categories, settings.siteName, settings.seoTitle]);

  const activePopupNotification = useMemo(() => {
    return (
      notifications.find((n) => n.active && n.showAsPopup) ||
      notifications.find((n) => n.active) ||
      null
    );
  }, [notifications]);

  const getAd = useCallback(
    (placement: AdUnit['placement']) => ads.find((a) => a.placement === placement && a.active),
    [ads]
  );

  const handleAdImpression = useCallback((ad: AdUnit) => {
    setAds((prev) => prev.map((a) => (a.id === ad.id ? { ...a, impressions: (a.impressions || 0) + 1 } : a)));
    void incrementAdMetric(ad.id, 'impressions');
  }, []);

  const handleAdClick = useCallback((ad: AdUnit) => {
    setAds((prev) => prev.map((a) => (a.id === ad.id ? { ...a, clicks: (a.clicks || 0) + 1 } : a)));
    void incrementAdMetric(ad.id, 'clicks');
  }, []);

  const availableFormats = useMemo(() => extractAvailableFormats(files), [files]);

  const recommendedFiles = useMemo(() => files.filter((f) => f.featured), [files]);
  const popularFiles = useMemo(
    () => filterAndSortFiles(files, { format: selectedFormat, sort: sortBy }).slice(0, 10),
    [files, selectedFormat, sortBy]
  );

  const searchResults = useMemo(() => {
    if (!activeSearch.trim()) return [];
    return filterAndSortFiles(files, { search: activeSearch, format: selectedFormat, sort: sortBy });
  }, [files, activeSearch, selectedFormat, sortBy]);

  const bookmarkedFiles = useMemo(
    () => bookmarkIds.map((id) => files.find((f) => f.id === id)).filter((x): x is DownloadFile => Boolean(x)),
    [bookmarkIds, files]
  );
  const recentFiles = useMemo(
    () => recentIds.map((id) => files.find((f) => f.id === id)).filter((x): x is DownloadFile => Boolean(x)),
    [recentIds, files]
  );

  const selectedFile = useMemo(() => {
    if (view.name !== 'detail') return null;
    return files.find((f) => f.id === view.fileId) || null;
  }, [view, files]);

  const selectedCategory = useMemo(() => {
    if (view.name !== 'category') return null;
    return categories.find((c) => c.id === view.categoryId) || null;
  }, [view, categories]);

  const openFileDetail = useCallback((fileId: string) => {
    setView({ name: 'detail', fileId });
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setFiles((prev) => prev.map((f) => (f.id === fileId ? { ...f, views: f.views + 1 } : f)));
    setStats((prev) => ({ ...prev, totalViews: prev.totalViews + 1 }));
    void incrementFileMetric(fileId, 'views');
    void incrementGlobalStat('totalViews');
    const target = files.find((f) => f.id === fileId);
    void recordActivityLog('view_file', fileId, target?.title || fileId);
  }, [files]);

  const handleConfirmDownload = useCallback((file: DownloadFile) => {
    const blobUrl = sessionBlobsRef.current.get(file.id);
    triggerFileDownload(file, blobUrl);
    setRecentIds((prev) => pushRecentDownloadId(prev, file.id));
    setFiles((prev) => prev.map((f) => (f.id === file.id ? { ...f, downloads: f.downloads + 1 } : f)));
    setStats((prev) => ({ ...prev, totalDownloads: prev.totalDownloads + 1 }));
    void incrementFileMetric(file.id, 'downloads');
    void incrementGlobalStat('totalDownloads');
    void recordActivityLog('download', file.id, file.title);
    showToast(`Downloading ${file.fileName || file.title}...`);
  }, [showToast]);

  const handleToggleBookmark = useCallback((file: DownloadFile) => {
    setBookmarkIds((prev) => {
      const next = toggleBookmarkId(prev, file.id);
      showToast(next.includes(file.id) ? 'Saved to bookmarks.' : 'Removed from bookmarks.');
      return next;
    });
  }, [showToast]);

  const handleLikeFile = useCallback((file: DownloadFile) => {
    if (likedIds.includes(file.id)) return;
    const nextLikes = [...likedIds, file.id];
    setLikedIds(nextLikes);
    localStorage.setItem(LIKES_STORAGE_KEY, JSON.stringify(nextLikes));
    setFiles((prev) => prev.map((f) => (f.id === file.id ? { ...f, likes: f.likes + 1 } : f)));
    void incrementFileMetric(file.id, 'likes');
    void recordActivityLog('like', file.id, file.title);
  }, [likedIds]);

  const handleShareFile = useCallback(async (file: DownloadFile) => {
    const shareUrl = `${window.location.origin}${window.location.pathname}${buildShareHash('file', file.slug)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast(t(language, 'linkCopied'));
    } catch {
      showToast('Share link ready in address bar.');
    }
  }, [showToast, language]);

  const handleSubmitReview = useCallback(
    async (file: DownloadFile, authorName: string, rating: number, comment: string) => {
      if (usingCloudData) {
        const created = await submitGuestReview(file.id, authorName, rating, comment, file.title);
        setReviews((prev) => [created, ...prev]);
      } else {
        setReviews((prev) => [
          {
            id: `local-${Date.now()}`,
            fileId: file.id,
            authorName,
            rating,
            comment,
            createdAtMs: Date.now(),
          },
          ...prev,
        ]);
      }
      setFiles((prev) =>
        prev.map((f) =>
          f.id === file.id
            ? { ...f, ratingSum: f.ratingSum + rating, ratingCount: f.ratingCount + 1 }
            : f
        )
      );
      setStats((prev) => ({ ...prev, totalReviews: prev.totalReviews + 1 }));
    },
    [usingCloudData]
  );

  const handleRefreshCloud = useCallback(async () => {
    const [catsRes, filesRes, revsRes, notifsRes, adsRes, settingsRes, statsRes] =
      await Promise.allSettled([
        fetchCategories(),
        fetchFiles(),
        fetchReviews(),
        fetchNotifications(),
        fetchAds(),
        fetchSettings(),
        fetchSiteStats(),
      ]);
    if (catsRes.status === 'fulfilled' && catsRes.value.length > 0) setCategories(catsRes.value);
    if (filesRes.status === 'fulfilled' && filesRes.value.length > 0) setFiles(filesRes.value);
    if (revsRes.status === 'fulfilled') setReviews(revsRes.value);
    if (notifsRes.status === 'fulfilled') setNotifications(notifsRes.value);
    if (adsRes.status === 'fulfilled') setAds(adsRes.value);
    if (settingsRes.status === 'fulfilled' && settingsRes.value) setSettings(settingsRes.value);
    if (statsRes.status === 'fulfilled' && statsRes.value) setStats(statsRes.value);
    if (isAdmin) {
      const [logsRes, brkRes, reqRes, msgRes, memRes] = await Promise.allSettled([
        fetchActivityLogs(),
        fetchBrokenReports(),
        fetchFileRequests(),
        fetchContactMessages(),
        fetchAdminMembers(),
      ]);
      if (logsRes.status === 'fulfilled') setActivityLogs(logsRes.value);
      if (brkRes.status === 'fulfilled') setBrokenReports(brkRes.value);
      if (reqRes.status === 'fulfilled') setFileRequests(reqRes.value);
      if (msgRes.status === 'fulfilled') setContactMessages(msgRes.value);
      if (memRes.status === 'fulfilled') setAdminMembers(memRes.value);
    }
  }, [isAdmin]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveSearch(searchQuery.trim());
    setView({ name: 'home' });
    if (searchQuery.trim()) {
      void recordActivityLog('search', 'search', searchQuery.trim());
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F4FAF8] dark:bg-[#0B1215] text-slate-900 dark:text-slate-100 transition-colors">
      {/* Top Bar Contract: Single row, 3 balanced zones */}
      <header className="sticky top-0 z-30 h-16 bg-white/90 dark:bg-[#10191D]/90 backdrop-blur-md border-b border-slate-100 dark:border-slate-800/80">
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-4 sm:gap-8 px-4 sm:px-6">
          {/* Zone 1: Menu (mobile/drawer) + Brand Wordmark */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open category menu"
              className="h-10 w-10 rounded-full border border-emerald-200 dark:border-emerald-900 bg-white dark:bg-[#131D21] text-emerald-600 dark:text-emerald-400 flex items-center justify-center hover:bg-emerald-50 dark:hover:bg-emerald-950/50 transition-colors cursor-pointer shrink-0"
            >
              <Menu className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setView({ name: 'home' });
                setActiveSearch('');
                setSearchQuery('');
              }}
              className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BrandLogo
                siteName={settings.siteName}
                mainLogoUrl={settings.mainLogoUrl}
                subLogoUrl={settings.subLogoUrl}
                variant="header"
              />
            </button>
          </div>

          {/* Zone 2: Concise single-line desktop nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-slate-600 dark:text-slate-300">
            <button
              type="button"
              onClick={() => {
                setView({ name: 'home' });
                setActiveSearch('');
                setSearchQuery('');
              }}
              className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Categories
            </button>
            <button
              type="button"
              onClick={() => {
                setView({ name: 'home' });
                setActiveSearch('');
                window.setTimeout(() => {
                  document.getElementById('popular-section')?.scrollIntoView({ behavior: 'smooth' });
                }, 60);
              }}
              className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Popular
            </button>
            <button
              type="button"
              onClick={() => setInfoDoc('terms')}
              className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Help
            </button>
          </nav>

          {/* Zone 3: Language, Compact PWA Install & Admin Action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleLanguage}
              aria-label="Switch language between English and Bengali"
              className="hidden sm:inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131D21] px-2.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-emerald-400 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Globe className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>{language === 'en' ? 'বাংলা' : 'EN'}</span>
            </button>
            <div className="hidden lg:block">
              <PWAInstallButton label={t(language, 'installApp')} compact />
            </div>
            {view.name === 'admin' && (
              <button
                type="button"
                onClick={() => {
                  window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
                  setView({ name: 'home' });
                }}
                className="rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Back to Site
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Optional Maintenance Notice */}
      {settings.maintenanceMode && view.name !== 'admin' && (
        <div className="bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200 dark:border-amber-900 px-4 py-2.5 text-center text-xs font-medium text-amber-800 dark:text-amber-200">
          Scheduled maintenance notice: new uploads may take a moment to appear.
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1">
        {view.name === 'admin' ? (
          <AdminPanel
            user={authUser}
            isAdmin={isAdmin}
            adminRole={adminRole}
            authLoading={authLoading}
            authDeniedMessage={authDeniedMessage}
            onSignIn={async () => {
              setAuthDeniedMessage('');
              await signInAdminWithGoogle();
            }}
            onSignOut={async () => {
              await signOutAdmin();
              window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
              setView({ name: 'home' });
            }}
            onBackHome={() => {
              window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
              setView({ name: 'home' });
            }}
            files={files}
            categories={categories}
            reviews={reviews}
            notifications={notifications}
            ads={ads}
            settings={settings}
            stats={stats}
            activityLogs={activityLogs}
            brokenReports={brokenReports}
            fileRequests={fileRequests}
            contactMessages={contactMessages}
            adminMembers={adminMembers}
            usingCloudData={usingCloudData}
            onSyncStarterCatalog={async () => {
              if (!authUser) return;
              await syncStarterCatalogToFirestore(authUser.uid);
              setUsingCloudData(true);
              await handleRefreshCloud();
            }}
            onSaveFile={async (data, isNew, autoNotify, sessionBlob) => {
              if (sessionBlob) {
                sessionBlobsRef.current.set(sessionBlob.id, sessionBlob.url);
              }
              await saveFileAdmin(data, isNew, autoNotify);
              setUsingCloudData(true);
              await handleRefreshCloud();
            }}
            onDeleteFile={async (fileId, title) => {
              await deleteFileAdmin(fileId, title);
              await handleRefreshCloud();
            }}
            onSaveCategory={async (cat, isNew) => {
              await saveCategoryAdmin(cat, isNew);
              setUsingCloudData(true);
              await handleRefreshCloud();
            }}
            onDeleteCategory={async (catId) => {
              await deleteCategoryAdmin(catId);
              await handleRefreshCloud();
            }}
            onSaveNotification={async (notif, isNew) => {
              await saveNotificationAdmin(notif, isNew);
              setUsingCloudData(true);
              await handleRefreshCloud();
            }}
            onDeleteNotification={async (notifId) => {
              await deleteNotificationAdmin(notifId);
              await handleRefreshCloud();
            }}
            onSaveAd={async (ad) => {
              await saveAdAdmin(ad);
              setUsingCloudData(true);
              await handleRefreshCloud();
            }}
            onDeleteAd={async (adId) => {
              await deleteAdAdmin(adId);
              await handleRefreshCloud();
            }}
            onDeleteReview={async (revId) => {
              await deleteReviewAdmin(revId);
              await handleRefreshCloud();
            }}
            onSaveSettings={async (next) => {
              await saveSettingsAdmin(next);
              setSettings(next);
              setUsingCloudData(true);
            }}
            onResolveReport={async (id, status) => {
              await updateBrokenReportStatus(id, status);
              setBrokenReports((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
            }}
            onDeleteReport={async (id) => {
              await deleteBrokenReport(id);
              setBrokenReports((prev) => prev.filter((r) => r.id !== id));
            }}
            onUpdateRequestStatus={async (id, status) => {
              await updateFileRequestStatus(id, status);
              setFileRequests((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
            }}
            onDeleteRequest={async (id) => {
              await deleteFileRequest(id);
              setFileRequests((prev) => prev.filter((r) => r.id !== id));
            }}
            onResolveMessage={async (id, status) => {
              await updateContactMessageStatus(id, status);
              setContactMessages((prev) => prev.map((m) => (m.id === id ? { ...m, status } : m)));
            }}
            onDeleteMessage={async (id) => {
              await deleteContactMessage(id);
              setContactMessages((prev) => prev.filter((m) => m.id !== id));
            }}
            onAddAdminMember={async (uid, email, role) => {
              await saveAdminMember(uid, email, role);
              setAdminMembers(await fetchAdminMembers());
            }}
            onDeleteAdminMember={async (uid) => {
              await deleteAdminMember(uid);
              setAdminMembers((prev) => prev.filter((m) => m.id !== uid));
            }}
            onRestoreBackup={async (jsonText) => {
              if (!authUser) return;
              const check = validateBackupJson(jsonText);
              if (!check.valid || !check.payload) throw new Error(check.error || 'Invalid backup');
              await restoreBackupJson(check.payload, authUser.uid);
              setUsingCloudData(true);
              await handleRefreshCloud();
            }}
          />
        ) : view.name === 'detail' && selectedFile ? (
          <FileDetailView
            file={selectedFile}
            reviews={reviews}
            relatedFiles={files.filter((f) => f.categoryId === selectedFile.categoryId && f.id !== selectedFile.id)}
            recommendedFiles={recommendedFiles.filter((f) => f.id !== selectedFile.id)}
            inlineAd={getAd('file_detail_inline')}
            adsEnabled={settings.enableAds}
            adsensePublisherId={settings.adsensePublisherId}
            darkMode={darkMode}
            liked={likedIds.includes(selectedFile.id)}
            bookmarked={bookmarkIds.includes(selectedFile.id)}
            onBack={() => setView({ name: 'home' })}
            onSelectCategory={(catId) => setView({ name: 'category', categoryId: catId })}
            onSelectFile={openFileDetail}
            onDownloadClick={(f) => setDownloadFileTarget(f)}
            onLike={handleLikeFile}
            onToggleBookmark={handleToggleBookmark}
            onReportBroken={(f) => setBrokenReportFile(f)}
            onShare={handleShareFile}
            onSubmitReview={handleSubmitReview}
            onAdImpression={handleAdImpression}
            onAdClick={handleAdClick}
          />
        ) : view.name === 'category' && selectedCategory ? (
          <main className="mx-auto max-w-7xl px-4 sm:px-6 py-6 space-y-6">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span
                  className={`h-11 w-11 rounded-2xl ${CATEGORY_THEME[selectedCategory.color]?.iconBg || 'bg-emerald-500'} text-white flex items-center justify-center`}
                >
                  <CategoryIcon icon={selectedCategory.icon} className="h-5 w-5" />
                </span>
                <div>
                  <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{selectedCategory.name}</h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {files.filter((f) => f.categoryId === selectedCategory.id).length} files ready to download
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setView({ name: 'home' })}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131D21] px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                All Categories
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
              {files
                .filter((f) => f.categoryId === selectedCategory.id)
                .map((file) => (
                  <FileGridCard key={file.id} file={file} onSelect={openFileDetail} />
                ))}
            </div>
          </main>
        ) : (
          <main className="mx-auto max-w-7xl px-4 sm:px-6 py-6 space-y-8">
            {/* Search Pill Bar */}
            <section className="mx-auto max-w-2xl">
              <form onSubmit={handleSearchSubmit} className="relative">
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    if (!e.target.value.trim()) setActiveSearch('');
                  }}
                  placeholder={t(language, 'searchPlaceholder')}
                  aria-label="Search files and apps"
                  className="w-full rounded-full bg-white dark:bg-[#131D21] border-2 border-emerald-400/70 dark:border-emerald-600/60 pl-5 pr-16 py-3.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 shadow-sm focus:outline-none focus:ring-4 focus:ring-emerald-500/15"
                />
                <button
                  type="submit"
                  aria-label="Search catalog"
                  className="absolute right-2 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Search className="h-4 w-4" />
                </button>
              </form>
              <p className="mt-2.5 text-center text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {formatCompactNumber(stats.totalVisits)} visits · {formatCompactNumber(stats.totalDownloads)} {t(language, 'downloads').toLowerCase()} · No login required
              </p>
              {/* Format Filter & Sort Controls */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {['ALL', ...availableFormats].map((fmt) => {
                    const active = selectedFormat === fmt;
                    return (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => setSelectedFormat(fmt)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                          active
                            ? 'bg-emerald-600 text-white'
                            : 'bg-white dark:bg-[#131D21] border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-emerald-400'
                        }`}
                      >
                        {fmt === 'ALL' ? t(language, 'allFormats') : fmt}
                      </button>
                    );
                  })}
                </div>
                <select
                  aria-label="Sort files"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as CatalogSortKey)}
                  className="rounded-lg bg-white dark:bg-[#131D21] border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <option value="latest">{t(language, 'latest')}</option>
                  <option value="popular">{t(language, 'popular')}</option>
                  <option value="rating">{t(language, 'topRated')}</option>
                  <option value="size">{t(language, 'smallest')}</option>
                </select>
              </div>
            </section>

            {/* Top Ad Slot */}
            <AdBanner
              ad={getAd('top_banner')}
              enabled={settings.enableAds}
              publisherId={settings.adsensePublisherId}
              darkMode={darkMode}
              onImpression={handleAdImpression}
              onAdClick={handleAdClick}
            />

            {/* Search Results View */}
            {activeSearch.trim() ? (
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <h1 className="text-xl font-bold text-slate-900 dark:text-white">
                    Results for "{activeSearch}" ({searchResults.length})
                  </h1>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSearch('');
                      setSearchQuery('');
                    }}
                    className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                  >
                    Clear Search
                  </button>
                </div>
                {searchResults.length === 0 ? (
                  <div className="rounded-3xl bg-white dark:bg-[#131D21] p-10 text-center border border-slate-100 dark:border-slate-800">
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      No matching files found. Try a different keyword or browse categories from the menu.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                    {searchResults.map((file) => (
                      <FileGridCard key={file.id} file={file} onSelect={openFileDetail} />
                    ))}
                  </div>
                )}
              </section>
            ) : (
              <>
                {/* Recommend Carousel */}
                {recommendedFiles.length > 0 && (
                  <section className="space-y-3.5">
                    <div className="flex items-center gap-2.5">
                      <span className="h-9 w-9 rounded-full bg-emerald-500 text-white flex items-center justify-center shrink-0">
                        <Sparkles className="h-4 w-4" />
                      </span>
                      <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                        Recommend
                      </h2>
                    </div>
                    <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-none snap-x lg:grid lg:grid-cols-4 lg:overflow-visible">
                      {recommendedFiles.map((file, idx) => {
                        const gradients = [
                          'from-sky-100 via-blue-50 to-emerald-100 dark:from-sky-950/60 dark:via-slate-900 dark:to-emerald-950/50',
                          'from-amber-100 via-orange-50 to-rose-100 dark:from-amber-950/60 dark:via-slate-900 dark:to-rose-950/50',
                          'from-violet-100 via-purple-50 to-sky-100 dark:from-violet-950/60 dark:via-slate-900 dark:to-sky-950/50',
                          'from-emerald-100 via-teal-50 to-cyan-100 dark:from-emerald-950/60 dark:via-slate-900 dark:to-cyan-950/50',
                        ];
                        return (
                          <button
                            key={file.id}
                            type="button"
                            onClick={() => openFileDetail(file.id)}
                            className={`snap-start w-[260px] sm:w-[290px] lg:w-auto shrink-0 rounded-3xl bg-gradient-to-br ${gradients[idx % gradients.length]} p-5 text-left border border-white/60 dark:border-slate-800 shadow-sm hover:-translate-y-0.5 transition-transform cursor-pointer flex flex-col items-center`}
                          >
                            <div className="w-full flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2 tabular-nums">
                              <span>{file.format} · {file.sizeLabel}</span>
                              <span>{calculateAverageRating(file.ratingSum, file.ratingCount).toFixed(1)} rating</span>
                            </div>
                            <FileAppIcon
                              style={file.iconStyle}
                              iconImage={file.iconImage}
                              title={file.title}
                              format={file.format}
                              size="lg"
                            />
                            <p className="mt-3 text-sm font-bold text-slate-900 dark:text-white line-clamp-1 w-full text-center">
                              {file.title}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                )}

                {/* Popular Apps / Files */}
                <section id="popular-section" className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span className="h-9 w-9 rounded-full bg-sky-500 text-white flex items-center justify-center shrink-0">
                        <Flame className="h-4 w-4" />
                      </span>
                      <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                        Popular Files
                      </h2>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                    {popularFiles.map((file) => (
                      <FileGridCard key={file.id} file={file} onSelect={openFileDetail} />
                    ))}
                  </div>
                </section>

                {/* Between-categories Ad Slot */}
                <AdBanner
                  ad={getAd('between_categories')}
                  enabled={settings.enableAds}
                  publisherId={settings.adsensePublisherId}
                  darkMode={darkMode}
                  onImpression={handleAdImpression}
                  onAdClick={handleAdClick}
                />

                {/* Category Sections */}
                {categories.map((cat) => {
                  const catFiles = files.filter((f) => f.categoryId === cat.id);
                  if (catFiles.length === 0) return null;
                  const theme = CATEGORY_THEME[cat.color] || CATEGORY_THEME.emerald;
                  return (
                    <section key={cat.id} className="space-y-4">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <span className={`h-9 w-9 rounded-full ${theme.iconBg} text-white flex items-center justify-center shrink-0`}>
                            <CategoryIcon icon={cat.icon} className="h-4 w-4" />
                          </span>
                          <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                            {cat.name}
                          </h2>
                        </div>
                        <button
                          type="button"
                          onClick={() => setView({ name: 'category', categoryId: cat.id })}
                          aria-label={`View all ${cat.name} files`}
                          className="h-9 w-9 rounded-full bg-white dark:bg-[#131D21] border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:border-emerald-400 transition-colors cursor-pointer"
                        >
                          <ChevronRight className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                        {catFiles.slice(0, 5).map((file) => (
                          <FileGridCard key={file.id} file={file} onSelect={openFileDetail} />
                        ))}
                      </div>
                    </section>
                  );
                })}
              </>
            )}

            {/* Footer Ad Slot */}
            <AdBanner
              ad={getAd('footer_banner')}
              enabled={settings.enableAds}
              publisherId={settings.adsensePublisherId}
              darkMode={darkMode}
              compact
              onImpression={handleAdImpression}
              onAdClick={handleAdClick}
            />
          </main>
        )}
      </div>

      {/* Footer matching reference video */}
      <footer className="mt-12 bg-[#172126] text-slate-300">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-10 flex flex-col items-center text-center gap-4">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            aria-label="Scroll back to top"
            className="h-10 w-10 rounded-full bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25 flex items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronsUp className="h-5 w-5" />
          </button>
          <BrandLogo
            siteName={settings.siteName}
            mainLogoUrl={settings.mainLogoUrl}
            subLogoUrl={settings.subLogoUrl}
            variant="footer"
          />
          <div>
            {settings.tagline && (
              <p className="text-xs text-slate-300/90 mb-1">{settings.tagline}</p>
            )}
            <p className="text-sm font-medium text-slate-200">
              {settings.footerCopyright || `${settings.siteName} © 2026 All rights reserved`}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              {settings.developerCredit || 'Direct login-free downloads'}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-5 text-xs font-medium text-slate-400">
            <button type="button" onClick={() => setInfoDoc('about')} className="hover:text-white cursor-pointer">
              {t(language, 'aboutUs')}
            </button>
            <button type="button" onClick={() => setContactModalState({ open: true, kind: 'contact' })} className="hover:text-white cursor-pointer">
              {t(language, 'contactUs')}
            </button>
            <button type="button" onClick={() => setRequestModalOpen(true)} className="hover:text-emerald-300 cursor-pointer">
              {t(language, 'requestFile')}
            </button>
            <button type="button" onClick={() => setInfoDoc('terms')} className="hover:text-white cursor-pointer">
              {t(language, 'terms')}
            </button>
            <button type="button" onClick={() => setInfoDoc('privacy')} className="hover:text-white cursor-pointer">
              {t(language, 'privacy')}
            </button>
            <button type="button" onClick={() => setInfoDoc('dmca')} className="hover:text-white cursor-pointer">
              {t(language, 'dmca')}
            </button>
            {settings.socialYoutube && validateSafeUrl(settings.socialYoutube) && (
              <a href={settings.socialYoutube} target="_blank" rel="noopener noreferrer" className="hover:text-white">
                YouTube
              </a>
            )}
            {settings.socialTelegram && validateSafeUrl(settings.socialTelegram) && (
              <a href={settings.socialTelegram} target="_blank" rel="noopener noreferrer" className="hover:text-white">
                Telegram
              </a>
            )}
            {settings.socialFacebook && validateSafeUrl(settings.socialFacebook) && (
              <a href={settings.socialFacebook} target="_blank" rel="noopener noreferrer" className="hover:text-white">
                Facebook
              </a>
            )}
          </div>
        </div>
      </footer>

      {/* Floating Theme Toggle (exact reference match) */}
      <button
        type="button"
        onClick={() => setDarkMode((prev) => !prev)}
        aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
        className="fixed bottom-5 right-5 z-40 h-12 w-12 rounded-full bg-[#172126] dark:bg-emerald-500 text-white shadow-lg flex items-center justify-center hover:scale-105 active:scale-95 transition-transform cursor-pointer"
      >
        {darkMode ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
      </button>

      {/* Subtle Action Toast */}
      {toastText && (
        <div
          role="status"
          className="fixed top-20 left-1/2 -translate-x-1/2 z-50 rounded-full bg-slate-900 dark:bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white shadow-xl"
        >
          {toastText}
        </div>
      )}

      {/* Drawers & Modals */}
      <CategoryDrawer
        open={drawerOpen}
        siteName={settings.siteName}
        mainLogoUrl={settings.mainLogoUrl}
        subLogoUrl={settings.subLogoUrl}
        categories={categories}
        bookmarkedFiles={bookmarkedFiles}
        recentFiles={recentFiles}
        language={language}
        selectedCategoryId={view.name === 'category' ? view.categoryId : null}
        onClose={() => setDrawerOpen(false)}
        onSelectCategory={(catId) => {
          if (catId) setView({ name: 'category', categoryId: catId });
          else setView({ name: 'home' });
        }}
        onSelectFile={openFileDetail}
        onSearchSubmit={(q) => {
          setSearchQuery(q);
          setActiveSearch(q.trim());
          setView({ name: 'home' });
        }}
        onToggleLanguage={toggleLanguage}
        onOpenRequestFile={() => setRequestModalOpen(true)}
        onOpenContactForm={(kind) => setContactModalState({ open: true, kind })}
        onOpenInfo={(doc) => setInfoDoc(doc)}
      />

      <DownloadAdModal
        open={Boolean(downloadFileTarget)}
        file={downloadFileTarget}
        ad={getAd('download_interstitial')}
        countdownSeconds={settings.adCountdownSeconds}
        adsEnabled={settings.enableAds}
        publisherId={settings.adsensePublisherId}
        skipAllowed={settings.adSkipButtonEnabled !== false}
        darkMode={darkMode}
        onClose={() => setDownloadFileTarget(null)}
        onConfirmDownload={handleConfirmDownload}
        onAdImpression={handleAdImpression}
        onAdClick={handleAdClick}
      />

      {/* Optional Sticky Bottom Ad Slot (shown on public pages only) */}
      {view.name !== 'admin' && (
        <AdBanner
          ad={getAd('sticky_bottom')}
          enabled={settings.enableAds}
          publisherId={settings.adsensePublisherId}
          darkMode={darkMode}
          sticky
          onImpression={handleAdImpression}
          onAdClick={handleAdClick}
        />
      )}

      <VisitPopup
        notification={activePopupNotification}
        visitCount={stats.totalVisits}
        visible={popupVisible && view.name === 'home'}
        onClose={() => setPopupVisible(false)}
        onOpenFile={openFileDetail}
      />

      <InfoModal
        doc={infoDoc}
        siteName={settings.siteName}
        contactEmail={settings.contactEmail}
        onClose={() => setInfoDoc(null)}
        onOpenContactForm={(kind) => setContactModalState({ open: true, kind })}
      />

      <BrokenLinkModal
        open={Boolean(brokenReportFile)}
        file={brokenReportFile}
        onClose={() => setBrokenReportFile(null)}
        onSubmit={async (file, reason, details) => {
          await submitBrokenReport(file.id, file.title, reason, details);
          showToast('Report sent privately to admins. Thank you!');
        }}
      />

      <RequestFileModal
        open={requestModalOpen}
        categories={categories}
        onClose={() => setRequestModalOpen(false)}
        onSubmit={async (title, categoryName, format, notes) => {
          await submitFileRequest(title, categoryName, format, notes);
          showToast('File request submitted!');
        }}
      />

      <ContactDmcaModal
        open={contactModalState.open}
        initialKind={contactModalState.kind}
        onClose={() => setContactModalState((prev) => ({ ...prev, open: false }))}
        onSubmit={async (kind, name, email, subject, message, targetUrl) => {
          await submitContactMessage(kind, name, email, subject, message, targetUrl);
          showToast(kind === 'dmca' ? 'DMCA notice submitted privately.' : 'Message sent to admin inbox.');
        }}
      />

      <CookieConsentBanner
        enabled={settings.enableCookieBanner !== false && view.name !== 'admin'}
        title={t(language, 'cookieTitle')}
        message={t(language, 'cookieMessage')}
        acceptLabel={t(language, 'cookieAccept')}
        dismissLabel={t(language, 'cookieDismiss')}
      />

      <AdBlockNotice
        enabled={Boolean(settings.enableAdBlockNotice) && view.name !== 'admin'}
        title={t(language, 'adBlockTitle')}
        message={t(language, 'adBlockMessage')}
        dismissLabel={t(language, 'adBlockDismiss')}
      />

      <OfflineIndicator message={t(language, 'offlineNotice')} />
    </div>
  );
}

function FileGridCard({
  file,
  onSelect,
}: {
  file: DownloadFile;
  onSelect: (id: string) => void;
}) {
  const avg = calculateAverageRating(file.ratingSum, file.ratingCount);
  return (
    <button
      type="button"
      onClick={() => onSelect(file.id)}
      className="group relative rounded-[24px] bg-white dark:bg-[#131D21] p-4 sm:p-5 text-center shadow-sm border border-slate-100 dark:border-slate-800 hover:border-emerald-300 dark:hover:border-emerald-700 hover:-translate-y-0.5 transition-all cursor-pointer flex flex-col items-center h-full"
    >
      {file.isNew && (
        <span className="self-start text-[10px] font-bold tracking-wider text-rose-500 dark:text-rose-400 mb-2">
          New
        </span>
      )}
      {!file.isNew && <span className="h-[15px] mb-2" aria-hidden="true" />}

      <FileAppIcon
        style={file.iconStyle}
        iconImage={file.iconImage}
        title={file.title}
        format={file.format}
        size="md"
      />

      <h3 className="mt-3.5 text-sm font-bold text-slate-900 dark:text-white line-clamp-2 leading-snug group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
        {file.title}
      </h3>

      <p className="mt-auto pt-2.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
        {avg.toFixed(1)} rating · {file.sizeLabel} · {file.format}
      </p>
    </button>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PortalApp />
    </ErrorBoundary>
  );
}
