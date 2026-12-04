import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  CloudOff,
  Download,
  LogIn,
  LogOut,
  RefreshCw,
  Upload,
  X,
} from 'lucide-react';
import { useRef, useState, type ChangeEvent } from 'react';
import type { CloudUserSummary, ConnectivityMode, SyncConflict } from '../types/finance';
import type { SyncCounts } from '../utils/syncEngine';

interface CloudSyncModalProps {
  isOpen: boolean;
  connectivityMode: ConnectivityMode;
  isOnline: boolean;
  isSyncing: boolean;
  lastSyncedAt: string | null;
  syncError: string | null;
  syncCounts: SyncCounts;
  conflicts: SyncConflict[];
  cloudUser: CloudUserSummary | null;
  onClose: () => void;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSyncNow: (forceRetry?: boolean) => Promise<void>;
  onResolveConflict: (conflictId: string, strategy: 'keep_local' | 'keep_remote' | 'keep_both') => Promise<void>;
  onExportBackup: () => string;
  onRestoreBackup: (rawJson: string) => Promise<{ ok: boolean; error?: string }>;
  onExportCsv: () => void;
}

function formatSyncTimestamp(iso: string | null): string {
  if (!iso) return 'Not synced yet';
  try {
    return new Intl.DateTimeFormat('en-IN', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function CloudSyncModal({
  isOpen,
  connectivityMode,
  isOnline,
  isSyncing,
  lastSyncedAt,
  syncError,
  syncCounts,
  conflicts,
  cloudUser,
  onClose,
  onSignIn,
  onSignOut,
  onSyncNow,
  onResolveConflict,
  onExportBackup,
  onRestoreBackup,
  onExportCsv,
}: CloudSyncModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [backupMessage, setBackupMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  if (!isOpen) return null;

  const handleDownloadJsonBackup = () => {
    const json = onExportBackup();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `campussave-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setBackupMessage({ type: 'ok', text: 'Full IndexedDB backup downloaded as JSON.' });
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const res = await onRestoreBackup(text);
      if (res.ok) {
        setBackupMessage({ type: 'ok', text: 'Backup restored into local database.' });
      } else {
        setBackupMessage({ type: 'err', text: res.error ?? 'Invalid backup file.' });
      }
    } catch {
      setBackupMessage({ type: 'err', text: 'Could not read selected backup file.' });
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cloud-sync-modal-title"
    >
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 id="cloud-sync-modal-title" className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Account, Offline Storage &amp; Sync
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Changes always save to IndexedDB first and sync when online.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sync modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Connectivity & Sync Status Card */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {connectivityMode === 'offline' ? (
                  <CloudOff className="h-4 w-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                ) : connectivityMode === 'error' ? (
                  <AlertTriangle className="h-4 w-4 text-red-600 dark:text-red-400" aria-hidden="true" />
                ) : connectivityMode === 'syncing' ? (
                  <RefreshCw className="h-4 w-4 accent-text animate-spin" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 accent-text" aria-hidden="true" />
                )}
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {connectivityMode === 'offline'
                    ? 'Offline — Working without internet'
                    : connectivityMode === 'syncing'
                      ? 'Syncing — Synchronization in progress'
                      : connectivityMode === 'error'
                        ? 'Sync failed — Needs attention'
                        : 'Online — Connected to internet'}
                </span>
              </div>
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                Last sync: {formatSyncTimestamp(lastSyncedAt)}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-200/80 dark:border-slate-800 text-center">
              <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 py-2">
                <p className="font-mono text-base font-semibold accent-text tabular-nums">{syncCounts.syncedCount}</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Synced</p>
              </div>
              <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 py-2">
                <p className="font-mono text-base font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
                  {syncCounts.pendingCount}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Pending sync</p>
              </div>
              <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 py-2">
                <p className="font-mono text-base font-semibold text-red-600 dark:text-red-400 tabular-nums">
                  {syncCounts.failedCount + syncCounts.conflictCount}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Failed / Conflicts</p>
              </div>
            </div>

            {syncError && (
              <p role="alert" className="text-xs text-red-700 dark:text-red-400">
                {syncError}
              </p>
            )}
          </div>

          {/* Multi-Device Account Access */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Cloud Account</p>
                {cloudUser ? (
                  <>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {cloudUser.displayName || 'Student Account'}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{cloudUser.email}</p>
                  </>
                ) : (
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                    Sign in with Google to back up your IndexedDB ledger and sync across your phone and laptop.
                  </p>
                )}
              </div>

              {cloudUser ? (
                <button
                  type="button"
                  onClick={() => void onSignOut()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!isOnline}
                  onClick={() => void onSignIn()}
                  className="inline-flex items-center gap-1.5 rounded-lg accent-bg px-3.5 py-2 text-xs font-medium text-white disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sign in with Google</span>
                </button>
              )}
            </div>

            {cloudUser && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={!isOnline || isSyncing}
                  onClick={() => void onSyncNow(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg accent-bg px-3.5 py-2 text-xs font-medium text-white disabled:opacity-40 transition-colors"
                >
                  <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isSyncing ? 'Syncing...' : syncCounts.failedCount > 0 ? 'Retry Sync Now' : 'Sync Now'}</span>
                </button>
                {!isOnline && (
                  <span className="text-xs text-amber-700 dark:text-amber-400">
                    Waiting for internet — pending edits are safely queued locally.
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Multi-Device Conflicts */}
          {conflicts.length > 0 && (
            <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50/60 dark:bg-amber-950/30 p-4 space-y-3">
              <div>
                <h3 className="text-xs font-semibold text-amber-900 dark:text-amber-300">
                  Multi-Device Update Conflicts ({conflicts.length})
                </h3>
                <p className="text-xs text-amber-800/80 dark:text-amber-400 mt-0.5">
                  Choose which copy to keep so nothing is overwritten silently.
                </p>
              </div>
              <div className="space-y-2.5">
                {conflicts.map((conflict) => (
                  <div
                    key={conflict.id}
                    className="rounded-lg border border-amber-200 dark:border-amber-800 bg-white dark:bg-slate-900 p-3 space-y-2"
                  >
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">{conflict.label}</p>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => void onResolveConflict(conflict.id, 'keep_local')}
                        className="rounded-md border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        Keep This Device
                      </button>
                      <button
                        type="button"
                        onClick={() => void onResolveConflict(conflict.id, 'keep_remote')}
                        className="rounded-md border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        Keep Cloud Copy
                      </button>
                      {!conflict.localDeleted && !conflict.remoteDeleted && (
                        <button
                          type="button"
                          onClick={() => void onResolveConflict(conflict.id, 'keep_both')}
                          className="rounded-md accent-bg px-2.5 py-1 text-xs font-medium text-white"
                        >
                          Keep Both
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Local Backup & Export */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">Backup &amp; Export</h3>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleDownloadJsonBackup}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Backup JSON</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Restore JSON</span>
              </button>
              <button
                type="button"
                onClick={onExportCsv}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Export Month CSV</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleFileChange}
                className="hidden"
                aria-label="Choose JSON backup file"
              />
            </div>
            {backupMessage && (
              <p
                role="status"
                className={`text-xs ${
                  backupMessage.type === 'ok' ? 'accent-text' : 'text-red-700 dark:text-red-400'
                }`}
              >
                {backupMessage.text}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
