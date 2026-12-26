import { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  Code2,
  Copy,
  Download,
  Eye,
  FilePenLine,
  Image as ImageIcon,
  LayoutGrid,
  Megaphone,
  MonitorSmartphone,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  AdDeviceTarget,
  AdNetwork,
  AdPlacement,
  AdsenseFormat,
  AdType,
  AdUnit,
  SiteSettings,
} from '../types';
import { makeSafeId, validateSafeUrl } from '../utils/fileHelpers';
import { compressImageToDataUrl } from '../utils/imageHelpers';
import {
  buildAdsTxtOutput,
  buildAdsenseSnippet,
  buildDefaultAdsTxt,
  buildIndexHeadSnippet,
  sanitizeAdsensePublisherId,
  sanitizeAdsenseSlotId,
} from '../utils/adHelpers';
import { computeCtrPercent } from '../utils/proHelpers';
import { AdBanner } from './AdBanner';

const AD_PLACEMENTS: { id: AdPlacement; label: string }[] = [
  { id: 'top_banner', label: 'Top Banner (Home)' },
  { id: 'between_categories', label: 'Between Categories (Home)' },
  { id: 'file_detail_inline', label: 'File Detail Inline' },
  { id: 'download_interstitial', label: 'Download Interstitial Popup' },
  { id: 'footer_banner', label: 'Footer Banner' },
  { id: 'sticky_bottom', label: 'Sticky Bottom Floating Bar' },
];

const AD_TYPES: { id: AdType; label: string; hint: string }[] = [
  { id: 'sponsored', label: 'Sponsor Card', hint: 'Title, text, button & optional image' },
  { id: 'image_banner', label: 'Image Banner', hint: 'Clickable uploaded or URL banner' },
  { id: 'adsense', label: 'Google AdSense', hint: 'Publisher ID + Ad Slot ID unit' },
  { id: 'html_code', label: 'Ad Code (HTML/JS)', hint: 'Adsterra, Propeller, Monetag, custom code' },
  { id: 'iframe_url', label: 'Iframe URL', hint: 'Embed external HTTPS ad URL' },
];

const AD_NETWORKS: AdNetwork[] = ['Direct', 'AdSense', 'Adsterra', 'PropellerAds', 'Monetag', 'Custom'];
const ADSENSE_FORMATS: AdsenseFormat[] = ['auto', 'horizontal', 'rectangle', 'vertical', 'fluid'];
const DEVICE_TARGETS: { id: AdDeviceTarget; label: string }[] = [
  { id: 'all', label: 'All Devices' },
  { id: 'desktop', label: 'Desktop Only' },
  { id: 'mobile', label: 'Mobile Only' },
];

