import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  BarChart3,
  Bell,
  CheckCircle2,
  ChevronDown,
  CloudUpload,
  Download,
  ExternalLink,
  FilePenLine,
  FolderPlus,
  Globe,
  ImagePlus,
  LogOut,
  Megaphone,
  Plus,
  Printer,
  Settings,
  ShieldCheck,
  Trash2,
  Upload,
  Inbox,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { User } from 'firebase/auth';
import type {
  ActivityLog,
  AdminEmailRole,
  AdminMember,
  AdUnit,
  AppNotification,
  BrokenReport,
  Category,
  CategoryColorKey,
  CategoryIconKey,
  ContactMessage,
  DownloadFile,
  FileRequest,
  Language,
  NotificationType,
  Review,
  SiteSettings,
  SiteStats,
} from '../types';
import {
  buildCsvReport,
  calculateAverageRating,
  formatCompactNumber,
  makeSafeId,
  slugify,
  validateSafeUrl,
} from '../utils/fileHelpers';
import { compressImageToDataUrl, compressLogoToDataUrl } from '../utils/imageHelpers';
import {
  buildRobotsTxt,
  buildSitemapXml,
  computeSeoChecklist,
  normalizeBaseUrl,
} from '../utils/seoHelpers';
import {
  ADMIN_IDLE_TIMEOUT_MS,
  buildAdminRouteHash,
  evaluateAdminLockout,
  getConfiguredAdminRouteSlug,
  loadAdminLockoutState,
} from '../utils/adminAccess';
import { AdminAdsTab } from './AdminAdsTab';
import { AdminFileModal } from './AdminFileModal';
import { AdminInboxTab } from './AdminInboxTab';
import { BrandLogo } from './BrandLogo';
import { CATEGORY_THEME, CategoryIcon, FileAppIcon } from './FileArtwork';

type AdminTab = 'overview' | 'files' | 'categories' | 'notifications' | 'ads' | 'inbox' | 'settings';

const CAT_COLORS: CategoryColorKey[] = ['amber', 'violet', 'sky', 'rose', 'coral', 'emerald'];
const CAT_ICONS: CategoryIconKey[] = ['video', 'image', 'film', 'users', 'trophy', 'play', 'music', 'wrench'];

