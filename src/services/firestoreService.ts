import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { signInWithPopup, signOut } from 'firebase/auth';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import {
  DEFAULT_SETTINGS,
  DEFAULT_STATS,
  SEED_ADS,
  SEED_CATEGORIES,
  SEED_FILES,
  SEED_NOTIFICATIONS,
  SEED_REVIEWS,
} from '../data/seedData';
import type {
  ActivityAction,
  ActivityLog,
  AdminEmailRole,
  AdminMember,
  AdUnit,
  AppNotification,
  BackupPayload,
  BrokenReport,
  Category,
  ContactKind,
  ContactMessage,
  DownloadFile,
  FileRequest,
  ReportStatus,
  RequestStatus,
  Review,
  SiteSettings,
  SiteStats,
} from '../types';
import { detectDeviceLabel, makeSafeId, validateSafeUrl } from '../utils/fileHelpers';
import {
  parseSafeAdMetaTags,
  sanitizeAdsensePublisherId,
  sanitizeAdsenseSlotId,
} from '../utils/adHelpers';
import {
  sanitizeMirrorLinks,
  sanitizeSha256,
  sanitizeVersionHistory,
} from '../utils/proHelpers';
import { buildRobotsDirective, extractVerificationToken } from '../utils/seoHelpers';

function tsToMs(val: unknown): number {
  if (!val) return Date.now();
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  if (typeof val === 'object' && val !== null && 'seconds' in val) {
    return Number((val as { seconds: number }).seconds) * 1000;
  }
  return Date.now();
}

export async function signInAdminWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export async function signOutAdmin() {
  return signOut(auth);
}

export async function getAdminRole(
  userEmail?: string | null,
  uid?: string | null,
  emailVerified = false
): Promise<AdminEmailRole | null> {
  if (!uid) return null;
  if (emailVerified && userEmail && userEmail.toLowerCase() === 'lofimusic492@gmail.com') {
    return 'owner';
  }
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    if (!snap.exists()) return null;
    const role = snap.data()?.role;
    if (role === 'owner' || role === 'admin' || role === 'editor') return role;
    return 'editor';
  } catch {
    return null;
  }
}

export async function checkIsAdminUser(
  userEmail?: string | null,
  uid?: string | null,
  emailVerified = false
): Promise<boolean> {
  const role = await getAdminRole(userEmail, uid, emailVerified);
  return role !== null;
}

// Public catalog reads (bounded with limit)
export async function fetchCategories(): Promise<Category[]> {
  try {
    const q = query(collection(db, 'categories'), orderBy('order', 'asc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Category, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'categories');
  }
}

export async function fetchFiles(): Promise<DownloadFile[]> {
  try {
    const q = query(collection(db, 'files'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DownloadFile, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'files');
  }
}

export async function fetchReviews(fileId?: string): Promise<Review[]> {
  try {
    const q = fileId
      ? query(collection(db, 'reviews'), where('fileId', '==', fileId), limit(100))
      : query(collection(db, 'reviews'), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data() as Omit<Review, 'id'>;
        return {
          id: d.id,
          ...data,
          createdAtMs: tsToMs(data.createdAt),
        };
      })
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'reviews');
  }
}

export async function fetchNotifications(): Promise<AppNotification[]> {
  try {
    const q = query(collection(db, 'notifications'), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data() as Omit<AppNotification, 'id'>;
        return {
          id: d.id,
          ...data,
          createdAtMs: tsToMs(data.createdAt),
        };
      })
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'notifications');
  }
}

export async function fetchAds(): Promise<AdUnit[]> {
  try {
    const q = query(collection(db, 'ads'), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AdUnit, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'ads');
  }
}

export async function fetchSettings(): Promise<SiteSettings | null> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'global'));
    if (!snap.exists()) return null;
    return snap.data() as SiteSettings;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'settings/global');
  }
}

export async function fetchSiteStats(): Promise<SiteStats | null> {
  try {
    const snap = await getDoc(doc(db, 'siteStats', 'global'));
    if (!snap.exists()) return null;
    return snap.data() as SiteStats;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'siteStats/global');
  }
}

export async function fetchActivityLogs(): Promise<ActivityLog[]> {
  try {
    const q = query(collection(db, 'activityLogs'), limit(150));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data() as Omit<ActivityLog, 'id'>;
        return {
          id: d.id,
          ...data,
          createdAtMs: tsToMs(data.createdAt),
        };
      })
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'activityLogs');
  }
}

