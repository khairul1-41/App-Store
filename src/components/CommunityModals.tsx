import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Cookie,
  Flag,
  MessageSquarePlus,
  Send,
  ShieldAlert,
  X,
} from 'lucide-react';
import type { Category, ContactKind, DownloadFile } from '../types';
import { checkSubmissionCooldown, markSubmissionTime } from '../utils/proHelpers';

export function BrokenLinkModal({
  open,
  file,
  onClose,
  onSubmit,
}: {
  open: boolean;
  file: DownloadFile | null;
  onClose: () => void;
  onSubmit: (file: DownloadFile, reason: string, details: string) => Promise<void>;
}) {
  const [reason, setReason] = useState('Download link dead (404)');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!open || !file) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const cd = checkSubmissionCooldown(`broken_${file.id}`, 30);
    if (!cd.allowed) {
      setError(`Please wait ${cd.waitSeconds}s before sending another report.`);
      return;
    }
    setBusy(true);
    try {
      await onSubmit(file, reason, details.trim());
      markSubmissionTime(`broken_${file.id}`);
      setDetails('');
      onClose();
    } catch {
      setError('Could not submit report right now. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4" role="dialog" aria-modal="true" aria-label="Report Broken Link">
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#131D21] p-6 shadow-2xl border border-slate-200 dark:border-slate-800 animate-slide-up-soft">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <span className="h-9 w-9 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Flag className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Report Broken Link</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">{file.title}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close modal" className="h-8 w-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Issue Reason</label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option>Download link dead (404)</option>
              <option>Wrong file or outdated version</option>
              <option>Archive corrupted / won&apos;t open</option>
              <option>Slow server / mirror needed</option>
              <option>Other issue</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Optional Details</label>
            <textarea
              rows={3}
              maxLength={500}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Tell admins what happened so they can fix the link quickly..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
            />
          </div>
          {error && <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>}
          <div className="flex gap-2.5">
            <button
              type="submit"
              disabled={busy}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-60 cursor-pointer"
            >
              <Send className="h-4 w-4" />
              <span>{busy ? 'Sending...' : 'Send Report'}</span>
            </button>
            <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function RequestFileModal({
  open,
  categories,
  onClose,
  onSubmit,
}: {
  open: boolean;
  categories: Category[];
  onClose: () => void;
  onSubmit: (title: string, categoryName: string, format: string, notes: string) => Promise<void>;
}) {
  const [title, setTitle] = useState('');
  const [categoryName, setCategoryName] = useState(categories[0]?.name || 'Other');
  const [format, setFormat] = useState('APK');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (title.trim().length < 2) {
      setError('Please enter a file or app name.');
      return;
    }
    const cd = checkSubmissionCooldown('file_request', 30);
    if (!cd.allowed) {
      setError(`Please wait ${cd.waitSeconds}s before submitting another request.`);
      return;
    }
    setBusy(true);
    try {
      await onSubmit(title.trim(), categoryName, format.trim() || 'ANY', notes.trim());
      markSubmissionTime('file_request');
      setTitle('');
      setNotes('');
      onClose();
    } catch {
      setError('Failed to send request. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4" role="dialog" aria-modal="true" aria-label="Request a File">
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#131D21] p-6 shadow-2xl border border-slate-200 dark:border-slate-800 animate-slide-up-soft">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <span className="h-9 w-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <MessageSquarePlus className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Request a File</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Admins review every request privately.</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close modal" className="h-8 w-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">App / File Name</label>
            <input
              type="text"
              required
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Audacity Portable or LUT Pack"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Category</label>
              <select
                value={categoryName}
                onChange={(e) => setCategoryName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.name}>{c.name}</option>
                ))}
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Format</label>
              <input
                type="text"
                maxLength={24}
                value={format}
                onChange={(e) => setFormat(e.target.value.toUpperCase())}
                placeholder="APK / ZIP / PDF"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Version or Notes</label>
            <textarea
              rows={3}
              maxLength={600}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Preferred version, platform, or official link hint..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
            />
          </div>
          {error && <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>}
          <div className="flex gap-2.5">
            <button
              type="submit"
              disabled={busy}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
            >
              <Send className="h-4 w-4" />
              <span>{busy ? 'Sending...' : 'Submit Request'}</span>
            </button>
            <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function ContactDmcaModal({
  open,
  initialKind = 'contact',
  onClose,
  onSubmit,
}: {
  open: boolean;
  initialKind?: ContactKind;
  onClose: () => void;
  onSubmit: (
    kind: ContactKind,
    senderName: string,
    senderEmail: string,
    subject: string,
    message: string,
    targetUrl?: string
  ) => Promise<void>;
}) {
  const [kind, setKind] = useState<ContactKind>(initialKind);
  const [senderName, setSenderName] = useState('');
  const [senderEmail, setSenderEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [targetUrl, setTargetUrl] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setKind(initialKind);
  }, [initialKind, open]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!senderEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (message.trim().length < 5) {
      setError('Please provide a short message.');
      return;
    }
    const cd = checkSubmissionCooldown('contact_dmca', 30);
    if (!cd.allowed) {
      setError(`Please wait ${cd.waitSeconds}s before sending another message.`);
      return;
    }
    setBusy(true);
    try {
      await onSubmit(kind, senderName.trim(), senderEmail.trim(), subject.trim(), message.trim(), targetUrl.trim());
      markSubmissionTime('contact_dmca');
      setSenderName('');
      setSenderEmail('');
      setSubject('');
      setTargetUrl('');
      setMessage('');
      onClose();
    } catch {
      setError('Could not send message. Please check your details and try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4" role="dialog" aria-modal="true" aria-label="Contact or DMCA Takedown">
      <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#131D21] p-6 shadow-2xl border border-slate-200 dark:border-slate-800 max-h-[90vh] overflow-y-auto animate-slide-up-soft">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {kind === 'dmca' ? 'DMCA Takedown Notice' : 'Contact Us'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Messages are stored privately for site administrators only.
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close modal" className="h-8 w-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex gap-2 mb-4 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800/80">
          <button
            type="button"
            onClick={() => setKind('contact')}
            className={`flex-1 rounded-xl py-2 text-xs font-semibold transition-colors cursor-pointer ${
              kind === 'contact' ? 'bg-white dark:bg-[#131D21] text-emerald-700 dark:text-emerald-400 shadow-xs' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            General Contact
          </button>
          <button
            type="button"
            onClick={() => setKind('dmca')}
            className={`flex-1 rounded-xl py-2 text-xs font-semibold transition-colors cursor-pointer ${
              kind === 'dmca' ? 'bg-white dark:bg-[#131D21] text-rose-600 dark:text-rose-400 shadow-xs' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            DMCA Takedown
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              maxLength={80}
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              placeholder="Your Name"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <input
              type="email"
              required
              maxLength={160}
              value={senderEmail}
              onChange={(e) => setSenderEmail(e.target.value)}
              placeholder="Email Address"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
          <input
            type="text"
            required
            maxLength={120}
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder={kind === 'dmca' ? 'Claim Subject / Copyrighted Work' : 'Subject'}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
          {kind === 'dmca' && (
            <input
              type="url"
              maxLength={500}
              value={targetUrl}
              onChange={(e) => setTargetUrl(e.target.value)}
              placeholder="URL of the listed item (https://...)"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          )}
          <textarea
            rows={4}
            required
            maxLength={1500}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={
              kind === 'dmca'
                ? 'Include proof of ownership, description of the material, and your takedown statement.'
                : 'How can we help you?'
            }
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
          />
          {error && <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>}
          <button
            type="submit"
            disabled={busy}
            className={`w-full inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60 cursor-pointer ${
              kind === 'dmca' ? 'bg-rose-600 hover:bg-rose-700' : 'bg-emerald-600 hover:bg-emerald-700'
            }`}
          >
            <Send className="h-4 w-4" />
            <span>{busy ? 'Sending...' : kind === 'dmca' ? 'Submit Takedown Request' : 'Send Message'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}

export function CookieConsentBanner({
  enabled,
  title,
  message,
  acceptLabel,
  dismissLabel,
}: {
  enabled: boolean;
  title: string;
  message: string;
  acceptLabel: string;
  dismissLabel: string;
}) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!enabled) {
      setVisible(false);
      return;
    }
    try {
      const done = window.localStorage.getItem('potobox_cookie_consent_v1');
      if (!done) setVisible(true);
    } catch {
      setVisible(true);
    }
  }, [enabled]);

  if (!enabled || !visible) return null;

  const choose = (val: 'accepted' | 'dismissed') => {
    try {
      window.localStorage.setItem('potobox_cookie_consent_v1', val);
    } catch {
      // Ignore storage failures
    }
    setVisible(false);
  };

  return (
    <div
      role="region"
      aria-label="Cookie consent"
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-5 sm:max-w-sm z-40 rounded-2xl bg-white dark:bg-[#131D21] border border-slate-200 dark:border-slate-800 shadow-2xl p-4 animate-slide-up-soft"
    >
      <div className="flex items-start gap-3">
        <span className="h-9 w-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
          <Cookie className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-slate-900 dark:text-white">{title}</p>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">{message}</p>
          <div className="flex gap-2 mt-3">
            <button
              type="button"
              onClick={() => choose('accepted')}
              className="rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
            >
              {acceptLabel}
            </button>
            <button
              type="button"
              onClick={() => choose('dismissed')}
              className="rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              {dismissLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdBlockNotice({
  enabled,
  title,
  message,
  dismissLabel,
}: {
  enabled: boolean;
  title: string;
  message: string;
  dismissLabel: string;
}) {
  const [detected, setDetected] = useState(false);

  useEffect(() => {
    if (!enabled) {
      setDetected(false);
      return;
    }
    try {
      if (window.sessionStorage.getItem('potobox_adblock_ack') === '1') return;
    } catch {
      // ignore
    }
    const bait = document.createElement('div');
    bait.className = 'adsbox ad-banner ad-placement pub_300x250';
    bait.setAttribute('style', 'position:fixed;left:-9999px;top:-9999px;width:1px;height:1px;');
    document.body.appendChild(bait);
    const timer = window.setTimeout(() => {
      const style = window.getComputedStyle(bait);
      const hidden = bait.offsetParent === null || bait.offsetHeight === 0 || style.display === 'none' || style.visibility === 'hidden';
      bait.remove();
      if (hidden) setDetected(true);
    }, 350);
    return () => {
      window.clearTimeout(timer);
      bait.remove();
    };
  }, [enabled]);

  if (!enabled || !detected) return null;

  return (
    <div
      role="status"
      className="fixed top-20 left-1/2 -translate-x-1/2 z-40 w-[min(92vw,440px)] rounded-2xl bg-amber-50 dark:bg-[#1E1A10] border border-amber-200 dark:border-amber-800/70 shadow-xl p-4"
    >
      <div className="flex items-start gap-3">
        <span className="h-9 w-9 rounded-xl bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
          {detected ? <ShieldAlert className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-slate-900 dark:text-white">{title}</p>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{message}</p>
          <button
            type="button"
            onClick={() => {
              try {
                window.sessionStorage.setItem('potobox_adblock_ack', '1');
              } catch {
                // ignore
              }
              setDetected(false);
            }}
            className="mt-2.5 rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 cursor-pointer"
          >
            {dismissLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
