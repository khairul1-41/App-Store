import { X } from 'lucide-react';
import type { InfoDocType } from '../types';

export function InfoModal({
  doc,
  siteName,
  contactEmail,
  onClose,
  onOpenContactForm,
}: {
  doc: InfoDocType;
  siteName: string;
  contactEmail?: string;
  onClose: () => void;
  onOpenContactForm?: (kind: 'contact' | 'dmca') => void;
}) {
  if (!doc) return null;

  const content =
    doc === 'terms'
      ? {
          title: 'Terms of Use',
          body: [
            `Welcome to ${siteName}. All publicly listed files, guides, and resources can be downloaded directly without creating an account.`,
            'You agree to verify downloaded files before running or installing them and to comply with applicable local laws and software licenses.',
            'Reviews submitted publicly should remain respectful and helpful. Administrators reserve the right to moderate abusive content.',
          ],
        }
      : doc === 'privacy'
      ? {
          title: 'Privacy Policy',
          body: [
            `${siteName} does not require visitors to sign in or share personal contact details to browse or download files.`,
            'Aggregate counters (such as page visits, file views, download counts, and ad impressions) and browser-local preferences (language, theme, bookmarks, recent downloads) help keep the service fast and reliable.',
            'Only administrators sign in using Google Authentication through Firebase to manage the catalog.',
          ],
        }
      : doc === 'about'
      ? {
          title: `About ${siteName}`,
          body: [
            `${siteName} is a clean, login-free file download portal designed for speed, safety transparency, and effortless browsing on both mobile and desktop.`,
            'Every listing supports verified SHA-256 checksums, backup mirror links, version history changelogs, real user reviews, and instant release announcements.',
            'Use the Request a File button anytime if you need a tool or resource added to our catalog.',
          ],
        }
      : doc === 'contact'
      ? {
          title: 'Contact Us',
          body: [
            `Have a question, feedback, partnership inquiry, or broken-link concern? Reach out to the ${siteName} team directly.`,
            contactEmail
              ? `Direct email: ${contactEmail}`
              : 'Use our secure message form below — all submissions go straight to the private administrator inbox.',
          ],
        }
      : {
          title: 'DMCA Policy',
          body: [
            `${siteName} respects intellectual property rights and promptly reviews takedown requests for any listed resource.`,
            'If you believe a file link or preview image listed on this site infringes your copyright, submit a formal DMCA notice with the item URL and proof of ownership.',
            'Verified claims are removed promptly from the catalog and notification feed.',
          ],
        };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="info-modal-title"
    >
      <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#131D21] p-6 shadow-2xl border border-slate-200 dark:border-slate-800 animate-slide-up-soft">
        <div className="flex items-center justify-between gap-4 mb-4">
          <h2 id="info-modal-title" className="text-xl font-bold text-slate-900 dark:text-white">
            {content.title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="h-9 w-9 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="space-y-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {content.body.map((para, i) => (
            <p key={i}>{para}</p>
          ))}
        </div>
        <div className="mt-6 flex flex-col sm:flex-row gap-2.5">
          {(doc === 'contact' || doc === 'dmca') && onOpenContactForm && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenContactForm(doc === 'dmca' ? 'dmca' : 'contact');
              }}
              className={`flex-1 rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition-colors cursor-pointer ${
                doc === 'dmca' ? 'bg-rose-600 hover:bg-rose-700' : 'bg-sky-600 hover:bg-sky-700'
              }`}
            >
              {doc === 'dmca' ? 'Open DMCA Takedown Form' : 'Open Contact Form'}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors cursor-pointer"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