// Public non-authenticated tracking & interactions
export async function recordActivityLog(action: ActivityAction, targetId: string, targetTitle: string) {
  try {
    const id = makeSafeId('act');
    await setDoc(doc(db, 'activityLogs', id), {
      action,
      targetId: targetId.slice(0, 128),
      targetTitle: targetTitle.slice(0, 160),
      deviceType: detectDeviceLabel(),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal analytics write
  }
}

export async function incrementGlobalStat(field: 'totalVisits' | 'totalDownloads' | 'totalViews' | 'totalReviews') {
  const ref = doc(db, 'siteStats', 'global');
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        totalVisits: field === 'totalVisits' ? 1 : 0,
        totalDownloads: field === 'totalDownloads' ? 1 : 0,
        totalViews: field === 'totalViews' ? 1 : 0,
        totalReviews: field === 'totalReviews' ? 1 : 0,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        [field]: increment(1),
        updatedAt: serverTimestamp(),
      });
    }
  } catch {
    // Non-fatal for offline/unseeded preview
  }
}

export async function incrementFileMetric(fileId: string, field: 'downloads' | 'views' | 'likes') {
  try {
    await updateDoc(doc(db, 'files', fileId), {
      [field]: increment(1),
    });
  } catch {
    // Safe fallback if file only exists in local starter catalog
  }
}

export async function submitGuestReview(
  fileId: string,
  authorName: string,
  rating: number,
  comment: string,
  fileTitle: string
): Promise<Review> {
  const safeRating = Math.min(5, Math.max(1, Math.round(rating)));
  const cleanName = authorName.trim().slice(0, 60);
  const cleanComment = comment.trim().slice(0, 600);
  const id = makeSafeId('rev');

  const reviewDoc = {
    fileId,
    authorName: cleanName,
    rating: safeRating,
    comment: cleanComment,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'reviews', id), reviewDoc);
    await updateDoc(doc(db, 'files', fileId), {
      ratingSum: increment(safeRating),
      ratingCount: increment(1),
    });
    await incrementGlobalStat('totalReviews');
    await recordActivityLog('review', fileId, fileTitle);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `reviews/${id}`);
  }

  return {
    id,
    fileId,
    authorName: cleanName,
    rating: safeRating,
    comment: cleanComment,
    createdAtMs: Date.now(),
  };
}