export function AdminPanel({
  user,
  isAdmin,
  adminRole = 'owner',
  authLoading,
  authDeniedMessage = '',
  onSignIn,
  onSignOut,
  onBackHome,
  files,
  categories,
  reviews,
  notifications,
  ads,
  settings,
  stats,
  activityLogs,
  brokenReports = [],
  fileRequests = [],
  contactMessages = [],
  adminMembers = [],
  usingCloudData,
  onSyncStarterCatalog,
  onSaveFile,
  onDeleteFile,
  onSaveCategory,
  onDeleteCategory,
  onSaveNotification,
  onDeleteNotification,
  onSaveAd,
  onDeleteAd,
  onDeleteReview,
  onSaveSettings,
  onResolveReport,
  onDeleteReport,
  onUpdateRequestStatus,
  onDeleteRequest,
  onResolveMessage,
  onDeleteMessage,
  onAddAdminMember,
  onDeleteAdminMember,
  onRestoreBackup,
}: {
  user: User | null;
  isAdmin: boolean;
  adminRole?: AdminEmailRole;
  authLoading: boolean;
  authDeniedMessage?: string;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onBackHome: () => void;
  files: DownloadFile[];
  categories: Category[];
  reviews: Review[];
  notifications: AppNotification[];
  ads: AdUnit[];
  settings: SiteSettings;
  stats: SiteStats;
  activityLogs: ActivityLog[];
  brokenReports?: BrokenReport[];
  fileRequests?: FileRequest[];
  contactMessages?: ContactMessage[];
  adminMembers?: AdminMember[];
  usingCloudData: boolean;
  onSyncStarterCatalog: () => Promise<void>;
  onSaveFile: (
    data: Omit<DownloadFile, 'createdAt' | 'updatedAt'>,
    isNew: boolean,
    autoNotify: boolean,
    sessionBlob?: { id: string; url: string }
  ) => Promise<void>;
  onDeleteFile: (fileId: string, title: string) => Promise<void>;
  onSaveCategory: (cat: Category, isNew: boolean) => Promise<void>;
  onDeleteCategory: (catId: string) => Promise<void>;
  onSaveNotification: (notif: AppNotification, isNew: boolean) => Promise<void>;
  onDeleteNotification: (notifId: string) => Promise<void>;
  onSaveAd: (ad: AdUnit) => Promise<void>;
  onDeleteAd: (adId: string) => Promise<void>;
  onDeleteReview: (reviewId: string) => Promise<void>;
  onSaveSettings: (next: SiteSettings) => Promise<void>;
  onResolveReport?: (id: string, status: 'open' | 'resolved') => Promise<void>;
  onDeleteReport?: (id: string) => Promise<void>;
  onUpdateRequestStatus?: (id: string, status: 'pending' | 'added' | 'closed') => Promise<void>;
  onDeleteRequest?: (id: string) => Promise<void>;
  onResolveMessage?: (id: string, status: 'open' | 'resolved') => Promise<void>;
  onDeleteMessage?: (id: string) => Promise<void>;
  onAddAdminMember?: (uid: string, email: string, role: AdminEmailRole) => Promise<void>;
  onDeleteAdminMember?: (uid: string) => Promise<void>;
  onRestoreBackup?: (jsonText: string) => Promise<void>;
}) {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [fileModalOpen, setFileModalOpen] = useState(false);
  const [editingFile, setEditingFile] = useState<DownloadFile | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [openSections, setOpenSections] = useState({
    activity: true,
    reviews: true,
    branding: true,
    seo: true,
    system: true,
  });
  const toggleSection = (key: keyof typeof openSections) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Category form state
  const [catName, setCatName] = useState('');
  const [catIcon, setCatIcon] = useState<CategoryIconKey>('video');
  const [catColor, setCatColor] = useState<CategoryColorKey>('emerald');

  // Notification form state
  const [notifTitle, setNotifTitle] = useState('');
  const [notifMessage, setNotifMessage] = useState('');
  const [notifType, setNotifType] = useState<NotificationType>('info');
  const [notifTargetFileId, setNotifTargetFileId] = useState('');
  const [notifPopup, setNotifPopup] = useState(true);

  // Settings form state (synced whenever cloud settings update)
  const [draftSettings, setDraftSettings] = useState<SiteSettings>(settings);
  const [uploadingAsset, setUploadingAsset] = useState<'main' | 'sub' | 'og' | null>(null);

  useEffect(() => {
    setDraftSettings(settings);
  }, [settings]);

  // Auto-sign-out authenticated admin after 30 minutes of inactivity
  useEffect(() => {
    if (!user || !isAdmin) return;
    let timerId: number;
    const resetTimer = () => {
      window.clearTimeout(timerId);
      timerId = window.setTimeout(() => {
        void onSignOut();
      }, ADMIN_IDLE_TIMEOUT_MS);
    };
    const events: (keyof WindowEventMap)[] = ['pointerdown', 'keydown', 'scroll'];
    events.forEach((evt) => window.addEventListener(evt, resetTimer, { passive: true }));
    resetTimer();
    return () => {
      window.clearTimeout(timerId);
      events.forEach((evt) => window.removeEventListener(evt, resetTimer));
    };
  }, [user, isAdmin, onSignOut]);

  const seoReport = useMemo(
    () => computeSeoChecklist(draftSettings, files),
    [draftSettings, files]
  );

  const previewBaseUrl = useMemo(() => {
    const fallback = typeof window !== 'undefined' ? window.location.origin : 'https://example.com';
    return normalizeBaseUrl(draftSettings.seoCanonicalUrl, fallback);
  }, [draftSettings.seoCanonicalUrl]);

  const categoryChartData = useMemo(() => {
    return categories.map((cat) => {
      const catFiles = files.filter((f) => f.categoryId === cat.id);
      const downloads = catFiles.reduce((sum, f) => sum + (f.downloads || 0), 0);
      return { name: cat.name, downloads, count: catFiles.length };
    });
  }, [categories, files]);

  const avgRatingAll = useMemo(() => {
    const sum = files.reduce((acc, f) => acc + f.ratingSum, 0);
    const count = files.reduce((acc, f) => acc + f.ratingCount, 0);
    return calculateAverageRating(sum, count);
  }, [files]);

  const flash = (msg: string, isError = false) => {
    if (isError) {
      setErrorMsg(msg);
      setStatusMsg('');
    } else {
      setStatusMsg(msg);
      setErrorMsg('');
    }
    window.setTimeout(() => {
      setStatusMsg('');
      setErrorMsg('');
    }, 3500);
  };

  if (authLoading) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Checking administrator session...</p>
      </div>
    );
  }

  if (!user || !isAdmin) {
    const lockout = evaluateAdminLockout(loadAdminLockoutState());
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <div className="rounded-3xl bg-white dark:bg-[#131D21] p-8 text-center shadow-sm border border-slate-200 dark:border-slate-800 space-y-5">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center">
            <ShieldCheck className="h-7 w-7" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">Restricted Console</h1>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              Authorized account verification required.
            </p>
          </div>
          {authDeniedMessage && (
            <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/40 p-3 text-xs font-medium text-rose-700 dark:text-rose-300">
              {authDeniedMessage}
            </div>
          )}
          {lockout.locked && (
            <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 p-3 text-xs font-medium text-amber-800 dark:text-amber-300">
              Too many unauthorized attempts. Please wait {lockout.waitSeconds}s before trying again.
            </div>
          )}
          <div className="flex flex-col gap-3">
            {!user ? (
              <button
                type="button"
                disabled={lockout.locked}
                onClick={async () => {
                  const latest = evaluateAdminLockout(loadAdminLockoutState());
                  if (latest.locked) {
                    flash(`Temporarily locked. Try again in ${latest.waitSeconds}s.`, true);
                    return;
                  }
                  try {
                    await onSignIn();
                  } catch (err) {
                    flash(err instanceof Error ? err.message : 'Sign-in cancelled or failed.', true);
                  }
                }}
                className="w-full rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed px-5 py-3 text-sm font-semibold text-white transition-colors cursor-pointer"
              >
                Continue with Google
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignOut}
                className="w-full rounded-2xl bg-slate-900 dark:bg-slate-700 px-5 py-3 text-sm font-semibold text-white cursor-pointer"
              >
                Sign Out
              </button>
            )}
            <button
              type="button"
              onClick={onBackHome}
              className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 px-5 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              Return Home
            </button>
          </div>
          {errorMsg && <p className="text-xs font-medium text-rose-600">{errorMsg}</p>}
        </div>
      </div>
    );
  }

  const handleExportCsv = () => {
    const csv = buildCsvReport(activityLogs, files);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `potobox-report-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    flash('CSV analytics report downloaded.');
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    try {
      const cat: Category = {
        id: makeSafeId(slugify(catName).slice(0, 20) || 'cat'),
        name: catName.trim(),
        slug: slugify(catName),
        icon: catIcon,
        color: catColor,
        order: categories.length + 1,
      };
      await onSaveCategory(cat, true);
      setCatName('');
      flash('Category created.');
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Failed to create category.', true);
    }
  };

  const handleCreateNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifTitle.trim() || !notifMessage.trim()) return;
    try {
      const notif: AppNotification = {
        id: makeSafeId('notif'),
        title: notifTitle.trim(),
        message: notifMessage.trim(),
        type: notifType,
        targetFileId: notifTargetFileId || undefined,
        ctaLabel: notifTargetFileId ? 'Open File' : undefined,
        showAsPopup: notifPopup,
        active: true,
        createdAtMs: Date.now(),
      };
      await onSaveNotification(notif, true);
      setNotifTitle('');
      setNotifMessage('');
      setNotifTargetFileId('');
      flash('Notification sent to all visitors.');
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Failed to publish notification.', true);
    }
  };

  const handleSaveSettingsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await onSaveSettings(draftSettings);
      flash('Branding, Logo & Google SEO settings updated.');
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Failed to save settings.', true);
    }
  };

  const handleUploadBrandAsset = async (
    kind: 'main' | 'sub' | 'og',
    file?: File | null
  ) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      flash('Please select a valid image file (PNG, WebP, JPG, or SVG).', true);
      return;
    }
    setUploadingAsset(kind);
    try {
      if (kind === 'main') {
        const dataUrl = await compressLogoToDataUrl(file, 420, 95000);
        setDraftSettings((prev) => ({ ...prev, mainLogoUrl: dataUrl }));
        flash('Main logo ready — click "Save All Settings" to publish.');
      } else if (kind === 'sub') {
        const dataUrl = await compressLogoToDataUrl(file, 192, 55000);
        setDraftSettings((prev) => ({ ...prev, subLogoUrl: dataUrl }));
        flash('Sub logo / favicon ready — click "Save All Settings" to publish.');
      } else {
        const dataUrl = await compressImageToDataUrl(file, 800, 0.7);
        if (dataUrl.length > 115000) {
          throw new Error('OG banner image is too large. Please try a smaller image or HTTPS URL.');
        }
        setDraftSettings((prev) => ({ ...prev, seoOgImage: dataUrl }));
        flash('Social share (OG) image ready — click "Save All Settings" to publish.');
      }
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Failed to process image.', true);
    } finally {
      setUploadingAsset(null);
    }
  };

  const triggerTextDownload = (content: string, filename: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    flash(`${filename} downloaded.`);
  };

  const openInboxCount =
    brokenReports.filter((r) => r.status === 'open').length +
    fileRequests.filter((r) => r.status === 'pending').length +
    contactMessages.filter((m) => m.status === 'open').length;

  const navItems: { id: AdminTab; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: 'Overview & Reports', icon: <BarChart3 className="h-4 w-4" /> },
    { id: 'files', label: `Files (${files.length})`, icon: <Upload className="h-4 w-4" /> },
    { id: 'categories', label: `Categories (${categories.length})`, icon: <FolderPlus className="h-4 w-4" /> },
    { id: 'notifications', label: `Notifications (${notifications.length})`, icon: <Bell className="h-4 w-4" /> },
    { id: 'ads', label: `Ads (${ads.length})`, icon: <Megaphone className="h-4 w-4" /> },
    { id: 'inbox', label: `Inbox & Team${openInboxCount > 0 ? ` (${openInboxCount})` : ''}`, icon: <Inbox className="h-4 w-4" /> },
    { id: 'settings', label: 'SEO & Settings', icon: <Settings className="h-4 w-4" /> },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-6 space-y-6">
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-3xl bg-white dark:bg-[#131D21] p-5 border border-slate-200 dark:border-slate-800">
        <div>
          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
            Admin Console · {user.email}
          </p>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            {settings.siteName} Management
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {!usingCloudData && (
            <button
              type="button"
              disabled={syncing}
              onClick={async () => {
                setSyncing(true);
                try {
                  await onSyncStarterCatalog();
                  flash('Starter catalog synced to Cloud Firestore.');
                } catch (err) {
                  flash(err instanceof Error ? err.message : 'Sync failed.', true);
                } finally {
                  setSyncing(false);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
            >
              <CloudUpload className="h-4 w-4" />
              <span>{syncing ? 'Syncing...' : 'Sync Starter Catalog'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setEditingFile(null);
              setFileModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Upload File</span>
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 px-4 py-3 text-sm font-medium text-emerald-800 dark:text-emerald-200">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-4 py-3 text-sm font-medium text-rose-800 dark:text-rose-200">
          {errorMsg}
        </div>
      )}

      {/* Workspace shell: Sidebar + Main */}
      <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
        <aside className="rounded-3xl bg-white dark:bg-[#131D21] p-3 border border-slate-200 dark:border-slate-800 h-fit">
          <nav className="flex lg:flex-col gap-1 overflow-x-auto scrollbar-none" aria-label="Admin sections">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    if (item.id === 'settings') setDraftSettings(settings);
                  }}
                  className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        <main className="min-w-0 space-y-6">
          {/* OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
                {[
                  { label: 'Total Visits', value: formatCompactNumber(stats.totalVisits), sub: 'Increments on refresh' },
                  { label: 'Total Downloads', value: formatCompactNumber(stats.totalDownloads), sub: `${files.length} active files` },
                  { label: 'Total Views', value: formatCompactNumber(stats.totalViews), sub: 'File detail impressions' },
                  { label: 'Avg Rating', value: avgRatingAll.toFixed(1), sub: `${reviews.length} reviews posted` },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="rounded-2xl bg-white dark:bg-[#131D21] p-5 border border-slate-200 dark:border-slate-800"
                  >
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{kpi.label}</p>
                    <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">{kpi.value}</p>
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{kpi.sub}</p>
                  </div>
                ))}
              </div>

              <div className="rounded-3xl bg-white dark:bg-[#131D21] p-5 sm:p-6 border border-slate-200 dark:border-slate-800">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">Downloads by Category</h2>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleExportCsv}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Export CSV Report
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      Print Report
                    </button>
                  </div>
                </div>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={categoryChartData}>
                      <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} />
                      <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Bar dataKey="downloads" fill="#10B981" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Activity Monitoring (Collapsible) */}
              <div className="rounded-3xl bg-white dark:bg-[#131D21] border border-slate-200 dark:border-slate-800 overflow-hidden">
                <button
                  type="button"
                  aria-expanded={openSections.activity}
                  onClick={() => toggleSection('activity')}
                  className="w-full flex items-center justify-between p-5 sm:p-6 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
                    <Activity className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    User Activity Monitoring ({activityLogs.length})
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-slate-400 transition-transform ${
                      openSections.activity ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {openSections.activity && (
                  <div className="px-5 sm:px-6 pb-5 sm:pb-6 overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-slate-100 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
                        <tr>
                          <th className="py-2.5 pr-4">Action</th>
                          <th className="py-2.5 pr-4">Target</th>
                          <th className="py-2.5 pr-4">Device</th>
                          <th className="py-2.5 text-right">Time</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {activityLogs.slice(0, 15).map((log) => (
                          <tr key={log.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                            <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-white">{log.action}</td>
                            <td className="py-2.5 pr-4 text-slate-600 dark:text-slate-300 truncate max-w-[240px]">
                              {log.targetTitle || log.targetId}
                            </td>
                            <td className="py-2.5 pr-4 text-slate-500 dark:text-slate-400">{log.deviceType}</td>
                            <td className="py-2.5 text-right text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                              {log.createdAtMs ? new Date(log.createdAtMs).toLocaleString() : 'Just now'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Reviews Moderation (Collapsible) */}
              <div className="rounded-3xl bg-white dark:bg-[#131D21] border border-slate-200 dark:border-slate-800 overflow-hidden">
                <button
                  type="button"
                  aria-expanded={openSections.reviews}
                  onClick={() => toggleSection('reviews')}
                  className="w-full flex items-center justify-between p-5 sm:p-6 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors cursor-pointer"
                >
                  <span className="text-base font-bold text-slate-900 dark:text-white">
                    Recent User Reviews ({reviews.length})
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-slate-400 transition-transform ${
                      openSections.reviews ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {openSections.reviews && (
                  <div className="px-5 sm:px-6 pb-5 sm:pb-6 divide-y divide-slate-100 dark:divide-slate-800">
                    {reviews.slice(0, 10).map((rev) => (
                      <div key={rev.id} className="py-3 flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 dark:text-white">
                            {rev.authorName} · {rev.rating}/5
                          </p>
                          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">{rev.comment}</p>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await onDeleteReview(rev.id);
                            flash('Review deleted.');
                          }}
                          aria-label={`Delete review by ${rev.authorName}`}
                          className="rounded-lg p-2 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer shrink-0"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* FILES */}
          {activeTab === 'files' && (
            <div className="rounded-3xl bg-white dark:bg-[#131D21] p-5 sm:p-6 border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">Manage Uploaded Files</h2>
                <button
                  type="button"
                  onClick={() => {
                    setEditingFile(null);
                    setFileModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  Add New File
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-100 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="py-2.5 pr-4">File</th>
                      <th className="py-2.5 pr-4">Category</th>
                      <th className="py-2.5 pr-4">Size / Format</th>
                      <th className="py-2.5 pr-4 text-right">Downloads</th>
                      <th className="py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {files.map((file) => (
                      <tr key={file.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-3 pr-4">
                          <div className="flex items-center gap-3 min-w-[200px]">
                            <FileAppIcon style={file.iconStyle} iconImage={file.iconImage} title={file.title} size="sm" />
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-900 dark:text-white truncate max-w-[220px]">
                                {file.title}
                              </p>
                              <p className="text-xs text-slate-500 dark:text-slate-400">v{file.version}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 pr-4 text-slate-600 dark:text-slate-300">{file.categoryName}</td>
                        <td className="py-3 pr-4 text-xs font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                          {file.sizeLabel} · {file.format}
                        </td>
                        <td className="py-3 pr-4 text-right font-semibold tabular-nums text-slate-900 dark:text-white">
                          {formatCompactNumber(file.downloads)}
                        </td>
                        <td className="py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingFile(file);
                              setFileModalOpen(true);
                            }}
                            aria-label={`Edit ${file.title}`}
                            className="inline-flex items-center justify-center rounded-lg p-2 text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950/40 cursor-pointer"
                          >
                            <FilePenLine className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              if (window.confirm(`Delete "${file.title}"?`)) {
                                await onDeleteFile(file.id, file.title);
                                flash('File deleted.');
                              }
                            }}
                            aria-label={`Delete ${file.title}`}
                            className="inline-flex items-center justify-center rounded-lg p-2 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* CATEGORIES */}
          {activeTab === 'categories' && (
            <div className="space-y-6">
              <form
                onSubmit={handleCreateCategory}
                className="rounded-3xl bg-white dark:bg-[#131D21] p-5 sm:p-6 border border-slate-200 dark:border-slate-800 space-y-4"
              >
                <h2 className="text-base font-bold text-slate-900 dark:text-white">Add Category</h2>
                <div className="grid gap-3 sm:grid-cols-4">
                  <input
                    required
                    value={catName}
                    onChange={(e) => setCatName(e.target.value)}
                    placeholder="Category name"
                    maxLength={48}
                    className="sm:col-span-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1215] px-3 py-2 text-sm text-slate-900 dark:text-white"
                  />
                  <select
                    value={catIcon}
                    onChange={(e) => setCatIcon(e.target.value as CategoryIconKey)}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1215] px-3 py-2 text-sm text-slate-900 dark:text-white"
                  >
                    {CAT_ICONS.map((ic) => (
                      <option key={ic} value={ic}>{ic}</option>
                    ))}
                  </select>
                  <select
                    value={catColor}
                    onChange={(e) => setCatColor(e.target.value as CategoryColorKey)}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1215] px-3 py-2 text-sm text-slate-900 dark:text-white"
                  >
                    {CAT_COLORS.map((col) => (
                      <option key={col} value={col}>{col}</option>
                    ))}
                  </select>
                </div>
                <button
                  type="submit"
                  className="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                >
                  Create Category
                </button>
              </form>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {categories.map((cat) => {
                  const theme = CATEGORY_THEME[cat.color] || CATEGORY_THEME.emerald;
                  const count = files.filter((f) => f.categoryId === cat.id).length;
                  return (
                    <div
                      key={cat.id}
                      className={`rounded-2xl ${theme.bg} ${theme.darkBg} p-4 flex items-center justify-between gap-3`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className={`${theme.text} shrink-0`}>
                          <CategoryIcon icon={cat.icon} className="h-6 w-6" />
                        </span>
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 dark:text-white truncate">{cat.name}</p>
                          <p className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">{count} files</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          if (window.confirm(`Delete category "${cat.name}"?`)) {
                            await onDeleteCategory(cat.id);
                            flash('Category deleted.');
                          }
                        }}
                        aria-label={`Delete category ${cat.name}`}
                        className="rounded-lg p-2 text-rose-600 hover:bg-white/60 dark:hover:bg-black/20 cursor-pointer shrink-0"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* NOTIFICATIONS */}
          {activeTab === 'notifications' && (
            <div className="space-y-6">
              <form
                onSubmit={handleCreateNotification}
                className="rounded-3xl bg-white dark:bg-[#131D21] p-5 sm:p-6 border border-slate-200 dark:border-slate-800 space-y-4"
              >
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Create & Customize Notification
                </h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    required
                    value={notifTitle}
                    onChange={(e) => setNotifTitle(e.target.value)}
                    placeholder="Notification headline"
                    maxLength={100}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1215] px-3 py-2 text-sm text-slate-900 dark:text-white"
                  />
                  <select
                    value={notifType}
                    onChange={(e) => setNotifType(e.target.value as NotificationType)}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1215] px-3 py-2 text-sm text-slate-900 dark:text-white"
                  >
                    <option value="new_file">New File Upload</option>
                    <option value="update">Update Notice</option>
                    <option value="promo">Announcement / Promo</option>
                    <option value="info">General Info</option>
                  </select>
                </div>
                <textarea
                  required
                  rows={2}
                  value={notifMessage}
                  onChange={(e) => setNotifMessage(e.target.value)}
                  placeholder="Write the message shown to all users..."
                  maxLength={360}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1215] px-3 py-2 text-sm text-slate-900 dark:text-white"
                />
                <div className="flex flex-wrap items-center gap-4">
                  <select
                    value={notifTargetFileId}
                    onChange={(e) => setNotifTargetFileId(e.target.value)}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1215] px-3 py-2 text-sm text-slate-900 dark:text-white"
                  >
                    <option value="">No linked file</option>
                    {files.map((f) => (
                      <option key={f.id} value={f.id}>Link: {f.title}</option>
                    ))}
                  </select>
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={notifPopup}
                      onChange={(e) => setNotifPopup(e.target.checked)}
                      className="rounded accent-emerald-600"
                    />
                    Show as pop-up on site visit/refresh
                  </label>
                </div>
                <button
                  type="submit"
                  className="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                >
                  Publish Notification
                </button>
              </form>

              <div className="space-y-3">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    className="rounded-2xl bg-white dark:bg-[#131D21] p-4 border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4"
                  >
                    <div>
                      <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                        {n.type} · {n.showAsPopup ? 'Pop-up Enabled' : 'Feed Only'} · {n.active ? 'Active' : 'Paused'}
                      </p>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">{n.title}</h3>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{n.message}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          await onSaveNotification({ ...n, showAsPopup: !n.showAsPopup }, false);
                          flash('Pop-up setting toggled.');
                        }}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                      >
                        {n.showAsPopup ? 'Disable Popup' : 'Set Popup'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await onDeleteNotification(n.id);
                          flash('Notification deleted.');
                        }}
                        aria-label={`Delete notification ${n.title}`}
                        className="rounded-lg p-2 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ADS */}
          {activeTab === 'ads' && (
            <AdminAdsTab
              ads={ads}
              settings={settings}
              onSaveAd={onSaveAd}
              onDeleteAd={onDeleteAd}
              onSaveSettings={onSaveSettings}
              flash={flash}
            />
          )}

          {/* INBOX, TEAM & BACKUP */}
          {activeTab === 'inbox' && (
            <AdminInboxTab
              currentRole={adminRole}
              reports={brokenReports}
              requests={fileRequests}
              messages={contactMessages}
              members={adminMembers}
              categories={categories}
              files={files}
              notifications={notifications}
              ads={ads}
              settings={settings}
              onResolveReport={async (id, status) => {
                if (onResolveReport) await onResolveReport(id, status);
                flash('Report status updated.');
              }}
              onDeleteReport={async (id) => {
                if (onDeleteReport) await onDeleteReport(id);
                flash('Report deleted.');
              }}
              onUpdateRequestStatus={async (id, status) => {
                if (onUpdateRequestStatus) await onUpdateRequestStatus(id, status);
                flash('File request updated.');
              }}
              onDeleteRequest={async (id) => {
                if (onDeleteRequest) await onDeleteRequest(id);
                flash('File request deleted.');
              }}
              onResolveMessage={async (id, status) => {
                if (onResolveMessage) await onResolveMessage(id, status);
                flash('Message status updated.');
              }}
              onDeleteMessage={async (id) => {
                if (onDeleteMessage) await onDeleteMessage(id);
                flash('Message deleted.');
              }}
              onAddAdminMember={async (uid, email, role) => {
                if (onAddAdminMember) await onAddAdminMember(uid, email, role);
                flash('Team member saved.');
              }}
              onDeleteAdminMember={async (uid) => {
                if (onDeleteAdminMember) await onDeleteAdminMember(uid);
                flash('Team member removed.');
              }}
              onRestoreBackup={async (jsonText) => {
                if (onRestoreBackup) await onRestoreBackup(jsonText);
                flash('Backup restored cleanly.');
              }}
              onToast={(msg) => flash(msg)}
            />
          )}

          {/* SEO & SETTINGS */}
          {activeTab === 'settings' && (
            <form
              onSubmit={handleSaveSettingsSubmit}
              className="rounded-3xl bg-white dark:bg-[#131D21] p-5 sm:p-6 border border-slate-200 dark:border-slate-800 space-y-6"
            >
              {/* BRANDING & LOGOS (Collapsible) */}
              <div className="space-y-4">
                <button
                  type="button"
                  aria-expanded={openSections.branding}
                  onClick={() => toggleSection('branding')}
                  className="w-full flex items-center justify-between text-left cursor-pointer"
                >
                  <span className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
                    <ImagePlus className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    Website Name, Main Logo & Sub Logo (Favicon)
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-slate-400 transition-transform ${
                      openSections.branding ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {openSections.branding && (
                  <div className="space-y-5">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Website Name
                        </label>
                        <input
                          value={draftSettings.siteName}
                          onChange={(e) => setDraftSettings({ ...draftSettings, siteName: e.target.value })}
                          maxLength={60}
                          placeholder="PotoBox"
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1215] px-3 py-2 text-sm text-slate-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Website Tagline / Slogan
                        </label>
                        <input
                          value={draftSettings.tagline || ''}
                          onChange={(e) => setDraftSettings({ ...draftSettings, tagline: e.target.value })}
                          maxLength={140}
                          placeholder="Fast & free direct downloads"
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1215] px-3 py-2 text-sm text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>

                    <div className="grid gap-4 lg:grid-cols-2">
                      {/* Main Logo */}
                      <div className="rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-[#0B1215] p-4 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-xs font-bold text-slate-900 dark:text-white">Main Logo (Header & Drawer)</p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              Horizontal transparent PNG/WebP works best (e.g. 240×60 px).
                            </p>
                          </div>
                          {draftSettings.mainLogoUrl && (
                            <button
                              type="button"
                              onClick={() => setDraftSettings({ ...draftSettings, mainLogoUrl: '' })}
                              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                            >
                              <X className="h-3 w-3" />
                              Clear
                            </button>
                          )}
                        </div>
                        <div className="flex items-center gap-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131D21] px-4 py-3 min-h-[64px]">
                          <BrandLogo
                            siteName={draftSettings.siteName}
                            mainLogoUrl={draftSettings.mainLogoUrl}
                            subLogoUrl={draftSettings.subLogoUrl}
                            variant="header"
                          />
                        </div>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            value={draftSettings.mainLogoUrl || ''}
                            onChange={(e) => setDraftSettings({ ...draftSettings, mainLogoUrl: e.target.value })}
                            placeholder="https://... or upload logo"
                            className="flex-1 min-w-0 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131D21] px-3 py-2 text-xs text-slate-900 dark:text-white"
                          />
                          <label className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer whitespace-nowrap shrink-0">
                            <Upload className="h-3.5 w-3.5" />
                            <span>{uploadingAsset === 'main' ? 'Processing...' : 'Upload Main'}</span>
                            <input
                              type="file"
                              accept="image/png,image/webp,image/jpeg,image/svg+xml"
                              className="sr-only"
                              onChange={(e) => {
                                void handleUploadBrandAsset('main', e.target.files?.[0]);
                                e.target.value = '';
                              }}
                            />
                          </label>
                        </div>
                      </div>

                      {/* Sub Logo / Favicon */}
                      <div className="rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-[#0B1215] p-4 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-xs font-bold text-slate-900 dark:text-white">Sub Logo (Icon & Browser Favicon)</p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              Square icon (e.g. 192×192 px) used for browser tab, Google snippet & footer.
                            </p>
                          </div>
                          {draftSettings.subLogoUrl && (
                            <button
                              type="button"
                              onClick={() => setDraftSettings({ ...draftSettings, subLogoUrl: '' })}
                              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                            >
                              <X className="h-3 w-3" />
                              Clear
                            </button>
                          )}
                        </div>
                        <div className="flex items-center gap-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131D21] px-4 py-3 min-h-[64px]">
                          <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 px-3 py-1.5 max-w-full">
                            {draftSettings.subLogoUrl?.trim() && validateSafeUrl(draftSettings.subLogoUrl, true) ? (
                              <img
                                src={draftSettings.subLogoUrl}
                                alt="Browser tab preview"
                                className="h-4 w-4 rounded-sm object-cover shrink-0"
                              />
                            ) : (
                              <span className="h-4 w-4 rounded-sm bg-emerald-500 text-[10px] font-bold text-white flex items-center justify-center shrink-0">
                                {(draftSettings.siteName || 'P').charAt(0).toUpperCase()}
                              </span>
                            )}
                            <span className="text-[11px] font-medium text-slate-700 dark:text-slate-200 truncate max-w-[180px]">
                              {draftSettings.seoTitle || draftSettings.siteName}
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-400">Tab preview</span>
                        </div>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            value={draftSettings.subLogoUrl || ''}
                            onChange={(e) => setDraftSettings({ ...draftSettings, subLogoUrl: e.target.value })}
                            placeholder="https://... or upload icon"
                            className="flex-1 min-w-0 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131D21] px-3 py-2 text-xs text-slate-900 dark:text-white"
                          />
                          <label className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer whitespace-nowrap shrink-0">
                            <Upload className="h-3.5 w-3.5" />
                            <span>{uploadingAsset === 'sub' ? 'Processing...' : 'Upload Sub'}</span>
                            <input
                              type="file"
                              accept="image/png,image/webp,image/jpeg,image/svg+xml"
                              className="sr-only"
                              onChange={(e) => {
                                void handleUploadBrandAsset('sub', e.target.files?.[0]);
                                e.target.value = '';
                              }}
                            />
                          </label>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* GOOGLE SEO & TOP RANKING SETUP (Collapsible) */}
              <div className="border-t border-slate-100 dark:border-slate-800 pt-5 space-y-4">
                <button
                  type="button"
                  aria-expanded={openSections.seo}
                  onClick={() => toggleSection('seo')}
                  className="w-full flex items-center justify-between text-left cursor-pointer"
                >
                  <span className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
                    <Globe className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    Google SEO & Search Ranking Setup
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-slate-400 transition-transform ${
                      openSections.seo ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {openSections.seo && (
                  <div className="space-y-5">
                    {/* SEO Readiness Score + Live Google Snippet */}
                    <div className="grid gap-4 lg:grid-cols-2">
                      <div className="rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-[#0B1215] p-4 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-bold text-slate-900 dark:text-white">
                            Google Search Preview
                          </p>
                          <span className="text-[11px] font-medium text-slate-400">Live snippet</span>
                        </div>
                        <div className="rounded-xl bg-white dark:bg-[#131D21] p-4 border border-slate-200/80 dark:border-slate-800 space-y-1.5">
                          <div className="flex items-center gap-2">
                            {draftSettings.subLogoUrl?.trim() && validateSafeUrl(draftSettings.subLogoUrl, true) ? (
                              <img
                                src={draftSettings.subLogoUrl}
                                alt=""
                                className="h-5 w-5 rounded-full object-cover shrink-0 bg-slate-100"
                              />
                            ) : (
                              <span className="h-5 w-5 rounded-full bg-emerald-500 text-[10px] font-bold text-white flex items-center justify-center shrink-0">
                                {(draftSettings.siteName || 'P').charAt(0).toUpperCase()}
                              </span>
                            )}
                            <div className="min-w-0 leading-tight">
                              <p className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                                {draftSettings.siteName || 'PotoBox'}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {previewBaseUrl}
                              </p>
                            </div>
                          </div>
                          <p className="text-base font-medium text-[#1a0dab] dark:text-sky-400 leading-snug line-clamp-1">
                            {draftSettings.seoTitle || `${draftSettings.siteName} - Direct File Downloads`}
                          </p>
                          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2">
                            {draftSettings.seoDescription ||
                              'Add a clear 120–160 character meta description to improve Google click-through rate.'}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() =>
                              triggerTextDownload(
                                buildSitemapXml(draftSettings, categories, files, previewBaseUrl),
                                'sitemap.xml',
                                'application/xml;charset=utf-8'
                              )
                            }
                            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-emerald-600 hover:opacity-90 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                          >
                            <Download className="h-3.5 w-3.5" />
                            Download sitemap.xml
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              triggerTextDownload(
                                buildRobotsTxt(draftSettings, previewBaseUrl),
                                'robots.txt',
                                'text/plain;charset=utf-8'
                              )
                            }
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131D21] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Download className="h-3.5 w-3.5" />
                            Download robots.txt
                          </button>
                        </div>
                      </div>

                      <div className="rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-[#0B1215] p-4 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-bold text-slate-900 dark:text-white">
                            SEO Readiness Score
                          </p>
                          <span
                            className={`text-sm font-extrabold tabular-nums ${
                              seoReport.score >= 80
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : seoReport.score >= 55
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {seoReport.score}%
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              seoReport.score >= 80
                                ? 'bg-emerald-500'
                                : seoReport.score >= 55
                                ? 'bg-amber-500'
                                : 'bg-rose-500'
                            }`}
                            style={{ width: `${seoReport.score}%` }}
                          />
                        </div>
                        <ul className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                          {seoReport.items.map((item) => (
                            <li key={item.id} className="flex items-start gap-2 text-[11px]">
                              {item.passed ? (
                                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0 mt-0.5" />
                              ) : (
                                <AlertCircle className="h-3.5 w-3.5 text-amber-500 shrink-0 mt-0.5" />
                              )}
                              <div>
                                <p className="font-semibold text-slate-800 dark:text-slate-200 leading-tight">
                                  {item.label}
                                </p>
                                {!item.passed && (
                                  <p className="text-slate-500 dark:text-slate-400">{item.tip}</p>
                                )}
                              </div>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    {/* Core SEO Fields */}
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                            SEO Page Title
                          </label>
                          <span className="text-[11px] text-slate-400 tabular-nums">
                            {draftSettings.seoTitle.trim().length}/60 recommended
                          </span>
                        </div>
                        <input
                          value={draftSettings.seoTitle}
                          onChange={(e) => setDraftSettings({ ...draftSettings, seoTitle: e.target.value })}
                          maxLength={80}
                          placeholder="PotoBox — Fast & Free File Downloads"
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1215] px-3 py-2 text-sm text-slate-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Canonical Domain URL
                        </label>
                        <input
                          value={draftSettings.seoCanonicalUrl || ''}
                          onChange={(e) => setDraftSettings({ ...draftSettings, seoCanonicalUrl: e.target.value })}
                          placeholder="https://yourdomain.com"
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1215] px-3 py-2 text-sm text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                          Meta Description
                        </label>
                        <span className="text-[11px] text-slate-400 tabular-nums">
                          {draftSettings.seoDescription.trim().length}/160 recommended
                        </span>
                      </div>
                      <textarea
                        rows={2}
                        maxLength={200}
                        value={draftSettings.seoDescription}
                        onChange={(e) => setDraftSettings({ ...draftSettings, seoDescription: e.target.value })}
                        placeholder="Download verified apps, editing packs, and utilities without sign-in."
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1215] px-3 py-2 text-sm text-slate-900 dark:text-white"
                      />
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Target Keywords (comma-separated)
                        </label>
                        <input
                          value={draftSettings.seoKeywords || ''}
                          onChange={(e) => setDraftSettings({ ...draftSettings, seoKeywords: e.target.value })}
                          maxLength={260}
                          placeholder="free download, apk download, editing tools, software"
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1215] px-3 py-2 text-sm text-slate-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Twitter / X Handle
                        </label>
                        <input
                          value={draftSettings.seoTwitterHandle || ''}
                          onChange={(e) => setDraftSettings({ ...draftSettings, seoTwitterHandle: e.target.value })}
                          maxLength={60}
                          placeholder="@potobox"
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1215] px-3 py-2 text-sm text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>

                    {/* Verification Codes */}
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Google Search Console Verification Code
                        </label>
                        <input
                          value={draftSettings.seoGoogleVerification || ''}
                          onChange={(e) =>
                            setDraftSettings({ ...draftSettings, seoGoogleVerification: e.target.value })
                          }
                          maxLength={160}
                          placeholder='Paste code or full <meta name="google-site-verification" ...>'
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1215] px-3 py-2 text-sm text-slate-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Bing Webmaster Verification Code
                        </label>
                        <input
                          value={draftSettings.seoBingVerification || ''}
                          onChange={(e) =>
                            setDraftSettings({ ...draftSettings, seoBingVerification: e.target.value })
                          }
                          maxLength={160}
                          placeholder="Optional msvalidate.01 token"
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1215] px-3 py-2 text-sm text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>

                    {/* Social Share / OG Banner Image */}
                    <div className="space-y-2">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Social Share / Open Graph Image (1200×630 recommended)
                      </label>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          value={draftSettings.seoOgImage || ''}
                          onChange={(e) => setDraftSettings({ ...draftSettings, seoOgImage: e.target.value })}
                          placeholder="https://yourdomain.com/og-banner.jpg or upload"
                          className="flex-1 min-w-0 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1215] px-3 py-2 text-sm text-slate-900 dark:text-white"
                        />
                        <label className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131D21] px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0">
                          <Upload className="h-3.5 w-3.5" />
                          <span>{uploadingAsset === 'og' ? 'Processing...' : 'Upload OG Image'}</span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            className="sr-only"
                            onChange={(e) => {
                              void handleUploadBrandAsset('og', e.target.files?.[0]);
                              e.target.value = '';
                            }}
                          />
                        </label>
                        {draftSettings.seoOgImage && (
                          <button
                            type="button"
                            onClick={() => setDraftSettings({ ...draftSettings, seoOgImage: '' })}
                            className="inline-flex items-center justify-center rounded-xl border border-rose-200 dark:border-rose-900/60 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                      {draftSettings.seoOgImage?.trim() && validateSafeUrl(draftSettings.seoOgImage, true) && (
                        <img
                          src={draftSettings.seoOgImage}
                          alt="Social share preview"
                          className="h-24 w-auto rounded-xl border border-slate-200 dark:border-slate-700 object-cover mt-1"
                        />
                      )}
                    </div>

                    {/* Robots Indexing Controls */}
                    <div className="flex flex-wrap gap-6 text-xs font-medium text-slate-700 dark:text-slate-300">
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draftSettings.seoAllowIndex !== false}
                          onChange={(e) => setDraftSettings({ ...draftSettings, seoAllowIndex: e.target.checked })}
                          className="rounded accent-emerald-600"
                        />
                        Allow Google to index this site (index)
                      </label>
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draftSettings.seoAllowFollow !== false}
                          onChange={(e) => setDraftSettings({ ...draftSettings, seoAllowFollow: e.target.checked })}
                          className="rounded accent-emerald-600"
                        />
                        Allow search engines to follow links (follow)
                      </label>
                    </div>

                    {/* Practical Google Submission Note */}
                    <div className="rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/60 p-4 text-xs text-slate-700 dark:text-slate-300 space-y-1.5">
                      <p className="font-bold text-emerald-900 dark:text-emerald-300 flex items-center gap-1.5">
                        <ExternalLink className="h-3.5 w-3.5" />
                        Google Search Console Submission Checklist
                      </p>
                      <ol className="list-decimal list-inside space-y-1 text-[11px] leading-relaxed">
                        <li>Set your live HTTPS Canonical Domain URL and paste your Google verification meta code above, then save.</li>
                        <li>Download <strong>sitemap.xml</strong> & <strong>robots.txt</strong> and place them in your deployed site&apos;s root folder (<code>/public</code>).</li>
                        <li>Verify ownership in Google Search Console, submit <code>/sitemap.xml</code>, and keep updating rich descriptions, tags, and fast-loading logos.</li>
                      </ol>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Note: Technical SEO, structured Schema.org data, and sitemaps maximize indexing readiness; rankings themselves depend on content quality, speed, and backlinks over time.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* SYSTEM SETTINGS (Collapsible) */}
              <div className="border-t border-slate-100 dark:border-slate-800 pt-5 space-y-4">
                <button
                  type="button"
                  aria-expanded={openSections.system}
                  onClick={() => toggleSection('system')}
                  className="w-full flex items-center justify-between text-left cursor-pointer"
                >
                  <span className="text-base font-bold text-slate-900 dark:text-white">System & Footer Settings</span>
                  <ChevronDown
                    className={`h-4 w-4 text-slate-400 transition-transform ${
                      openSections.system ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {openSections.system && (
                  <div className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Download Ad Timer (seconds)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={30}
                          value={draftSettings.adCountdownSeconds}
                          onChange={(e) =>
                            setDraftSettings({
                              ...draftSettings,
                              adCountdownSeconds: Math.max(0, Math.min(30, Number(e.target.value) || 0)),
                            })
                          }
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1215] px-3 py-2 text-sm text-slate-900 dark:text-white tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Footer Copyright
                        </label>
                        <input
                          value={draftSettings.footerCopyright || ''}
                          onChange={(e) => setDraftSettings({ ...draftSettings, footerCopyright: e.target.value })}
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1215] px-3 py-2 text-sm text-slate-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Developer Credit
                        </label>
                        <input
                          value={draftSettings.developerCredit || ''}
                          onChange={(e) => setDraftSettings({ ...draftSettings, developerCredit: e.target.value })}
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1215] px-3 py-2 text-sm text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-6 text-xs font-medium text-slate-700 dark:text-slate-300">
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draftSettings.enableAds}
                          onChange={(e) => setDraftSettings({ ...draftSettings, enableAds: e.target.checked })}
                          className="rounded accent-emerald-600"
                        />
                        Enable Ads Globally
                      </label>
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draftSettings.enableVisitPopup}
                          onChange={(e) => setDraftSettings({ ...draftSettings, enableVisitPopup: e.target.checked })}
                          className="rounded accent-emerald-600"
                        />
                        Show Pop-up Notification on Visit / Refresh
                      </label>
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(draftSettings.maintenanceMode)}
                          onChange={(e) => setDraftSettings({ ...draftSettings, maintenanceMode: e.target.checked })}
                          className="rounded accent-emerald-600"
                        />
                        Maintenance Notice
                      </label>
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draftSettings.enableCookieBanner !== false}
                          onChange={(e) => setDraftSettings({ ...draftSettings, enableCookieBanner: e.target.checked })}
                          className="rounded accent-emerald-600"
                        />
                        Cookie / Privacy Consent Banner
                      </label>
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(draftSettings.enableAdBlockNotice)}
                          onChange={(e) => setDraftSettings({ ...draftSettings, enableAdBlockNotice: e.target.checked })}
                          className="rounded accent-emerald-600"
                        />
                        Soft Ad-Blocker Notice
                      </label>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2 pt-2">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Default Language
                        </label>
                        <select
                          value={draftSettings.defaultLanguage || 'en'}
                          onChange={(e) => setDraftSettings({ ...draftSettings, defaultLanguage: e.target.value as Language })}
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1215] px-3 py-2 text-sm text-slate-900 dark:text-white"
                        >
                          <option value="en">English (EN)</option>
                          <option value="bn">বাংলা (BN)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Public Contact Email (shown in Contact info)
                        </label>
                        <input
                          type="email"
                          value={draftSettings.contactEmail || ''}
                          onChange={(e) => setDraftSettings({ ...draftSettings, contactEmail: e.target.value })}
                          maxLength={160}
                          placeholder="admin@yourdomain.com"
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1215] px-3 py-2 text-sm text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>
                    {/* Private Secret Admin Link (visible only inside authenticated console) */}
                    <div className="mt-4 rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 p-4 space-y-2">
                      <p className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                        Private Console Access Link (Hidden from Public Visitors)
                      </p>
                      <p className="text-xs text-emerald-800/80 dark:text-emerald-300/80">
                        All Admin buttons are hidden from public pages. Bookmark this URL to open this console anytime. Real protection is enforced by Google Sign-In, verified email, Firestore security rules, failed-attempt lockout, and 30-minute idle auto-sign-out.
                      </p>
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <code className="rounded-lg bg-white dark:bg-[#0B1215] border border-emerald-200 dark:border-emerald-800 px-3 py-1.5 text-xs font-mono text-slate-800 dark:text-slate-100 break-all">
                          {typeof window !== 'undefined'
                            ? `${window.location.origin}${window.location.pathname}${buildAdminRouteHash(getConfiguredAdminRouteSlug())}`
                            : buildAdminRouteHash(getConfiguredAdminRouteSlug())}
                        </code>
                        <button
                          type="button"
                          onClick={async () => {
                            const url = `${window.location.origin}${window.location.pathname}${buildAdminRouteHash(getConfiguredAdminRouteSlug())}`;
                            try {
                              await navigator.clipboard.writeText(url);
                              flash('Private console link copied.');
                            } catch {
                              flash('Select and copy the URL shown above.');
                            }
                          }}
                          className="rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                        >
                          Copy Secret Link
                        </button>
                      </div>
                      {adminRole === 'editor' && (
                        <p className="text-xs font-semibold text-amber-700 dark:text-amber-300 pt-1">
                          Editor role: global SEO, Ads, and Settings changes require an Owner or Full Admin account.
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={adminRole === 'editor'}
                className="rounded-xl bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                Save All Settings
              </button>
            </form>
          )}
        </main>
      </div>

      <AdminFileModal
        key={editingFile?.id || 'new-file'}
        open={fileModalOpen}
        editingFile={editingFile}
        categories={categories}
        adminUid={user.uid}
        onClose={() => setFileModalOpen(false)}
        onSave={async (data, isNew, autoNotify, sessionBlob) => {
          await onSaveFile(data, isNew, autoNotify, sessionBlob);
          flash(isNew ? 'File uploaded successfully.' : 'File updated successfully.');
        }}
      />
    </div>
  );
}
