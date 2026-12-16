import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  Download,
  ExternalLink,
  FolderOpen,
  Lock,
  LogOut,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { useAudioSync } from '../context/AudioSyncContext';
import { GoogleSignInButton } from '../components/GoogleSignInButton';
import { DriveRemoteFile } from '../types';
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
    isRealDriveMode,
    setRealDriveMode,
    hasRealDriveToken,
    isGoogleSigningIn,
    signInWithGoogleDriveOAuth,
    disconnectGoogleAccount,
    fetchRemoteDriveFiles,
    uploadAudioFileToGoogleDrive,
    triggerManualGoogleDriveSync,
    deleteRemoteDriveFile,
    downloadRemoteDriveFile,
    syncLogs,
    userGoogleAccountEmail,
    isGoogleAccountConnected,
  } = useAudioSync();

  const [targetFolder, setTargetFolder] = useState('Z-CORE Captures');
  const [driveQuery, setDriveQuery] = useState('');
  const [logFilter, setLogFilter] = useState<LogFilter>('ALL');
  const [deleteTarget, setDeleteTarget] = useState<DriveRemoteFile | null>(null);
  const [isDeletingFile, setIsDeletingFile] = useState(false);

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

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeletingFile(true);
    try {
      await deleteRemoteDriveFile(deleteTarget);
    } finally {
      setIsDeletingFile(false);
      setDeleteTarget(null);
    }
  };

  const canUseDriveActions = !isRealDriveMode || hasRealDriveToken;

  return (
    <div className="space-y-6">
      {/* Real Mode vs Local Preview Mode Banner */}
      <div
        className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 ${
          isRealDriveMode
            ? hasRealDriveToken
              ? 'border-emerald-500/40 bg-emerald-500/10'
              : 'border-blue-500/40 bg-blue-500/10'
            : 'border-amber-500/35 bg-amber-500/10'
        }`}
      >
        <div className="flex items-center gap-3">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center border ${
              isRealDriveMode
                ? hasRealDriveToken
                  ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-500'
                  : 'bg-blue-500/20 border-blue-500/40 text-blue-500'
                : 'bg-amber-500/20 border-amber-500/40 text-amber-500'
            }`}
          >
            {isRealDriveMode ? (
              <ShieldCheck className="w-5 h-5" />
            ) : (
              <Cloud className="w-5 h-5" />
            )}
          </div>
          <div>
            <div className="text-sm font-bold text-slate-900 dark:text-white flex flex-wrap items-center gap-2">
              <span>
                {isRealDriveMode
                  ? tr(
                      appLanguage,
                      'Mode Réel Google Drive (API v3)',
                      'Google Drive Real Mode (API v3)'
                    )
                  : tr(
                      appLanguage,
                      'Mode Aperçu Local (Sandbox)',
                      'Local Preview Mode (Sandbox)'
                    )}
              </span>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                  isRealDriveMode
                    ? hasRealDriveToken
                      ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                      : 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                    : 'bg-slate-500/20 text-slate-700 dark:text-slate-300'
                }`}
              >
                {isRealDriveMode
                  ? hasRealDriveToken
                    ? tr(appLanguage, 'OAuth2 LIVE', 'OAuth2 LIVE')
                    : tr(appLanguage, 'Jeton Requis', 'Auth Required')
                  : tr(appLanguage, 'Local', 'Local')}
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              {isRealDriveMode
                ? hasRealDriveToken
                  ? tr(
                      appLanguage,
                      `Transferts directs vers votre Google Drive (${userGoogleAccountEmail}) via OAuth2.`,
                      `Direct transfers to your Google Drive (${userGoogleAccountEmail}) via OAuth2.`
                    )
                  : tr(
                      appLanguage,
                      'Connectez votre compte Google OAuth2 pour lire, téléverser et gérer vos vrais fichiers Drive.',
                      'Sign in with Google OAuth2 to list, upload, download, and manage real Drive files.'
                    )
                : tr(
                    appLanguage,
                    'Aperçu hors-ligne dans le navigateur sans appel réseau vers Google Drive.',
                    'Offline browser preview without network calls to Google Drive.'
                  )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setRealDriveMode(!isRealDriveMode)}
            className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            {isRealDriveMode
              ? tr(appLanguage, 'Passer en Aperçu Local', 'Switch to Local Preview')
              : tr(appLanguage, 'Activer Mode Réel Drive', 'Enable Real Drive Mode')}
          </button>
          {isRealDriveMode && hasRealDriveToken && (
            <button
              type="button"
              onClick={() => disconnectGoogleAccount()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs font-semibold hover:bg-rose-500/20 whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              {tr(appLanguage, 'Déconnecter OAuth', 'Sign Out')}
            </button>
          )}
        </div>
      </div>

      {/* Prominent Google OAuth2 Sign-In Gate when Real Mode lacks in-memory token */}
      {isRealDriveMode && !hasRealDriveToken && (
        <div className="rounded-2xl border-2 border-blue-500/40 bg-white dark:bg-slate-900 p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-500 shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {tr(
                  appLanguage,
                  'Authentification Google Drive OAuth2 requise',
                  'Google Drive OAuth2 Authentication Required'
                )}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 max-w-xl">
                {tr(
                  appLanguage,
                  'Par sécurité, le jeton OAuth2 Google Drive est conservé uniquement en mémoire vive et n’est jamais sauvegardé dans le navigateur. Autorisez l’accès pour synchroniser vos captures audio.',
                  'For security, the Google Drive OAuth2 token is kept strictly in memory and never persisted in browser storage. Authorize access to sync your audio captures.'
                )}
              </p>
            </div>
          </div>

          <GoogleSignInButton
            onClick={signInWithGoogleDriveOAuth}
            isLoading={isGoogleSigningIn}
            appLanguage={appLanguage}
          />
        </div>
      )}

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
                {isRealDriveMode
                  ? hasRealDriveToken
                    ? `${tr(appLanguage, 'Session OAuth2 active :', 'Active OAuth2 session:')} ${userGoogleAccountEmail}`
                    : tr(
                        appLanguage,
                        'En attente de connexion Google OAuth2...',
                        'Waiting for Google OAuth2 sign-in...'
                      )
                  : isGoogleAccountConnected
                  ? `${tr(appLanguage, 'Profil local :', 'Local profile:')} ${userGoogleAccountEmail}`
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
              disabled={isFetchingDriveFiles || !canUseDriveActions}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isFetchingDriveFiles ? 'animate-spin' : ''}`}
              />
              {tr(appLanguage, 'Vérifier / Actualiser', 'Verify / Refresh')}
            </button>
            <button
              type="button"
              onClick={() => triggerManualGoogleDriveSync(targetFolder)}
              disabled={driveUploadState.isUploading || !canUseDriveActions}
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

        {driveUploadState.errorMessage && !driveUploadState.isUploading && (
          <div className="p-3 rounded-xl border border-rose-500/35 bg-rose-500/10 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{driveUploadState.errorMessage}</span>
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
                  disabled={driveUploadState.isUploading || !canUseDriveActions}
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

        {isRealDriveMode && !hasRealDriveToken ? (
          <p className="text-xs text-slate-500 py-6 text-center">
            {tr(
              appLanguage,
              'Connectez votre compte Google OAuth2 ci-dessus pour afficher vos vrais fichiers Google Drive.',
              'Sign in with Google OAuth2 above to display your real Google Drive files.'
            )}
          </p>
        ) : filteredDriveFiles.length === 0 ? (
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
                  <button
                    type="button"
                    onClick={() => downloadRemoteDriveFile(file)}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-emerald-500"
                    title={tr(appLanguage, 'Télécharger depuis Drive', 'Download from Drive')}
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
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
                    onClick={() => setDeleteTarget(file)}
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

      {/* Explicit Destructive Action Confirmation Modal for Google Drive DELETE */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-rose-500/40 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-500 shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {tr(
                      appLanguage,
                      'Confirmer la suppression sur Google Drive',
                      'Confirm Google Drive File Deletion'
                    )}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {isRealDriveMode
                      ? tr(
                          appLanguage,
                          'Action irréversible via API Google Drive v3',
                          'Permanent deletion via Google Drive API v3'
                        )
                      : tr(
                          appLanguage,
                          'Suppression de la liste locale',
                          'Remove from local preview list'
                        )}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !isDeletingFile && setDeleteTarget(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-1 text-xs">
              <div className="font-bold text-slate-900 dark:text-slate-100 break-all">
                {deleteTarget.name}
              </div>
              <div className="font-mono text-[11px] text-slate-500">
                /{deleteTarget.folderName} • {deleteTarget.sizeMb} MB
              </div>
              <div className="font-mono text-[10px] text-slate-400 break-all">
                ID: {deleteTarget.id}
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300">
              {tr(
                appLanguage,
                'Voulez-vous vraiment supprimer définitivement ce fichier de votre espace Google Drive ?',
                'Are you sure you want to permanently delete this file from your Google Drive?'
              )}
            </p>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={isDeletingFile}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
              >
                {tr(appLanguage, 'Annuler', 'Cancel')}
              </button>
              <button
                type="button"
                disabled={isDeletingFile}
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-xs font-bold"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {isDeletingFile
                  ? tr(appLanguage, 'Suppression...', 'Deleting...')
                  : tr(appLanguage, 'Supprimer définitivement', 'Delete Permanently')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

