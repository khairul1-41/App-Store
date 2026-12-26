export type AdminEmailRole = 'admin' | 'owner' | 'editor';

export type Language = 'en' | 'bn';

export type CatalogSortKey = 'latest' | 'popular' | 'rating' | 'size';

export type CategoryColorKey =
  | 'amber'
  | 'violet'
  | 'sky'
  | 'rose'
  | 'coral'
  | 'emerald';

export type CategoryIconKey =
  | 'video'
  | 'image'
  | 'film'
  | 'users'
  | 'trophy'
  | 'play'
  | 'music'
  | 'wrench';

export type FileIconStyle =
  | 'cut'
  | 'cinema'
  | 'lens'
  | 'enhance'
  | 'tube'
  | 'motion'
  | 'wave'
  | 'shield'
  | 'cloud'
  | 'spark'
  | 'frame'
  | 'launcher'
  | 'archive'
  | 'doc';

export type NotificationType = 'new_file' | 'update' | 'promo' | 'info';

export type AdPlacement =
  | 'top_banner'
  | 'between_categories'
  | 'file_detail_inline'
  | 'download_interstitial'
  | 'footer_banner'
  | 'sticky_bottom';

export type AdType = 'sponsored' | 'image_banner' | 'adsense' | 'html_code' | 'iframe_url';

export type AdNetwork = 'Direct' | 'AdSense' | 'Adsterra' | 'PropellerAds' | 'Monetag' | 'Custom';

export type AdDeviceTarget = 'all' | 'desktop' | 'mobile';

export type AdsenseFormat = 'auto' | 'rectangle' | 'horizontal' | 'vertical' | 'fluid';

export type ActivityAction =
  | 'visit'
  | 'view_file'
  | 'download'
  | 'review'
  | 'like'
  | 'search'
  | 'admin_upload'
  | 'admin_update'
  | 'admin_delete';

export interface Category {
  id: string;
  name: string;
  slug: string;
  icon: CategoryIconKey;
  color: CategoryColorKey;
  order: number;
  createdAt?: unknown;
}

export interface DownloadFile {
  id: string;
  title: string;
  slug: string;
  categoryId: string;
  categoryName: string;
  version: string;
  format: string;
  sizeBytes: number;
  sizeLabel: string;
  downloadUrl: string;
  fileName: string;
  iconStyle: FileIconStyle;
  iconImage?: string;
  bannerImage?: string;
  gallery?: string[];
  description: string;
  whatsNew?: string;
  installHelp?: string;
  tags?: string[];
  featured: boolean;
  popular: boolean;
  isNew: boolean;
  downloads: number;
  views: number;
  likes: number;
  ratingSum: number;
  ratingCount: number;
  mirrorLinks?: MirrorLink[];
  versionHistory?: VersionEntry[];
  sha256?: string;
  verifiedDate?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MirrorLink {
  label: string;
  url: string;
}

export interface VersionEntry {
  version: string;
  date: string;
  notes: string;
  url?: string;
}

export interface Review {
  id: string;
  fileId: string;
  authorName: string;
  rating: number;
  comment: string;
  createdAt?: unknown;
  createdAtMs?: number;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  type: NotificationType;
  targetFileId?: string;
  ctaLabel?: string;
  showAsPopup: boolean;
  active: boolean;
  createdAt?: unknown;
  createdAtMs?: number;
}

export interface AdUnit {
  id: string;
  name: string;
  placement: AdPlacement;
  adType?: AdType;
  network?: string;
  headline: string;
  body: string;
  ctaText: string;
  targetUrl: string;
  imageUrl?: string;
  sponsorName?: string;
  adCode?: string;
  adsenseSlotId?: string;
  adsenseFormat?: AdsenseFormat;
  embedUrl?: string;
  deviceTarget?: AdDeviceTarget;
  codeHeight?: number;
  dismissible?: boolean;
  hideLabel?: boolean;
  active: boolean;
  impressions?: number;
  clicks?: number;
  updatedAt?: unknown;
}

export interface SiteSettings {
  siteName: string;
  tagline?: string;
  mainLogoUrl?: string;
  subLogoUrl?: string;
  footerCopyright?: string;
  developerCredit?: string;
  defaultTheme?: 'light' | 'dark';
  adCountdownSeconds: number;
  enableAds: boolean;
  adSkipButtonEnabled?: boolean;
  adsensePublisherId?: string;
  adAutoAdsEnabled?: boolean;
  adsTxtContent?: string;
  adHeadMetaTags?: string;
  adCustomGlobalCode?: string;
  enableVisitPopup: boolean;
  maintenanceMode?: boolean;
  seoTitle: string;
  seoDescription: string;
  seoKeywords?: string;
  seoCanonicalUrl?: string;
  seoOgImage?: string;
  seoGoogleVerification?: string;
  seoBingVerification?: string;
  seoTwitterHandle?: string;
  seoAllowIndex?: boolean;
  seoAllowFollow?: boolean;
  socialYoutube?: string;
  socialTelegram?: string;
  socialFacebook?: string;
  socialTiktok?: string;
  socialInstagram?: string;
  enableCookieBanner?: boolean;
  enableAdBlockNotice?: boolean;
  defaultLanguage?: Language;
  contactEmail?: string;
  updatedAt?: unknown;
}

export interface SiteStats {
  totalVisits: number;
  totalDownloads: number;
  totalViews: number;
  totalReviews: number;
  updatedAt?: unknown;
}

export interface ActivityLog {
  id: string;
  action: ActivityAction;
  targetId: string;
  targetTitle: string;
  deviceType: string;
  createdAt?: unknown;
  createdAtMs?: number;
}

export type AppView =
  | { name: 'home' }
  | { name: 'category'; categoryId: string }
  | { name: 'detail'; fileId: string }
  | { name: 'admin' };

export type InfoDocType = 'terms' | 'privacy' | 'dmca' | 'about' | 'contact' | null;

export type ReportStatus = 'open' | 'resolved';
export type RequestStatus = 'pending' | 'added' | 'closed';
export type ContactKind = 'contact' | 'dmca';

export interface BrokenReport {
  id: string;
  fileId: string;
  fileTitle: string;
  reason: string;
  details: string;
  status: ReportStatus;
  createdAt?: unknown;
  createdAtMs?: number;
}

export interface FileRequest {
  id: string;
  title: string;
  categoryName: string;
  format: string;
  notes: string;
  status: RequestStatus;
  createdAt?: unknown;
  createdAtMs?: number;
}

export interface ContactMessage {
  id: string;
  kind: ContactKind;
  senderName: string;
  senderEmail: string;
  subject: string;
  message: string;
  targetUrl?: string;
  status: ReportStatus;
  createdAt?: unknown;
  createdAtMs?: number;
}

export interface AdminMember {
  id: string;
  email: string;
  role: AdminEmailRole;
  addedAt?: unknown;
  addedAtMs?: number;
}

export interface BackupPayload {
  schemaVersion: number;
  exportedAt: string;
  categories: Category[];
  files: DownloadFile[];
  notifications: AppNotification[];
  ads: AdUnit[];
  settings?: SiteSettings;
}

export const BOOTSTRAPPED_ADMIN_EMAIL = 'lofimusic492@gmail.com';