// Admin CRUD Operations
export async function saveFileAdmin(
  fileData: Omit<DownloadFile, 'createdAt' | 'updatedAt'>,
  isNewDoc: boolean,
  autoNotify = false
) {
  const ref = doc(db, 'files', fileData.id);
  const cleanGallery = (fileData.gallery || [])
    .filter((u) => typeof u === 'string' && u.trim().length > 0 && validateSafeUrl(u, true))
    .slice(0, 6);
  const cleanTags = (fileData.tags || [])
    .map((t) => t.trim().slice(0, 24))
    .filter(Boolean)
    .slice(0, 8);

  const payload: Record<string, unknown> = {
    title: fileData.title.trim().slice(0, 120),
    slug: fileData.slug.slice(0, 140),
    categoryId: fileData.categoryId.slice(0, 64),
    categoryName: fileData.categoryName.slice(0, 48),
    version: fileData.version.trim().slice(0, 32) || '1.0.0',
    format: fileData.format.trim().toUpperCase().slice(0, 20) || 'FILE',
    sizeBytes: Math.max(0, Math.floor(fileData.sizeBytes || 0)),
    sizeLabel: fileData.sizeLabel.slice(0, 24) || '0 B',
    downloadUrl: fileData.downloadUrl.trim().slice(0, 1000),
    fileName: fileData.fileName.trim().slice(0, 180) || 'download.bin',
    iconStyle: fileData.iconStyle,
    description: fileData.description.trim().slice(0, 4000),
    featured: Boolean(fileData.featured),
    popular: Boolean(fileData.popular),
    isNew: Boolean(fileData.isNew),
    downloads: Math.max(0, Math.floor(fileData.downloads || 0)),
    views: Math.max(0, Math.floor(fileData.views || 0)),
    likes: Math.max(0, Math.floor(fileData.likes || 0)),
    ratingSum: Math.max(0, Math.floor(fileData.ratingSum || 0)),
    ratingCount: Math.max(0, Math.floor(fileData.ratingCount || 0)),
    createdBy: fileData.createdBy.slice(0, 128),
    updatedAt: serverTimestamp(),
  };

  const cleanMirrors = sanitizeMirrorLinks(fileData.mirrorLinks);
  const cleanHistory = sanitizeVersionHistory(fileData.versionHistory);
  const cleanSha = sanitizeSha256(fileData.sha256);
  const cleanVerified = (fileData.verifiedDate || '').trim().slice(0, 32);

  if (fileData.iconImage) payload.iconImage = fileData.iconImage.slice(0, 120000);
  if (fileData.bannerImage) payload.bannerImage = fileData.bannerImage.slice(0, 180000);
  if (cleanGallery.length > 0) payload.gallery = cleanGallery;
  if (fileData.whatsNew?.trim()) payload.whatsNew = fileData.whatsNew.trim().slice(0, 2000);
  if (fileData.installHelp?.trim()) payload.installHelp = fileData.installHelp.trim().slice(0, 2000);
  if (cleanTags.length > 0) payload.tags = cleanTags;
  if (cleanMirrors.length > 0) payload.mirrorLinks = cleanMirrors;
  if (cleanHistory.length > 0) payload.versionHistory = cleanHistory;
  if (cleanSha) payload.sha256 = cleanSha;
  if (cleanVerified) payload.verifiedDate = cleanVerified;

  try {
    if (isNewDoc) {
      payload.createdAt = serverTimestamp();
      await setDoc(ref, payload);
      await recordActivityLog('admin_upload', fileData.id, fileData.title);

      if (autoNotify) {
        const notifId = makeSafeId('notif');
        await setDoc(doc(db, 'notifications', notifId), {
          title: `New File: ${fileData.title}`.slice(0, 100),
          message: `Version ${fileData.version} (${fileData.format}, ${fileData.sizeLabel}) is now available for direct download.`.slice(0, 360),
          type: 'new_file',
          targetFileId: fileData.id,
          ctaLabel: 'Download Now',
          showAsPopup: true,
          active: true,
          createdAt: serverTimestamp(),
        });
      }
    } else {
      await updateDoc(ref, payload);
      await recordActivityLog('admin_update', fileData.id, fileData.title);
    }
  } catch (error) {
    handleFirestoreError(error, isNewDoc ? OperationType.CREATE : OperationType.UPDATE, `files/${fileData.id}`);
  }
}

export async function deleteFileAdmin(fileId: string, title: string) {
  try {
    await deleteDoc(doc(db, 'files', fileId));
    await recordActivityLog('admin_delete', fileId, title);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `files/${fileId}`);
  }
}

