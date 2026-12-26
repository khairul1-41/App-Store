import { Bell, ArrowRight, X } from 'lucide-react';
import type { AppNotification } from '../types';
import { formatCompactNumber } from '../utils/fileHelpers';

export function VisitPopup({
  notification,
  visitCount,
  visible,
  onClose,
  onOpenFile,
}: {
  notification: AppNotification | null;
  visitCount: number;
  visible: boolean;
  onClose: () => void;
  onOpenFile: (fileId: string) => void;
}) {
  if (!visible || !notification) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 right-4 sm:right-auto sm:left-5 sm:bottom-5 z-40 sm:w-[360px] rounded-2xl bg-white dark:bg-[#131D21] border border-emerald-200 dark:border-emerald-900/70 shadow-2xl p-4"
    >
      <div className="flex items-start gap-3">
        <div className="h-10 w-10 rounded-xl bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
          <Bell className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 tabular-nums">
              Update Alert · Visit #{formatCompactNumber(visitCount)}
            </p>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close notification"
              className="h-7 w-7 -mt-1 -mr-1 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5 leading-snug">
            {notification.title}
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 line-clamp-3">
            {notification.message}
          </p>
          <div className="mt-3 flex items-center gap-2">
            {notification.targetFileId && (
              <button
                type="button"
                onClick={() => {
                  onOpenFile(notification.targetFileId!);
                  onClose();
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors cursor-pointer"
              >
                <span>{notification.ctaLabel || 'View File'}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