export function AdminAdsTab({
  ads,
  settings,
  onSaveAd,
  onDeleteAd,
  onSaveSettings,
  flash,
}: {
  ads: AdUnit[];
  settings: SiteSettings;
  onSaveAd: (ad: AdUnit) => Promise<void>;
  onDeleteAd: (adId: string) => Promise<void>;
  onSaveSettings: (next: SiteSettings) => Promise<void>;
  flash: (msg: string, isError?: boolean) => void;
}) {
  const [openGlobal, setOpenGlobal] = useState(true);
  const [openBuilder, setOpenBuilder] = useState(true);
  const [showPreview, setShowPreview] = useState(true);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [savingGlobal, setSavingGlobal] = useState(false);
  const [savingUnit, setSavingUnit] = useState(false);

  // Global ad network settings draft
  const [globalDraft, setGlobalDraft] = useState({
    enableAds: settings.enableAds,
    adCountdownSeconds: settings.adCountdownSeconds,
    adSkipButtonEnabled: settings.adSkipButtonEnabled !== false,
    adsensePublisherId: settings.adsensePublisherId || '',
    adAutoAdsEnabled: Boolean(settings.adAutoAdsEnabled),
    adsTxtContent: settings.adsTxtContent || '',
    adHeadMetaTags: settings.adHeadMetaTags || '',
    adCustomGlobalCode: settings.adCustomGlobalCode || '',
  });

  useEffect(() => {
    setGlobalDraft({
      enableAds: settings.enableAds,
      adCountdownSeconds: settings.adCountdownSeconds,
      adSkipButtonEnabled: settings.adSkipButtonEnabled !== false,
      adsensePublisherId: settings.adsensePublisherId || '',
      adAutoAdsEnabled: Boolean(settings.adAutoAdsEnabled),
      adsTxtContent: settings.adsTxtContent || '',
      adHeadMetaTags: settings.adHeadMetaTags || '',
      adCustomGlobalCode: settings.adCustomGlobalCode || '',
    });
  }, [settings]);

  // Ad unit create / edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [adName, setAdName] = useState('');
  const [adPlacement, setAdPlacement] = useState<AdPlacement>('top_banner');
  const [adType, setAdType] = useState<AdType>('html_code');
  const [adNetwork, setAdNetwork] = useState<string>('Custom');
  const [adHeadline, setAdHeadline] = useState('');
  const [adBody, setAdBody] = useState('');
  const [adCta, setAdCta] = useState('Learn More');
  const [adUrl, setAdUrl] = useState('https://');
  const [adImageUrl, setAdImageUrl] = useState('');
  const [adSponsor, setAdSponsor] = useState('Sponsored');
  const [adCode, setAdCode] = useState('');
  const [adsenseSlotId, setAdsenseSlotId] = useState('');
  const [adsenseFormat, setAdsenseFormat] = useState<AdsenseFormat>('auto');
  const [embedUrl, setEmbedUrl] = useState('');
  const [deviceTarget, setDeviceTarget] = useState<AdDeviceTarget>('all');
  const [codeHeight, setCodeHeight] = useState<number>(120);
  const [dismissible, setDismissible] = useState(false);
  const [hideLabel, setHideLabel] = useState(false);
  const [adActive, setAdActive] = useState(true);

  const resetUnitForm = () => {
    setEditingId(null);
    setAdName('');
    setAdPlacement('top_banner');
    setAdType('html_code');
    setAdNetwork('Custom');
    setAdHeadline('');
    setAdBody('');
    setAdCta('Learn More');
    setAdUrl('https://');
    setAdImageUrl('');
    setAdSponsor('Sponsored');
    setAdCode('');
    setAdsenseSlotId('');
    setAdsenseFormat('auto');
    setEmbedUrl('');
    setDeviceTarget('all');
    setCodeHeight(120);
    setDismissible(false);
    setHideLabel(false);
    setAdActive(true);
  };

  const loadAdIntoForm = (ad: AdUnit) => {
    setEditingId(ad.id);
    setAdName(ad.name || '');
    setAdPlacement(ad.placement || 'top_banner');
    setAdType(ad.adType || (ad.adCode ? 'html_code' : ad.embedUrl ? 'iframe_url' : ad.adsenseSlotId ? 'adsense' : 'sponsored'));
    setAdNetwork(ad.network || 'Direct');
    setAdHeadline(ad.headline || '');
    setAdBody(ad.body || '');
    setAdCta(ad.ctaText || 'Learn More');
    setAdUrl(ad.targetUrl || 'https://');
    setAdImageUrl(ad.imageUrl || '');
    setAdSponsor(ad.sponsorName || 'Sponsored');
    setAdCode(ad.adCode || '');
    setAdsenseSlotId(ad.adsenseSlotId || '');
    setAdsenseFormat(ad.adsenseFormat || 'auto');
    setEmbedUrl(ad.embedUrl || '');
    setDeviceTarget(ad.deviceTarget || 'all');
    setCodeHeight(Number(ad.codeHeight) || 120);
    setDismissible(Boolean(ad.dismissible));
    setHideLabel(Boolean(ad.hideLabel));
    setAdActive(ad.active);
    setOpenBuilder(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const previewAd: AdUnit = useMemo(
    () => ({
      id: editingId || 'preview',
      name: adName || 'Preview Ad',
      placement: adPlacement,
      adType,
      network: adNetwork,
      headline: adHeadline || 'Your Headline Preview',
      body: adBody || 'Short sponsor description appears here.',
      ctaText: adCta || 'Learn More',
      targetUrl: adUrl || 'https://example.com',
      imageUrl: adImageUrl || undefined,
      sponsorName: adSponsor || adNetwork || 'Sponsored',
      adCode: adCode || undefined,
      adsenseSlotId: adsenseSlotId || undefined,
      adsenseFormat,
      embedUrl: embedUrl || undefined,
      deviceTarget,
      codeHeight: Number(codeHeight) || 120,
      dismissible,
      hideLabel,
      active: true,
    }),
    [
      editingId, adName, adPlacement, adType, adNetwork, adHeadline, adBody, adCta, adUrl,
      adImageUrl, adSponsor, adCode, adsenseSlotId, adsenseFormat, embedUrl, deviceTarget,
      codeHeight, dismissible, hideLabel,
    ]
  );

  const mergedGlobalSettings: SiteSettings = useMemo(
    () => ({
      ...settings,
      ...globalDraft,
    }),
    [settings, globalDraft]
  );

  const handleSaveGlobalAds = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingGlobal(true);
    try {
      const normalizedPub = sanitizeAdsensePublisherId(globalDraft.adsensePublisherId);
      if (globalDraft.adsensePublisherId.trim() && !normalizedPub) {
        throw new Error('Invalid AdSense Publisher ID. Use format: ca-pub-1234567890123456');
      }
      await onSaveSettings({
        ...settings,
        enableAds: globalDraft.enableAds,
        adCountdownSeconds: Math.max(0, Math.min(30, Number(globalDraft.adCountdownSeconds) || 0)),
        adSkipButtonEnabled: globalDraft.adSkipButtonEnabled,
        adsensePublisherId: normalizedPub,
        adAutoAdsEnabled: globalDraft.adAutoAdsEnabled,
        adsTxtContent: globalDraft.adsTxtContent,
        adHeadMetaTags: globalDraft.adHeadMetaTags,
        adCustomGlobalCode: globalDraft.adCustomGlobalCode,
      });
      flash('Global ad network settings saved.');
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Failed to save global ad settings.', true);
    } finally {
      setSavingGlobal(false);
    }
  };

  const handleSaveUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adName.trim()) {
      flash('Please enter an internal ad name.', true);
      return;
    }
    if (adType === 'sponsored' && !adHeadline.trim()) {
      flash('Please enter an ad headline for the Sponsor Card.', true);
      return;
    }
    if (adType === 'image_banner' && (!adImageUrl.trim() || !validateSafeUrl(adImageUrl, true))) {
      flash('Please upload a banner image or provide a valid HTTPS image URL.', true);
      return;
    }
    if (adType === 'html_code' && !adCode.trim()) {
      flash('Please paste your HTML / JS / iframe ad code.', true);
      return;
    }
    if (adType === 'iframe_url' && (!embedUrl.trim() || !validateSafeUrl(embedUrl))) {
      flash('Please provide a valid HTTPS iframe URL.', true);
      return;
    }
    if (adType === 'adsense') {
      if (!sanitizeAdsensePublisherId(globalDraft.adsensePublisherId || settings.adsensePublisherId)) {
        flash('Save your Google AdSense Publisher ID (ca-pub-...) in Global Ad Network Setup first.', true);
        return;
      }
      if (!sanitizeAdsenseSlotId(adsenseSlotId)) {
        flash('Please enter a valid numeric AdSense Slot ID.', true);
        return;
      }
    }

    setSavingUnit(true);
    try {
      await onSaveAd({
        id: editingId || makeSafeId('ad'),
        name: adName.trim(),
        placement: adPlacement,
        adType,
        network: adNetwork,
        headline: adHeadline.trim(),
        body: adBody.trim(),
        ctaText: adCta.trim() || 'Learn More',
        targetUrl: adUrl.trim() && adUrl.trim() !== 'https://' ? adUrl.trim() : '',
        imageUrl: adImageUrl.trim() || undefined,
        sponsorName: adSponsor.trim() || adNetwork || 'Sponsored',
        adCode: adCode.trim() || undefined,
        adsenseSlotId: sanitizeAdsenseSlotId(adsenseSlotId) || undefined,
        adsenseFormat,
        embedUrl: embedUrl.trim() || undefined,
        deviceTarget,
        codeHeight: Math.max(0, Math.min(600, Math.floor(Number(codeHeight) || 0))),
        dismissible,
        hideLabel,
        active: adActive,
        impressions: editingId ? ads.find((x) => x.id === editingId)?.impressions || 0 : 0,
        clicks: editingId ? ads.find((x) => x.id === editingId)?.clicks || 0 : 0,
      });
      flash(editingId ? 'Ad unit updated.' : 'Ad unit saved and published.');
      resetUnitForm();
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Failed to save ad unit.', true);
    } finally {
      setSavingUnit(false);
    }
  };

  const handleUploadBanner = async (file?: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      flash('Please choose a valid image file (PNG, JPG, WebP, GIF).', true);
      return;
    }
    setUploadingBanner(true);
    try {
      const dataUrl = await compressImageToDataUrl(file, 960, 0.72);
      if (dataUrl.length > 115000) {
        throw new Error('Banner image is too large. Try a smaller image or use an HTTPS URL.');
      }
      setAdImageUrl(dataUrl);
      flash('Banner image ready — click Save Ad Unit.');
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Failed to process banner image.', true);
    } finally {
      setUploadingBanner(false);
    }
  };

  const downloadAdsTxt = () => {
    const content = buildAdsTxtOutput(mergedGlobalSettings);
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ads.txt';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    flash('ads.txt downloaded.');
  };

  const copyHeadSnippet = async () => {
    const snippet = buildIndexHeadSnippet(mergedGlobalSettings);
    if (!snippet) {
      flash('Add an AdSense Publisher ID, verification meta tag, or global code first.', true);
      return;
    }
    try {
      await navigator.clipboard.writeText(snippet);
      flash('Global <head> ad snippet copied to clipboard.');
    } catch {
      flash('Could not copy automatically — please copy manually.', true);
    }
  };

  const adsenseSnippetPreview = buildAdsenseSnippet(
    globalDraft.adsensePublisherId || settings.adsensePublisherId || '',
    adsenseSlotId,
    adsenseFormat
  );

  return (
    <div className="space-y-6">
      {/* 1. CREATE / EDIT AD UNIT BUILDER */}
      <form
        onSubmit={handleSaveUnit}
        className="rounded-3xl bg-white dark:bg-[#131D21] border border-slate-200 dark:border-slate-800 overflow-hidden"
      >
        <button
          type="button"
          aria-expanded={openBuilder}
          onClick={() => setOpenBuilder((v) => !v)}
          className="w-full flex items-center justify-between p-5 sm:p-6 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
            <Megaphone className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            {editingId ? 'Edit Ad Unit' : 'Add Ad / Paste Ad Code (Any Placement)'}
          </span>
          <ChevronDown className={`h-4 w-4 text-slate-400 transition-transform ${openBuilder ? 'rotate-180' : ''}`} />
        </button>

        {openBuilder && (
          <div className="px-5 sm:px-6 pb-6 space-y-5 border-t border-slate-100 dark:border-slate-800 pt-5">
            {/* Format Selector Pills */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Select Ad Format / Type
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                {AD_TYPES.map((t) => {
                  const active = adType === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setAdType(t.id)}
                      className={`rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1215] text-slate-700 dark:text-slate-300 hover:border-slate-300'
                      }`}
                    >
                      <p className="text-xs font-bold leading-tight">{t.label}</p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug line-clamp-1">
                        {t.hint}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Common Meta Fields */}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Internal Ad Name *
                </label>
                <input
                  required
                  value={adName}
                  onChange={(e) => setAdName(e.target.value)}
                  placeholder="e.g. Home Top Banner"
                  maxLength={80}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1215] px-3 py-2 text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Placement Slot
                </label>
                <select
                  value={adPlacement}
                  onChange={(e) => setAdPlacement(e.target.value as AdPlacement)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1215] px-3 py-2 text-sm text-slate-900 dark:text-white"
                >
                  {AD_PLACEMENTS.map((p) => (
                    <option key={p.id} value={p.id}>{p.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Ad Network
                </label>
                <select
                  value={adNetwork}
                  onChange={(e) => setAdNetwork(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1215] px-3 py-2 text-sm text-slate-900 dark:text-white"
                >
                  {AD_NETWORKS.map((net) => (
                    <option key={net} value={net}>{net}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Device Targeting
                </label>
                <select
                  value={deviceTarget}
                  onChange={(e) => setDeviceTarget(e.target.value as AdDeviceTarget)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1215] px-3 py-2 text-sm text-slate-900 dark:text-white"
                >
                  {DEVICE_TARGETS.map((d) => (
                    <option key={d.id} value={d.id}>{d.label}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* FORMAT-SPECIFIC FIELDS */}
            {adType === 'html_code' && (
              <div className="space-y-3 rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-[#0B1215] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                    <Code2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    Custom Ad Code (HTML / JS / Banner Script / Iframe)
                  </label>
                  <span className="text-[11px] text-slate-400 tabular-nums">{adCode.length}/10000 chars</span>
                </div>
                <textarea
                  rows={5}
                  maxLength={10000}
                  value={adCode}
                  onChange={(e) => setAdCode(e.target.value)}
                  placeholder={`Paste Adsterra, PropellerAds, Monetag, Amazon, or custom HTML/JS banner code here...\nExample:\n<script type="text/javascript">atOptions = { ... };</script>\n<script type="text/javascript" src="https://..."></script>`}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131D21] p-3 font-mono text-xs text-slate-900 dark:text-slate-100"
                />
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Frame Height (px, 50–600)
                    </label>
                    <input
                      type="number"
                      min={50}
                      max={600}
                      value={codeHeight}
                      onChange={(e) => setCodeHeight(Number(e.target.value) || 120)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131D21] px-3 py-2 text-sm text-slate-900 dark:text-white tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Optional Label / Sponsor Name
                    </label>
                    <input
                      value={adSponsor}
                      onChange={(e) => setAdSponsor(e.target.value)}
                      maxLength={60}
                      placeholder="Sponsored"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131D21] px-3 py-2 text-sm text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
                <p className="inline-flex items-center gap-1.5 text-[11px] text-emerald-700 dark:text-emerald-400">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                  Runs inside an isolated sandboxed container so third-party ad scripts never access admin login or user cookies.
                </p>
              </div>
            )}

            {adType === 'adsense' && (
              <div className="space-y-3 rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-[#0B1215] p-4">
                <p className="text-xs font-bold text-slate-900 dark:text-white">
                  Google AdSense Display Unit
                </p>
                {!sanitizeAdsensePublisherId(globalDraft.adsensePublisherId || settings.adsensePublisherId) && (
                  <p className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
                    Set your <strong>Google AdSense Publisher ID</strong> (e.g. <code>ca-pub-1234567890123456</code>) in the Global Ad Network Setup section below first.
                  </p>
                )}
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Ad Slot ID (data-ad-slot)
                    </label>
                    <input
                      value={adsenseSlotId}
                      onChange={(e) => setAdsenseSlotId(e.target.value)}
                      placeholder="1234567890"
                      maxLength={32}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131D21] px-3 py-2 text-sm text-slate-900 dark:text-white tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      AdSense Format
                    </label>
                    <select
                      value={adsenseFormat}
                      onChange={(e) => setAdsenseFormat(e.target.value as AdsenseFormat)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131D21] px-3 py-2 text-sm text-slate-900 dark:text-white"
                    >
                      {ADSENSE_FORMATS.map((fmt) => (
                        <option key={fmt} value={fmt}>{fmt}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Container Height (px)
                    </label>
                    <input
                      type="number"
                      min={50}
                      max={600}
                      value={codeHeight}
                      onChange={(e) => setCodeHeight(Number(e.target.value) || 120)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131D21] px-3 py-2 text-sm text-slate-900 dark:text-white tabular-nums"
                    />
                  </div>
                </div>
                {adsenseSnippetPreview && (
                  <pre className="rounded-xl bg-slate-900 text-emerald-300 p-3 text-[11px] overflow-x-auto">
                    {adsenseSnippetPreview}
                  </pre>
                )}
              </div>
            )}

            {adType === 'iframe_url' && (
              <div className="space-y-3 rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-[#0B1215] p-4">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Ad Iframe URL (https://...)
                    </label>
                    <input
                      value={embedUrl}
                      onChange={(e) => setEmbedUrl(e.target.value)}
                      placeholder="https://adnetwork.example/banner-embed"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131D21] px-3 py-2 text-sm text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Iframe Height (px)
                    </label>
                    <input
                      type="number"
                      min={50}
                      max={600}
                      value={codeHeight}
                      onChange={(e) => setCodeHeight(Number(e.target.value) || 120)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131D21] px-3 py-2 text-sm text-slate-900 dark:text-white tabular-nums"
                    />
                  </div>
                </div>
              </div>
            )}

            {adType === 'image_banner' && (
              <div className="space-y-3 rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-[#0B1215] p-4">
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    value={adImageUrl}
                    onChange={(e) => setAdImageUrl(e.target.value)}
                    placeholder="Banner Image URL (https://...) or upload image"
                    className="flex-1 min-w-0 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131D21] px-3 py-2 text-sm text-slate-900 dark:text-white"
                  />
                  <label className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer whitespace-nowrap shrink-0">
                    <Upload className="h-3.5 w-3.5" />
                    <span>{uploadingBanner ? 'Processing...' : 'Upload Banner'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      className="sr-only"
                      onChange={(e) => {
                        void handleUploadBanner(e.target.files?.[0]);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Click Target Link (https://...)
                    </label>
                    <input
                      value={adUrl}
                      onChange={(e) => setAdUrl(e.target.value)}
                      placeholder="https://sponsor-link.com"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131D21] px-3 py-2 text-sm text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Max Height (px)
                    </label>
                    <input
                      type="number"
                      min={50}
                      max={600}
                      value={codeHeight}
                      onChange={(e) => setCodeHeight(Number(e.target.value) || 140)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131D21] px-3 py-2 text-sm text-slate-900 dark:text-white tabular-nums"
                    />
                  </div>
                </div>
                <input
                  value={adHeadline}
                  onChange={(e) => setAdHeadline(e.target.value)}
                  placeholder="Optional Alt Text / Accessibility Description"
                  maxLength={120}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131D21] px-3 py-2 text-sm text-slate-900 dark:text-white"
                />
              </div>
            )}

            {adType === 'sponsored' && (
              <div className="space-y-3 rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-[#0B1215] p-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    required
                    value={adHeadline}
                    onChange={(e) => setAdHeadline(e.target.value)}
                    placeholder="Ad Headline *"
                    maxLength={120}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131D21] px-3 py-2 text-sm text-slate-900 dark:text-white"
                  />
                  <input
                    value={adSponsor}
                    onChange={(e) => setAdSponsor(e.target.value)}
                    placeholder="Sponsor Label (e.g. Sponsored)"
                    maxLength={60}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131D21] px-3 py-2 text-sm text-slate-900 dark:text-white"
                  />
                  <input
                    value={adUrl}
                    onChange={(e) => setAdUrl(e.target.value)}
                    placeholder="Target Link (https://...)"
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131D21] px-3 py-2 text-sm text-slate-900 dark:text-white"
                  />
                  <input
                    value={adCta}
                    onChange={(e) => setAdCta(e.target.value)}
                    placeholder="Button Text (e.g. Learn More)"
                    maxLength={40}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131D21] px-3 py-2 text-sm text-slate-900 dark:text-white"
                  />
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    value={adImageUrl}
                    onChange={(e) => setAdImageUrl(e.target.value)}
                    placeholder="Optional Thumbnail Image URL or upload"
                    className="flex-1 min-w-0 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131D21] px-3 py-2 text-sm text-slate-900 dark:text-white"
                  />
                  <label className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131D21] px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap shrink-0">
                    <ImageIcon className="h-3.5 w-3.5" />
                    <span>{uploadingBanner ? 'Processing...' : 'Upload Image'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      className="sr-only"
                      onChange={(e) => {
                        void handleUploadBanner(e.target.files?.[0]);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
                <textarea
                  rows={2}
                  maxLength={280}
                  value={adBody}
                  onChange={(e) => setAdBody(e.target.value)}
                  placeholder="Ad description text..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131D21] px-3 py-2 text-sm text-slate-900 dark:text-white"
                />
              </div>
            )}

            {/* Display Options */}
            <div className="flex flex-wrap gap-5 text-xs font-medium text-slate-700 dark:text-slate-300">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={adActive}
                  onChange={(e) => setAdActive(e.target.checked)}
                  className="rounded accent-emerald-600"
                />
                Active immediately
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={dismissible}
                  onChange={(e) => setDismissible(e.target.checked)}
                  className="rounded accent-emerald-600"
                />
                Allow visitors to close (×)
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hideLabel}
                  onChange={(e) => setHideLabel(e.target.checked)}
                  className="rounded accent-emerald-600"
                />
                Hide "Sponsored · Ad" label
              </label>
              <button
                type="button"
                onClick={() => setShowPreview((v) => !v)}
                className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-semibold hover:underline cursor-pointer"
              >
                <Eye className="h-3.5 w-3.5" />
                {showPreview ? 'Hide Live Preview' : 'Show Live Preview'}
              </button>
            </div>

            {showPreview && (
              <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-3.5 bg-[#F4FAF8] dark:bg-[#0B1215] space-y-2">
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Live Slot Preview ({adPlacement})
                </p>
                <AdBanner
                  ad={previewAd}
                  enabled
                  publisherId={globalDraft.adsensePublisherId || settings.adsensePublisherId}
                  compact={adPlacement === 'footer_banner'}
                />
              </div>
            )}

            <div className="flex flex-wrap gap-2.5">
              <button
                type="submit"
                disabled={savingUnit}
                className="rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 px-5 py-2.5 text-sm font-semibold text-white cursor-pointer"
              >
                {savingUnit ? 'Saving...' : editingId ? 'Update Ad Unit' : 'Save Ad Unit'}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={resetUnitForm}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                  Cancel Edit
                </button>
              )}
            </div>
          </div>
        )}
      </form>

      {/* 2. EXISTING AD UNITS LIST */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <LayoutGrid className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            Configured Ad Units ({ads.length})
          </h2>
        </div>
        {ads.map((ad) => {
          const typeLabel = AD_TYPES.find((t) => t.id === (ad.adType || 'sponsored'))?.label || 'Sponsor Card';
          return (
            <div
              key={ad.id}
              className="rounded-2xl bg-white dark:bg-[#131D21] p-4 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span>{AD_PLACEMENTS.find((p) => p.id === ad.placement)?.label || ad.placement}</span>
                  <span>·</span>
                  <span>{typeLabel}</span>
                  <span>·</span>
                  <span>{ad.network || 'Direct'}</span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1">
                    <MonitorSmartphone className="h-3 w-3" />
                    {ad.deviceTarget || 'all'}
                  </span>
                  <span>·</span>
                  <span className={ad.active ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}>
                    {ad.active ? 'Active' : 'Paused'}
                  </span>
                </p>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5 truncate">{ad.name}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {ad.adType === 'html_code'
                    ? `Custom code (${ad.adCode?.length || 0} chars)`
                    : ad.adType === 'adsense'
                    ? `AdSense Slot: ${ad.adsenseSlotId || 'Not set'} (${ad.adsenseFormat || 'auto'})`
                    : ad.adType === 'iframe_url'
                    ? ad.embedUrl || 'No iframe URL'
                    : ad.headline || ad.targetUrl || 'Banner ad'}
                </p>
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                  Impressions: <strong className="text-slate-800 dark:text-slate-200">{ad.impressions || 0}</strong> · Clicks: <strong className="text-slate-800 dark:text-slate-200">{ad.clicks || 0}</strong> · CTR: <strong className="text-emerald-700 dark:text-emerald-400">{computeCtrPercent(ad.clicks, ad.impressions)}</strong>
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => loadAdIntoForm(ad)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/30 cursor-pointer"
                >
                  <FilePenLine className="h-3.5 w-3.5" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await onSaveAd({ ...ad, active: !ad.active });
                    flash('Ad visibility updated.');
                  }}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  {ad.active ? 'Pause' : 'Activate'}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await onDeleteAd(ad.id);
                    if (editingId === ad.id) resetUnitForm();
                    flash('Ad deleted.');
                  }}
                  aria-label={`Delete ad ${ad.name}`}
                  className="rounded-lg p-2 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* 3. GLOBAL AD NETWORK SETUP (AdSense, Auto Ads, Verification Meta, ads.txt, Global Code) */}
      <form
        onSubmit={handleSaveGlobalAds}
        className="rounded-3xl bg-white dark:bg-[#131D21] border border-slate-200 dark:border-slate-800 overflow-hidden"
      >
        <button
          type="button"
          aria-expanded={openGlobal}
          onClick={() => setOpenGlobal((v) => !v)}
          className="w-full flex items-center justify-between p-5 sm:p-6 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
            <Code2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            Global Ad Network Setup (AdSense, Verification, ads.txt & Auto Ads)
          </span>
          <ChevronDown className={`h-4 w-4 text-slate-400 transition-transform ${openGlobal ? 'rotate-180' : ''}`} />
        </button>

        {openGlobal && (
          <div className="px-5 sm:px-6 pb-6 space-y-4 border-t border-slate-100 dark:border-slate-800 pt-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Google AdSense Publisher ID
                </label>
                <input
                  value={globalDraft.adsensePublisherId}
                  onChange={(e) => setGlobalDraft({ ...globalDraft, adsensePublisherId: e.target.value })}
                  placeholder="ca-pub-1234567890123456"
                  maxLength={40}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1215] px-3 py-2 text-sm text-slate-900 dark:text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Pre-Download Interstitial Timer (seconds)
                </label>
                <input
                  type="number"
                  min={0}
                  max={30}
                  value={globalDraft.adCountdownSeconds}
                  onChange={(e) =>
                    setGlobalDraft({
                      ...globalDraft,
                      adCountdownSeconds: Math.max(0, Math.min(30, Number(e.target.value) || 0)),
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1215] px-3 py-2 text-sm text-slate-900 dark:text-white tabular-nums"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-6 text-xs font-medium text-slate-700 dark:text-slate-300">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={globalDraft.enableAds}
                  onChange={(e) => setGlobalDraft({ ...globalDraft, enableAds: e.target.checked })}
                  className="rounded accent-emerald-600"
                />
                Enable Ads Globally
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={globalDraft.adAutoAdsEnabled}
                  onChange={(e) => setGlobalDraft({ ...globalDraft, adAutoAdsEnabled: e.target.checked })}
                  className="rounded accent-emerald-600"
                />
                Load AdSense Auto Ads Script
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={globalDraft.adSkipButtonEnabled}
                  onChange={(e) => setGlobalDraft({ ...globalDraft, adSkipButtonEnabled: e.target.checked })}
                  className="rounded accent-emerald-600"
                />
                Allow Skip Button During Countdown
              </label>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Ad Network Verification Meta Tags (AdSense, Monetag, PropellerAds, etc.)
              </label>
              <textarea
                rows={3}
                maxLength={4000}
                value={globalDraft.adHeadMetaTags}
                onChange={(e) => setGlobalDraft({ ...globalDraft, adHeadMetaTags: e.target.value })}
                placeholder={`<meta name="monetag" content="your-code">\n<meta name="propeller" content="your-code">`}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1215] p-3 font-mono text-xs text-slate-900 dark:text-white"
              />
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Verification meta tags are automatically added to the site header on load.
              </p>
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Global Popunder / Social Bar / Head Network Script (Saved for export)
                </label>
                <button
                  type="button"
                  onClick={() => void copyHeadSnippet()}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                >
                  <Copy className="h-3 w-3" />
                  Copy full index.html snippet
                </button>
              </div>
              <textarea
                rows={3}
                maxLength={10000}
                value={globalDraft.adCustomGlobalCode}
                onChange={(e) => setGlobalDraft({ ...globalDraft, adCustomGlobalCode: e.target.value })}
                placeholder="Paste global popunder, social bar, or header script code here..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1215] p-3 font-mono text-xs text-slate-900 dark:text-white"
              />
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                For security, full-page third-party scripts are kept ready to copy into <code>index.html</code> when self-hosting, while slot-level HTML/JS ad codes run live inside isolated sandboxes.
              </p>
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  ads.txt Content (AdSense / Adsterra Verification)
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const line = buildDefaultAdsTxt(globalDraft.adsensePublisherId);
                      setGlobalDraft((prev) => ({ ...prev, adsTxtContent: line }));
                      flash('ads.txt auto-filled from Publisher ID.');
                    }}
                    className="text-[11px] font-semibold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                  >
                    Auto-fill from AdSense ID
                  </button>
                  <button
                    type="button"
                    onClick={downloadAdsTxt}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                  >
                    <Download className="h-3 w-3" />
                    Download ads.txt
                  </button>
                </div>
              </div>
              <textarea
                rows={3}
                maxLength={5000}
                value={globalDraft.adsTxtContent}
                onChange={(e) => setGlobalDraft({ ...globalDraft, adsTxtContent: e.target.value })}
                placeholder="google.com, pub-0000000000000000, DIRECT, f08c47fec0942fa0"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1215] p-3 font-mono text-xs text-slate-900 dark:text-white"
              />
            </div>

            <button
              type="submit"
              disabled={savingGlobal}
              className="rounded-xl bg-slate-900 dark:bg-emerald-600 hover:opacity-90 disabled:opacity-60 px-5 py-2.5 text-sm font-semibold text-white cursor-pointer"
            >
              {savingGlobal ? 'Saving...' : 'Save Global Ad Setup'}
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
