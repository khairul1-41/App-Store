import { useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Database,
  Download,
  Flag,
  Mail,
  MessageSquarePlus,
  Trash2,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import type {
  AdminEmailRole,
  AdminMember,
  AdUnit,
  AppNotification,
  BrokenReport,
  Category,
  ContactMessage,
  DownloadFile,
  FileRequest,
  SiteSettings,
} from '../types';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../types';
import { buildBackupPayload, validateBackupJson } from '../utils/proHelpers';

export function AdminInboxTab({
  currentRole,
  reports,
  requests,
  messages,
  members,
  categories,
  files,
  notifications,
  ads,
  settings,
  onResolveReport,
  onDeleteReport,
  onUpdateRequestStatus,
  onDeleteRequest,
  onResolveMessage,
  onDeleteMessage,
  onAddAdminMember,
  onDeleteAdminMember,
  onRestoreBackup,
  onToast,
}: {
  currentRole: AdminEmailRole;
  reports: BrokenReport[];
  requests: FileRequest[];
  messages: ContactMessage[];
  members: AdminMember[];
  categories: Category[];
  files: DownloadFile[];
  notifications: AppNotification[];
  ads: AdUnit[];
  settings: SiteSettings;
  onResolveReport: (id: string, status: 'open' | 'resolved') => Promise<void>;
  onDeleteReport: (id: string) => Promise<void>;
  onUpdateRequestStatus: (id: string, status: 'pending' | 'added' | 'closed') => Promise<void>;
  onDeleteRequest: (id: string) => Promise<void>;
  onResolveMessage: (id: string, status: 'open' | 'resolved') => Promise<void>;
  onDeleteMessage: (id: string) => Promise<void>;
  onAddAdminMember: (uid: string, email: string, role: AdminEmailRole) => Promise<void>;
  onDeleteAdminMember: (uid: string) => Promise<void>;
  onRestoreBackup: (jsonText: string) => Promise<void>;
  onToast: (msg: string) => void;
}) {
  const [openSection, setOpenSection] = useState<'reports' | 'requests' | 'messages' | 'team' | 'backup'>('reports');
  const [newUid, setNewUid] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState<AdminEmailRole>('editor');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const canManageTeam = currentRole === 'owner' || currentRole === 'admin';
  const openReportsCount = reports.filter((r) => r.status === 'open').length;
  const pendingReqCount = requests.filter((r) => r.status === 'pending').length;
  const openMsgCount = messages.filter((m) => m.status === 'open').length;

  const handleExportBackup = () => {
    const payload = buildBackupPayload({
      categories,
      files,
      notifications,
      ads,
      settings,
    });
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `potobox-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    onToast('Full JSON backup exported.');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await file.text();
    const check = validateBackupJson(text);
    if (!check.valid) {
      onToast(check.error || 'Invalid backup JSON.');
      return;
    }
    setBusy(true);
    try {
      await onRestoreBackup(text);
    } finally {
      setBusy(false);
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUid.trim() || !newEmail.includes('@')) {
      onToast('Enter both Firebase Auth UID and valid email.');
      return;
    }
    setBusy(true);
    try {
      await onAddAdminMember(newUid.trim(), newEmail.trim(), newRole);
      setNewUid('');
      setNewEmail('');
    } finally {
      setBusy(false);
    }
  };

  const SectionHeader = ({
    id,
    icon: Icon,
    title,
    count,
    tone,
  }: {
    id: typeof openSection;
    icon: typeof Flag;
    title: string;
    count?: number;
    tone: string;
  }) => {
    const active = openSection === id;
    return (
      <button
        type="button"
        onClick={() => setOpenSection(active ? 'reports' : id)}
        className="w-full flex items-center justify-between gap-3 px-5 py-4 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
      >
        <span className="flex items-center gap-3 min-w-0">
          <span className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${tone}`}>
            <Icon className="h-4 w-4" />
          </span>
          <span className="font-bold text-sm text-slate-900 dark:text-white truncate">{title}</span>
          {typeof count === 'number' && count > 0 && (
            <span className="rounded-lg bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-bold text-slate-700 dark:text-slate-300 tabular-nums">
              {count}
            </span>
          )}
        </span>
        {active ? <ChevronUp className="h-4 w-4 text-slate-400" /> : <ChevronDown className="h-4 w-4 text-slate-400" />}
      </button>
    );
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-2xl bg-white dark:bg-[#131D21] border border-slate-200 dark:border-slate-800 p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Open Broken Reports</p>
          <p className="text-2xl font-extrabold text-amber-600 dark:text-amber-400 mt-1 tabular-nums">{openReportsCount}</p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#131D21] border border-slate-200 dark:border-slate-800 p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Pending File Requests</p>
          <p className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">{pendingReqCount}</p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#131D21] border border-slate-200 dark:border-slate-800 p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Open Contact / DMCA</p>
          <p className="text-2xl font-extrabold text-rose-600 dark:text-rose-400 mt-1 tabular-nums">{openMsgCount}</p>
        </div>
      </div>

      {/* Broken Link Reports */}
      <div className="rounded-2xl bg-white dark:bg-[#131D21] border border-slate-200 dark:border-slate-800 overflow-hidden">
        <SectionHeader
          id="reports"
          icon={Flag}
          title="Broken Link Reports"
          count={reports.length}
          tone="bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400"
        />
        {openSection === 'reports' && (
          <div className="px-5 pb-5 space-y-3 border-t border-slate-100 dark:border-slate-800 pt-4">
            {reports.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">No broken link reports yet.</p>
            ) : (
              reports.map((r) => (
                <div key={r.id} className="rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{r.fileTitle}</p>
                    <p className="text-xs font-medium text-amber-700 dark:text-amber-400 mt-0.5">{r.reason}</p>
                    {r.details && <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{r.details}</p>}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onResolveReport(r.id, r.status === 'open' ? 'resolved' : 'open')}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                        r.status === 'resolved'
                          ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                          : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>{r.status === 'resolved' ? 'Resolved' : 'Mark Fixed'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteReport(r.id)}
                      aria-label="Delete report"
                      className="h-8 w-8 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* File Requests */}
      <div className="rounded-2xl bg-white dark:bg-[#131D21] border border-slate-200 dark:border-slate-800 overflow-hidden">
        <SectionHeader
          id="requests"
          icon={MessageSquarePlus}
          title="Visitor File Requests"
          count={requests.length}
          tone="bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400"
        />
        {openSection === 'requests' && (
          <div className="px-5 pb-5 space-y-3 border-t border-slate-100 dark:border-slate-800 pt-4">
            {requests.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">No visitor file requests yet.</p>
            ) : (
              requests.map((req) => (
                <div key={req.id} className="rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{req.title}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {req.categoryName} · {req.format}
                    </p>
                    {req.notes && <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{req.notes}</p>}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      value={req.status}
                      onChange={(e) => onUpdateRequestStatus(req.id, e.target.value as 'pending' | 'added' | 'closed')}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200"
                    >
                      <option value="pending">Pending</option>
                      <option value="added">Added</option>
                      <option value="closed">Closed</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => onDeleteRequest(req.id)}
                      aria-label="Delete request"
                      className="h-8 w-8 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Contact & DMCA Inbox */}
      <div className="rounded-2xl bg-white dark:bg-[#131D21] border border-slate-200 dark:border-slate-800 overflow-hidden">
        <SectionHeader
          id="messages"
          icon={Mail}
          title="Contact & DMCA Inbox"
          count={messages.length}
          tone="bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400"
        />
        {openSection === 'messages' && (
          <div className="px-5 pb-5 space-y-3 border-t border-slate-100 dark:border-slate-800 pt-4">
            {messages.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">No contact or DMCA messages yet.</p>
            ) : (
              messages.map((m) => (
                <div key={m.id} className="rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 p-3.5 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 dark:text-white">
                        [{m.kind.toUpperCase()}] {m.subject}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        From {m.senderName} ({m.senderEmail})
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onResolveMessage(m.id, m.status === 'open' ? 'resolved' : 'open')}
                        className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                          m.status === 'resolved'
                            ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                            : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {m.status === 'resolved' ? 'Resolved' : 'Resolve'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteMessage(m.id)}
                        aria-label="Delete message"
                        className="h-8 w-8 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  {m.targetUrl && (
                    <p className="text-xs text-sky-600 dark:text-sky-400 break-all">Target URL: {m.targetUrl}</p>
                  )}
                  <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{m.message}</p>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Multi-Admin Roles */}
      <div className="rounded-2xl bg-white dark:bg-[#131D21] border border-slate-200 dark:border-slate-800 overflow-hidden">
        <SectionHeader
          id="team"
          icon={Users}
          title="Multi-Admin Team & Roles"
          count={members.length + 1}
          tone="bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400"
        />
        {openSection === 'team' && (
          <div className="px-5 pb-5 space-y-4 border-t border-slate-100 dark:border-slate-800 pt-4">
            <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-900/50 p-3 flex items-center justify-between">
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">{BOOTSTRAPPED_ADMIN_EMAIL}</p>
                <p className="text-xs text-emerald-700 dark:text-emerald-400">Primary Owner (protected)</p>
              </div>
              <span className="text-xs font-bold uppercase text-emerald-700 dark:text-emerald-300">Owner</span>
            </div>

            {members.map((mem) => (
              <div key={mem.id} className="rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 p-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{mem.email}</p>
                  <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">UID: {mem.id}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs font-bold uppercase text-sky-700 dark:text-sky-300">{mem.role}</span>
                  {canManageTeam && (
                    <button
                      type="button"
                      onClick={() => onDeleteAdminMember(mem.id)}
                      aria-label="Remove team member"
                      className="h-8 w-8 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}

            {canManageTeam ? (
              <form onSubmit={handleAddMember} className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-4 space-y-3">
                <p className="text-xs font-bold text-slate-700 dark:text-slate-300">Add Admin or Editor (requires Firebase Auth UID)</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    value={newUid}
                    onChange={(e) => setNewUid(e.target.value)}
                    placeholder="Firebase Auth UID"
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-white"
                  />
                  <input
                    type="email"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="member@email.com"
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-white"
                  />
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as AdminEmailRole)}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-white"
                  >
                    <option value="editor">Editor (Files & Inbox)</option>
                    <option value="admin">Admin (Full Access)</option>
                    <option value="owner">Owner</option>
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-60 cursor-pointer"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>Add Team Member</span>
                </button>
              </form>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">Your current role ({currentRole}) has read-only access to team management.</p>
            )}
          </div>
        )}
      </div>

      {/* 1-Click JSON Backup & Restore */}
      <div className="rounded-2xl bg-white dark:bg-[#131D21] border border-slate-200 dark:border-slate-800 overflow-hidden">
        <SectionHeader
          id="backup"
          icon={Database}
          title="1-Click Full Backup & Restore (JSON)"
          tone="bg-violet-100 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400"
        />
        {openSection === 'backup' && (
          <div className="px-5 pb-5 space-y-4 border-t border-slate-100 dark:border-slate-800 pt-4">
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Export categories ({categories.length}), files ({files.length}), notifications ({notifications.length}), ads ({ads.length}), and global settings into a portable JSON snapshot. Restore validates schema before writing.
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleExportBackup}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 cursor-pointer"
              >
                <Download className="h-4 w-4" />
                <span>Export JSON Backup</span>
              </button>
              {canManageTeam && (
                <>
                  <input ref={fileRef} type="file" accept="application/json,.json" onChange={handleImportFile} className="hidden" />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => fileRef.current?.click()}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
                  >
                    <Upload className="h-4 w-4" />
                    <span>{busy ? 'Restoring...' : 'Restore JSON Backup'}</span>
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
