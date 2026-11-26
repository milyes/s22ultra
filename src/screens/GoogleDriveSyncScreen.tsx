import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  ExternalLink,
  FolderOpen,
  RefreshCw,
  Search,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { useAudioSync } from '../context/AudioSyncContext';
import { tr } from '../utils/i18n';

type LogFilter = 'ALL' | 'SUCCESS' | 'IN_PROGRESS' | 'FAILED';

export const GoogleDriveSyncScreen: React.FC = () => {
  const {
    appLanguage,
    recordings,
    remoteDriveFiles,
    isFetchingDriveFiles,
    driveUploadState,
    lastDriveSyncTimestamp,
    lastDriveSyncSummary,
    fetchRemoteDriveFiles,
    uploadAudioFileToGoogleDrive,
    triggerManualGoogleDriveSync,
    deleteRemoteDriveFile,
    syncLogs,
    userGoogleAccountEmail,
    isGoogleAccountConnected,
    setTab,
  } = useAudioSync();

  const [targetFolder, setTargetFolder] = useState('Z-CORE Captures');
  const [driveQuery, setDriveQuery] = useState('');
  const [logFilter, setLogFilter] = useState<LogFilter>('ALL');

  const pendingRecordings = useMemo(
    () => recordings.filter((r) => !r.isSynced && r.syncStatus !== 'CLOUD_SYNCED'),
    [recordings]
  );

  const filteredDriveFiles = useMemo(() => {
    const q = driveQuery.trim().toLowerCase();
    if (!q) return remoteDriveFiles;
    return remoteDriveFiles.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        f.folderName.toLowerCase().includes(q)
    );
  }, [driveQuery, remoteDriveFiles]);

  const filteredLogs = useMemo(() => {
    return syncLogs
      .filter((l) => {
        if (logFilter === 'ALL') return true;
        return l.status === logFilter;
      })
      .slice(0, 20);
  }, [logFilter, syncLogs]);

  return (
    <div className="space-y-6">
      {/* Status Hero Card */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-500">
              <Cloud className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900 dark:text-white">
                {tr(
                  appLanguage,
                  'Synchronisation Google Drive & Coffre Cloud',
                  'Google Drive Sync & Cloud Vault'
                )}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isGoogleAccountConnected
                  ? `${tr(appLanguage, 'Connecté à', 'Connected to')} ${userGoogleAccountEmail}`
                  : tr(
                      appLanguage,
                      'Compte déconnecté — connectez Google pour téléverser',
                      'Account disconnected — connect Google to upload'
                    )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => fetchRemoteDriveFiles(targetFolder)}
              disabled={isFetchingDriveFiles}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isFetchingDriveFiles ? 'animate-spin' : ''}`}
              />
              {tr(appLanguage, 'Vérifier / Actualiser', 'Verify / Refresh')}
            </button>
            <button
              type="button"
              onClick={() => triggerManualGoogleDriveSync(targetFolder)}
              disabled={driveUploadState.isUploading}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-bold whitespace-nowrap shrink-0"
            >
              <UploadCloud className="w-4 h-4" />
              {tr(appLanguage, 'Synchroniser Drive', 'Manual Drive Sync')}
            </button>
          </div>
        </div>

        {/* Target Folder & Last Sync Meta */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
          <div className="flex items-center gap-2">
            <FolderOpen className="w-4 h-4 text-slate-400 shrink-0" />
            <label className="text-xs font-semibold text-slate-500 whitespace-nowrap">
              {tr(appLanguage, 'Dossier cible :', 'Target folder:')}
            </label>
            <input
              type="text"
              value={targetFolder}
              onChange={(e) => setTargetFolder(e.target.value)}
              className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs font-mono text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="flex items-center justify-between md:justify-end gap-3 text-xs text-slate-500">
            <span>
              {lastDriveSyncTimestamp
                ? `${tr(appLanguage, 'Dernière sync :', 'Last sync:')} ${new Date(
                    lastDriveSyncTimestamp
                  ).toLocaleTimeString()} (${lastDriveSyncSummary})`
                : tr(appLanguage, 'Aucune sync manuelle récente', 'No recent manual sync')}
            </span>
            {!isGoogleAccountConnected && (
              <button
                type="button"
                onClick={() => setTab('LOGIN')}
                className="text-blue-500 font-semibold hover:underline"
              >
                {tr(appLanguage, 'Connexion', 'Sign in')}
              </button>
            )}
          </div>
        </div>

        {/* Active Upload Progress */}
        {driveUploadState.isUploading && (
          <div className="p-3.5 rounded-xl border border-blue-500/30 bg-blue-500/10 space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-blue-700 dark:text-blue-300">
              <span>
                {driveUploadState.currentFileName} — {driveUploadState.statusText}
              </span>
              <span className="font-mono tabular-nums">
                {driveUploadState.bytesTransferredText} ({driveUploadState.progressPercent}%)
              </span>
            </div>
            <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-blue-500 transition-all duration-200"
                style={{ width: `${driveUploadState.progressPercent}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Pending Upload Queue Callout */}
      {pendingRecordings.length > 0 && (
        <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="text-xs font-bold text-amber-800 dark:text-amber-300">
              {pendingRecordings.length}{' '}
              {tr(
                appLanguage,
                'fichier(s) audio locaux en attente de téléversement vers Google Drive',
                'local audio file(s) pending upload to Google Drive'
              )}
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {pendingRecordings.map((rec) => (
              <div
                key={rec.id}
                className="p-3 rounded-xl border border-amber-500/30 bg-white/80 dark:bg-slate-900/90 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                    {rec.title}
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 truncate">
                    {rec.fileName} • {rec.fileSizeMb} MB
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => uploadAudioFileToGoogleDrive(rec, targetFolder)}
                  disabled={driveUploadState.isUploading}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-[11px] font-semibold whitespace-nowrap shrink-0"
                >
                  <UploadCloud className="w-3.5 h-3.5" />
                  Drive
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Unified Synced Drive Files List */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            {tr(appLanguage, 'Fichiers Présents sur Google Drive', 'Files Stored on Google Drive')}{' '}
            <span className="text-slate-500 font-mono tabular-nums">
              ({filteredDriveFiles.length})
            </span>
          </h2>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={driveQuery}
              onChange={(e) => setDriveQuery(e.target.value)}
              placeholder={tr(appLanguage, 'Filtrer fichiers Drive...', 'Filter Drive files...')}
              className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        {filteredDriveFiles.length === 0 ? (
          <p className="text-xs text-slate-500 py-6 text-center">
            {tr(
              appLanguage,
              'Aucun fichier trouvé dans ce dossier Google Drive.',
              'No files found in this Google Drive folder.'
            )}
          </p>
        ) : (
          <div className="space-y-2">
            {filteredDriveFiles.map((file) => (
              <div
                key={file.id}
                className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                      {file.name}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 mt-0.5 tabular-nums">
                      /{file.folderName} • {file.sizeMb} MB •{' '}
                      {new Date(file.modifiedTime).toLocaleDateString()}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {file.webViewLink && (
                    <a
                      href={file.webViewLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-blue-500"
                      title="Google Drive"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => deleteRemoteDriveFile(file)}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-500"
                    title={tr(appLanguage, 'Supprimer de Drive', 'Delete from Drive')}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Operation Logs */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            {tr(appLanguage, 'Journal des Opérations Drive', 'Drive Operation Logs')}
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {(['ALL', 'SUCCESS', 'IN_PROGRESS', 'FAILED'] as LogFilter[]).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setLogFilter(status)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                  logFilter === status
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-2 max-h-64 overflow-y-auto">
          {filteredLogs.map((log) => (
            <div
              key={log.id}
              className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="font-mono text-xs text-slate-800 dark:text-slate-200 truncate">
                  {log.commandExecuted}
                </div>
                <div className="text-[11px] text-slate-500 tabular-nums">
                  {new Date(log.timestamp).toLocaleString()} • {log.bytesTransferred}
                </div>
              </div>
              <span
                className={`px-2 py-0.5 rounded text-[11px] font-semibold shrink-0 ${
                  log.status === 'SUCCESS'
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                    : log.status === 'FAILED'
                    ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                    : 'bg-slate-500/15 text-slate-500'
                }`}
              >
                {log.status}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