export async function saveCategoryAdmin(cat: Category, isNew: boolean) {
  try {
    const ref = doc(db, 'categories', cat.id);
    if (isNew) {
      await setDoc(ref, {
        name: cat.name.trim().slice(0, 48),
        slug: cat.slug.slice(0, 48),
        icon: cat.icon,
        color: cat.color,
        order: Math.max(0, Math.min(9999, Math.floor(cat.order))),
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        name: cat.name.trim().slice(0, 48),
        slug: cat.slug.slice(0, 48),
        icon: cat.icon,
        color: cat.color,
        order: Math.max(0, Math.min(9999, Math.floor(cat.order))),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, `categories/${cat.id}`);
  }
}

export async function deleteCategoryAdmin(catId: string) {
  try {
    await deleteDoc(doc(db, 'categories', catId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `categories/${catId}`);
  }
}

export async function saveNotificationAdmin(notif: AppNotification, isNew: boolean) {
  try {
    const ref = doc(db, 'notifications', notif.id);
    const base: Record<string, unknown> = {
      title: notif.title.trim().slice(0, 100),
      message: notif.message.trim().slice(0, 360),
      type: notif.type,
      showAsPopup: Boolean(notif.showAsPopup),
      active: Boolean(notif.active),
    };
    if (notif.targetFileId?.trim()) base.targetFileId = notif.targetFileId.trim().slice(0, 128);
    if (notif.ctaLabel?.trim()) base.ctaLabel = notif.ctaLabel.trim().slice(0, 40);

    if (isNew) {
      base.createdAt = serverTimestamp();
      await setDoc(ref, base);
    } else {
      await updateDoc(ref, base);
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, `notifications/${notif.id}`);
  }
}

export async function deleteNotificationAdmin(notifId: string) {
  try {
    await deleteDoc(doc(db, 'notifications', notifId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `notifications/${notifId}`);
  }
}

export async function saveAdAdmin(ad: AdUnit) {
  try {
    const ref = doc(db, 'ads', ad.id);
    const cleanImg = (ad.imageUrl || '').trim();
    const cleanEmbed = (ad.embedUrl || '').trim();
    const cleanTarget = (ad.targetUrl || '').trim();
    const payload: Record<string, unknown> = {
      name: ad.name.trim().slice(0, 80),
      placement: ad.placement,
      adType: ad.adType || 'sponsored',
      network: (ad.network || 'Direct').trim().slice(0, 40),
      headline: ad.headline.trim().slice(0, 120),
      body: ad.body.trim().slice(0, 280),
      ctaText: ad.ctaText.trim().slice(0, 40),
      targetUrl: cleanTarget && validateSafeUrl(cleanTarget) ? cleanTarget.slice(0, 1000) : '',
      deviceTarget: ad.deviceTarget === 'desktop' || ad.deviceTarget === 'mobile' ? ad.deviceTarget : 'all',
      codeHeight: Math.max(0, Math.min(600, Math.floor(Number(ad.codeHeight) || 0))),
      dismissible: Boolean(ad.dismissible),
      hideLabel: Boolean(ad.hideLabel),
      active: Boolean(ad.active),
      impressions: Math.max(0, Math.floor(Number(ad.impressions) || 0)),
      clicks: Math.max(0, Math.floor(Number(ad.clicks) || 0)),
      updatedAt: serverTimestamp(),
    };
    if (cleanImg && validateSafeUrl(cleanImg, true)) payload.imageUrl = cleanImg.slice(0, 120000);
    if (ad.sponsorName?.trim()) payload.sponsorName = ad.sponsorName.trim().slice(0, 60);
    if (ad.adCode?.trim()) payload.adCode = ad.adCode.slice(0, 10000);
    const slot = sanitizeAdsenseSlotId(ad.adsenseSlotId);
    if (slot) payload.adsenseSlotId = slot;
    if (ad.adsenseFormat?.trim()) payload.adsenseFormat = ad.adsenseFormat.trim().slice(0, 32);
    if (cleanEmbed && validateSafeUrl(cleanEmbed)) payload.embedUrl = cleanEmbed.slice(0, 1000);
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `ads/${ad.id}`);
  }
}

export async function incrementAdMetric(adId: string, field: 'impressions' | 'clicks') {
  try {
    await updateDoc(doc(db, 'ads', adId), {
      [field]: increment(1),
    });
  } catch {
    // Non-fatal fallback for unseeded/local ads
  }
}

export async function deleteAdAdmin(adId: string) {
  try {
    await deleteDoc(doc(db, 'ads', adId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `ads/${adId}`);
  }
}

export async function deleteReviewAdmin(reviewId: string) {
  try {
    await deleteDoc(doc(db, 'reviews', reviewId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `reviews/${reviewId}`);
  }
}

export async function saveSettingsAdmin(settings: SiteSettings) {
  try {
    const cleanMainLogo = (settings.mainLogoUrl || '').trim();
    const cleanSubLogo = (settings.subLogoUrl || '').trim();
    const cleanOgImage = (settings.seoOgImage || '').trim();
    const payload: Record<string, unknown> = {
      siteName: settings.siteName.trim().slice(0, 60) || 'PotoBox',
      tagline: (settings.tagline || '').trim().slice(0, 160),
      mainLogoUrl: cleanMainLogo && validateSafeUrl(cleanMainLogo, true) ? cleanMainLogo.slice(0, 100000) : '',
      subLogoUrl: cleanSubLogo && validateSafeUrl(cleanSubLogo, true) ? cleanSubLogo.slice(0, 60000) : '',
      footerCopyright: (settings.footerCopyright || '').trim().slice(0, 120),
      developerCredit: (settings.developerCredit || '').trim().slice(0, 120),
      defaultTheme: settings.defaultTheme === 'dark' ? 'dark' : 'light',
      adCountdownSeconds: Math.max(0, Math.min(30, Math.floor(settings.adCountdownSeconds || 0))),
      enableAds: Boolean(settings.enableAds),
      adSkipButtonEnabled: settings.adSkipButtonEnabled !== false,
      adsensePublisherId: sanitizeAdsensePublisherId(settings.adsensePublisherId),
      adAutoAdsEnabled: Boolean(settings.adAutoAdsEnabled),
      adsTxtContent: (settings.adsTxtContent || '').slice(0, 5000),
      adHeadMetaTags: (settings.adHeadMetaTags || '').slice(0, 4000),
      adCustomGlobalCode: (settings.adCustomGlobalCode || '').slice(0, 10000),
      enableVisitPopup: Boolean(settings.enableVisitPopup),
      maintenanceMode: Boolean(settings.maintenanceMode),
      seoTitle: settings.seoTitle.trim().slice(0, 80) || settings.siteName.trim().slice(0, 60),
      seoDescription: settings.seoDescription.trim().slice(0, 200),
      seoKeywords: (settings.seoKeywords || '').trim().slice(0, 260),
      seoCanonicalUrl: (settings.seoCanonicalUrl || '').trim().slice(0, 300),
      seoOgImage: cleanOgImage && validateSafeUrl(cleanOgImage, true) ? cleanOgImage.slice(0, 120000) : '',
      seoGoogleVerification: extractVerificationToken(settings.seoGoogleVerification),
      seoBingVerification: extractVerificationToken(settings.seoBingVerification),
      seoTwitterHandle: (settings.seoTwitterHandle || '').trim().slice(0, 60),
      seoAllowIndex: settings.seoAllowIndex !== false,
      seoAllowFollow: settings.seoAllowFollow !== false,
      socialYoutube: (settings.socialYoutube || '').trim().slice(0, 300),
      socialTelegram: (settings.socialTelegram || '').trim().slice(0, 300),
      socialFacebook: (settings.socialFacebook || '').trim().slice(0, 300),
      socialTiktok: (settings.socialTiktok || '').trim().slice(0, 300),
      socialInstagram: (settings.socialInstagram || '').trim().slice(0, 300),
      enableCookieBanner: settings.enableCookieBanner !== false,
      enableAdBlockNotice: Boolean(settings.enableAdBlockNotice),
      defaultLanguage: settings.defaultLanguage === 'bn' ? 'bn' : 'en',
      contactEmail: (settings.contactEmail || '').trim().slice(0, 160),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'settings', 'global'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/global');
  }
}

export async function syncStarterCatalogToFirestore(adminUid: string) {
  try {
    const batch = writeBatch(db);
    for (const cat of SEED_CATEGORIES) {
      batch.set(doc(db, 'categories', cat.id), { ...cat, createdAt: serverTimestamp() });
    }
    for (const file of SEED_FILES) {
      const { id, ...rest } = file;
      batch.set(doc(db, 'files', id), {
        ...rest,
        createdBy: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const notif of SEED_NOTIFICATIONS) {
      const { id, createdAtMs: _ignore, ...rest } = notif;
      void _ignore;
      batch.set(doc(db, 'notifications', id), { ...rest, createdAt: serverTimestamp() });
    }
    for (const ad of SEED_ADS) {
      const { id, ...rest } = ad;
      batch.set(doc(db, 'ads', id), { ...rest, updatedAt: serverTimestamp() });
    }
    batch.set(doc(db, 'settings', 'global'), { ...DEFAULT_SETTINGS, updatedAt: serverTimestamp() });
    batch.set(doc(db, 'siteStats', 'global'), { ...DEFAULT_STATS, updatedAt: serverTimestamp() });
    await batch.commit();

    // Seed sample reviews after files commit so exists() check passes
    for (const rev of SEED_REVIEWS) {
      const { id, createdAtMs: _ignore, ...rest } = rev;
      void _ignore;
      await setDoc(doc(db, 'reviews', id), { ...rest, createdAt: serverTimestamp() });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'starter-catalog');
  }
}

// Dynamic SEO head & favicon synchronization
export function applySeoToDocument(settings: SiteSettings) {
  if (typeof document === 'undefined') return;
  document.title = settings.seoTitle || settings.siteName;

  const setMeta = (attr: 'name' | 'property', key: string, content: string) => {
    let el = document.querySelector(`meta[${attr}="${key}"]`);
    if (!content) {
      if (el) el.remove();
      return;
    }
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute(attr, key);
      document.head.appendChild(el);
    }
    el.setAttribute('content', content);
  };

  const setLink = (rel: string, href: string) => {
    let el = document.querySelector(`link[rel="${rel}"]`) as HTMLLinkElement | null;
    if (!el) {
      el = document.createElement('link');
      el.rel = rel;
      document.head.appendChild(el);
    }
    el.href = href;
  };

  const canonicalUrl =
    settings.seoCanonicalUrl && validateSafeUrl(settings.seoCanonicalUrl)
      ? settings.seoCanonicalUrl.trim()
      : `${window.location.origin}${window.location.pathname}`;

  setMeta('name', 'description', settings.seoDescription || '');
  setMeta('name', 'keywords', settings.seoKeywords || '');
  setMeta('name', 'robots', buildRobotsDirective(settings.seoAllowIndex !== false, settings.seoAllowFollow !== false));
  setMeta('property', 'og:title', settings.seoTitle || settings.siteName);
  setMeta('property', 'og:description', settings.seoDescription || '');
  setMeta('property', 'og:site_name', settings.siteName);
  setMeta('property', 'og:url', canonicalUrl);
  setMeta('name', 'twitter:title', settings.seoTitle || settings.siteName);
  setMeta('name', 'twitter:description', settings.seoDescription || '');
  setMeta('name', 'twitter:site', (settings.seoTwitterHandle || '').trim());

  const googleToken = extractVerificationToken(settings.seoGoogleVerification);
  const bingToken = extractVerificationToken(settings.seoBingVerification);
  setMeta('name', 'google-site-verification', googleToken);
  setMeta('name', 'msvalidate.01', bingToken);

  if (settings.seoOgImage && validateSafeUrl(settings.seoOgImage, true)) {
    setMeta('property', 'og:image', settings.seoOgImage);
    setMeta('name', 'twitter:image', settings.seoOgImage);
  }

  // Dynamic browser tab favicon from Sub Logo
  const faviconHref =
    settings.subLogoUrl && validateSafeUrl(settings.subLogoUrl, true)
      ? settings.subLogoUrl.trim()
      : '/favicon.svg';
  setLink('icon', faviconHref);
  setLink('apple-touch-icon', faviconHref);
  setLink('canonical', canonicalUrl);

  const logoForSchema =
    (settings.mainLogoUrl && validateSafeUrl(settings.mainLogoUrl, true) && settings.mainLogoUrl.trim()) ||
    (settings.subLogoUrl && validateSafeUrl(settings.subLogoUrl, true) && settings.subLogoUrl.trim()) ||
    `${canonicalUrl.replace(/\/+$/, '')}/favicon.svg`;

  const schemaEl = document.getElementById('schema-jsonld');
  if (schemaEl) {
    schemaEl.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Organization',
          name: settings.siteName,
          url: canonicalUrl,
          logo: logoForSchema,
        },
        {
          '@type': 'WebSite',
          name: settings.siteName,
          url: canonicalUrl,
          description: settings.seoDescription,
          potentialAction: {
            '@type': 'SearchAction',
            target: `${canonicalUrl.replace(/\/+$/, '')}/?q={search_term_string}`,
            'query-input': 'required name=search_term_string',
          },
        },
        {
          '@type': 'WebApplication',
          name: settings.siteName,
          url: canonicalUrl,
          applicationCategory: 'UtilitiesApplication',
          operatingSystem: 'All',
          description: settings.seoDescription,
          offers: {
            '@type': 'Offer',
            price: '0',
            priceCurrency: 'USD',
          },
        },
      ],
    });
  }
}

// Dynamic AdSense Auto Ads & ad-network verification meta synchronization
export function applyAdHeadToDocument(settings: SiteSettings) {
  if (typeof document === 'undefined') return;

  // Remove previously injected ad-network verification metas
  document.querySelectorAll('meta[data-potobox-ad-meta="true"]').forEach((el) => el.remove());

  const pubId = sanitizeAdsensePublisherId(settings.adsensePublisherId);
  const existingAdsenseScript = document.getElementById('potobox-adsense-script');

  if (settings.enableAds && pubId) {
    const accountMeta = document.createElement('meta');
    accountMeta.name = 'google-adsense-account';
    accountMeta.content = pubId;
    accountMeta.setAttribute('data-potobox-ad-meta', 'true');
    document.head.appendChild(accountMeta);

    if (settings.adAutoAdsEnabled) {
      const targetSrc = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${pubId}`;
      if (!existingAdsenseScript || existingAdsenseScript.getAttribute('src') !== targetSrc) {
        if (existingAdsenseScript) existingAdsenseScript.remove();
        const script = document.createElement('script');
        script.id = 'potobox-adsense-script';
        script.async = true;
        script.crossOrigin = 'anonymous';
        script.src = targetSrc;
        document.head.appendChild(script);
      }
    } else if (existingAdsenseScript) {
      existingAdsenseScript.remove();
    }
  } else if (existingAdsenseScript) {
    existingAdsenseScript.remove();
  }

  // Safely inject allowed ad-network verification meta tags only
  const metas = parseSafeAdMetaTags(settings.adHeadMetaTags);
  for (const tag of metas) {
    if (tag.name === 'google-adsense-account' && pubId) continue;
    const meta = document.createElement('meta');
    meta.name = tag.name;
    meta.content = tag.content;
    meta.setAttribute('data-potobox-ad-meta', 'true');
    document.head.appendChild(meta);
  }
}

export function triggerFileDownload(file: DownloadFile, sessionBlobUrl?: string) {
  const link = document.createElement('a');
  const direct = (file.downloadUrl || '').trim();
  const safeExternal = direct && validateSafeUrl(direct) ? direct : '';

  if (sessionBlobUrl) {
    link.href = sessionBlobUrl;
    link.download = file.fileName || `${file.slug}.${file.format.toLowerCase()}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    return;
  }

  if (safeExternal && !safeExternal.includes('example.com')) {
    link.href = safeExternal;
    link.download = file.fileName || '';
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    link.remove();
    return;
  }

  // Fallback downloadable release manifest so every starter item downloads a real file
  const content = [
    `${file.title}`,
    `Version: ${file.version}`,
    `Format: ${file.format}`,
    `Declared Size: ${file.sizeLabel} (${file.sizeBytes} bytes)`,
    `Category: ${file.categoryName}`,
    '',
    'Description:',
    file.description,
    '',
    file.whatsNew ? `What's New:\n${file.whatsNew}\n` : '',
    file.installHelp ? `Installation Help:\n${file.installHelp}\n` : '',
    '---',
    'Note: Replace this file download URL inside the Admin Panel with your direct hosted binary link for live production distribution.',
  ].join('\n');

  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const objectUrl = URL.createObjectURL(blob);
  link.href = objectUrl;
  link.download = `${file.slug}-v${file.version}-info.txt`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
}

// Public visitor submissions (write-only for guests; strictly private to admins)
export async function submitBrokenReport(fileId: string, fileTitle: string, reason: string, details: string) {
  const id = makeSafeId('brk');
  try {
    await setDoc(doc(db, 'brokenReports', id), {
      fileId: fileId.trim().slice(0, 128),
      fileTitle: fileTitle.trim().slice(0, 140),
      reason: reason.trim().slice(0, 64),
      details: details.trim().slice(0, 500),
      status: 'open',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `brokenReports/${id}`);
  }
}

export async function submitFileRequest(title: string, categoryName: string, format: string, notes: string) {
  const id = makeSafeId('req');
  try {
    await setDoc(doc(db, 'fileRequests', id), {
      title: title.trim().slice(0, 120),
      categoryName: categoryName.trim().slice(0, 48),
      format: format.trim().toUpperCase().slice(0, 24),
      notes: notes.trim().slice(0, 600),
      status: 'pending',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `fileRequests/${id}`);
  }
}

export async function submitContactMessage(
  kind: ContactKind,
  senderName: string,
  senderEmail: string,
  subject: string,
  message: string,
  targetUrl?: string
) {
  const id = makeSafeId('msg');
  const payload: Record<string, unknown> = {
    kind,
    senderName: senderName.trim().slice(0, 80),
    senderEmail: senderEmail.trim().slice(0, 160),
    subject: subject.trim().slice(0, 120),
    message: message.trim().slice(0, 1500),
    status: 'open',
    createdAt: serverTimestamp(),
  };
  const cleanUrl = (targetUrl || '').trim();
  if (cleanUrl && validateSafeUrl(cleanUrl)) {
    payload.targetUrl = cleanUrl.slice(0, 500);
  }
  try {
    await setDoc(doc(db, 'contactMessages', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `contactMessages/${id}`);
  }
}

// Admin Inbox, Multi-Admin Roles & Backup Restore
export async function fetchBrokenReports(): Promise<BrokenReport[]> {
  try {
    const snap = await getDocs(query(collection(db, 'brokenReports'), limit(100)));
    return snap.docs
      .map((d) => {
        const data = d.data() as Omit<BrokenReport, 'id'>;
        return { id: d.id, ...data, createdAtMs: tsToMs(data.createdAt) };
      })
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'brokenReports');
  }
}

export async function updateBrokenReportStatus(id: string, status: ReportStatus) {
  try {
    await updateDoc(doc(db, 'brokenReports', id), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `brokenReports/${id}`);
  }
}

export async function deleteBrokenReport(id: string) {
  try {
    await deleteDoc(doc(db, 'brokenReports', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `brokenReports/${id}`);
  }
}

export async function fetchFileRequests(): Promise<FileRequest[]> {
  try {
    const snap = await getDocs(query(collection(db, 'fileRequests'), limit(100)));
    return snap.docs
      .map((d) => {
        const data = d.data() as Omit<FileRequest, 'id'>;
        return { id: d.id, ...data, createdAtMs: tsToMs(data.createdAt) };
      })
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'fileRequests');
  }
}

export async function updateFileRequestStatus(id: string, status: RequestStatus) {
  try {
    await updateDoc(doc(db, 'fileRequests', id), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `fileRequests/${id}`);
  }
}

export async function deleteFileRequest(id: string) {
  try {
    await deleteDoc(doc(db, 'fileRequests', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `fileRequests/${id}`);
  }
}

export async function fetchContactMessages(): Promise<ContactMessage[]> {
  try {
    const snap = await getDocs(query(collection(db, 'contactMessages'), limit(100)));
    return snap.docs
      .map((d) => {
        const data = d.data() as Omit<ContactMessage, 'id'>;
        return { id: d.id, ...data, createdAtMs: tsToMs(data.createdAt) };
      })
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'contactMessages');
  }
}

export async function updateContactMessageStatus(id: string, status: ReportStatus) {
  try {
    await updateDoc(doc(db, 'contactMessages', id), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `contactMessages/${id}`);
  }
}

export async function deleteContactMessage(id: string) {
  try {
    await deleteDoc(doc(db, 'contactMessages', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `contactMessages/${id}`);
  }
}

export async function fetchAdminMembers(): Promise<AdminMember[]> {
  try {
    const snap = await getDocs(query(collection(db, 'admins'), limit(50)));
    return snap.docs.map((d) => {
      const data = d.data() as Omit<AdminMember, 'id'>;
      return { id: d.id, ...data, addedAtMs: tsToMs(data.addedAt) };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admins');
  }
}

export async function saveAdminMember(uid: string, email: string, role: AdminEmailRole) {
  const safeUid = uid.trim().replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 128);
  if (!safeUid) throw new Error('Valid Firebase User UID is required.');
  try {
    await setDoc(doc(db, 'admins', safeUid), {
      email: email.trim().toLowerCase().slice(0, 160),
      role,
      addedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `admins/${safeUid}`);
  }
}

export async function deleteAdminMember(uid: string) {
  try {
    await deleteDoc(doc(db, 'admins', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `admins/${uid}`);
  }
}

export async function restoreBackupJson(payload: BackupPayload, adminUid: string) {
  try {
    for (const cat of payload.categories.slice(0, 50)) {
      if (!cat?.id || !cat?.name) continue;
      await saveCategoryAdmin(cat, true);
    }
    for (const file of payload.files.slice(0, 100)) {
      if (!file?.id || !file?.title) continue;
      await saveFileAdmin({ ...file, createdBy: adminUid }, true, false);
    }
    for (const notif of (payload.notifications || []).slice(0, 50)) {
      if (!notif?.id || !notif?.title) continue;
      await saveNotificationAdmin(notif, true);
    }
    for (const ad of (payload.ads || []).slice(0, 30)) {
      if (!ad?.id || !ad?.name) continue;
      await saveAdAdmin(ad);
    }
    if (payload.settings) {
      await saveSettingsAdmin(payload.settings);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'backup-restore');
  }
}
