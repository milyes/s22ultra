import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AppLanguage,
  AppThemeMode,
  AudioRecording,
  CapturedPhoto,
  CommandMacro,
  Contact,
  DriveRemoteFile,
  DriveUploadState,
  Ia22SessionState,
  NavigationTab,
  PlayerState,
  PredefinedTermuxScript,
  RcloneSyncConfig,
  RealDeviceParameters,
  RecorderState,
  SyncLog,
  TermuxExecutionResult,
  ToastMessage,
} from '../types';
import {
  DEFAULT_GOOGLE_DISPLAY_NAME,
  DEFAULT_GOOGLE_EMAIL,
  DEFAULT_RCLONE_CONFIG,
  DEFAULT_REAL_PARAMETERS,
  INITIAL_IA22_SESSION,
  INITIAL_MACROS,
  INITIAL_RECORDINGS,
  NESRIN_OUIS_CONTACT,
  PREDEFINED_TERMUX_SCRIPTS,
  STREAM_CHANNEL_PRESETS,
  buildRcloneCopyCommand,
  generateSeededSyncLogs,
} from '../data/seedData';
import {
  AudioInputDeviceInfo,
  LiveRecorderSession,
  blobToBase64,
  deleteAudioBlob,
  getAudioBlob,
  listAudioInputDevices,
  saveAudioBlob,
  startBrowserAudioRecording,
} from '../services/audioEngine';
import {
  DriveAuthExpiredError,
  createFallbackAudioBlobForRecording,
  deleteDriveFileReal,
  downloadDriveFileReal,
  getDriveAccessToken,
  initGoogleDriveAuth,
  listDriveFilesInFolderReal,
  signInWithGoogleDrive,
  signOutGoogleDrive,
  uploadRecordingToDriveReal,
} from '../services/googleDriveRealService';
import { parseGoogleContactsCsv } from '../utils/csvParser';

const STORAGE_PREFIX = 'ash_v1_';

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function saveToStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

interface AudioSyncContextValue {
  // Navigation & Appearance
  selectedTab: NavigationTab;
  setTab: (tab: NavigationTab) => void;
  themeMode: AppThemeMode;
  setThemeMode: (mode: AppThemeMode) => void;
  appLanguage: AppLanguage;
  setAppLanguage: (lang: AppLanguage) => void;
  isDarkEffective: boolean;

  // Toasts
  toasts: ToastMessage[];
  showToast: (text: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: number) => void;

  // Recordings & Search
  recordings: AudioRecording[];
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  selectedRecordingIds: number[];
  isSelectionMode: boolean;
  toggleRecordingSelection: (id: number) => void;
  selectAllRecordings: () => void;
  clearSelection: () => void;
  deleteRecording: (id: number) => void;
  updateRecording: (rec: AudioRecording) => void;
  updateTranscription: (rec: AudioRecording, newText: string) => void;
  shareRecordingFile: (rec: AudioRecording) => Promise<void>;

  // Live Recorder & Micro Hardware
  recorderState: RecorderState;
  useForegroundServiceRecording: boolean;
  setUseForegroundServiceRecording: (enabled: boolean) => void;
  availableMics: AudioInputDeviceInfo[];
  selectedMicDeviceId: string;
  setSelectedMicDeviceId: (deviceId: string) => void;
  micGain: number;
  setMicGain: (gain: number) => void;
  micEchoCancellation: boolean;
  setMicEchoCancellation: (enabled: boolean) => void;
  micNoiseSuppression: boolean;
  setMicNoiseSuppression: (enabled: boolean) => void;
  refreshMicDevices: (requestPermission?: boolean) => Promise<void>;
  startRecording: (customName?: string) => Promise<void>;
  togglePauseRecording: () => void;
  stopAndSaveRecording: (customTitle?: string) => Promise<void>;
  discardRecording: () => Promise<void>;
  toggleSilenceDetection: (enabled: boolean) => void;

  // Audio Player
  playerState: PlayerState;
  togglePlayPause: (recording: AudioRecording) => Promise<void>;
  seekTo: (seconds: number, recording?: AudioRecording) => void;
  setPlaybackSpeed: (speed: number) => void;

  // Cloud Sync, Rclone & Google Drive
  syncLogs: SyncLog[];
  isSyncingActive: boolean;
  syncProgressPercent: number;
  activeSyncCommand: string;
  isAutoSyncEnabled: boolean;
  toggleAutoSync: (enabled: boolean) => void;
  rcloneConfig: RcloneSyncConfig;
  updateRcloneConfig: (cfg: RcloneSyncConfig) => void;
  runRcloneSync: (recording: AudioRecording) => void;
  batchSyncSelectedRecordings: () => void;
  runCustomRcloneCommand: (command: string) => void;
  triggerBackgroundSyncNow: () => void;
  remoteDriveFiles: DriveRemoteFile[];
  isFetchingDriveFiles: boolean;
  driveUploadState: DriveUploadState;
  lastDriveSyncTimestamp: number | null;
  lastDriveSyncSummary: string | null;
  isRealDriveMode: boolean;
  setRealDriveMode: (enabled: boolean) => void;
  hasRealDriveToken: boolean;
  isGoogleSigningIn: boolean;
  signInWithGoogleDriveOAuth: () => Promise<void>;
  fetchRemoteDriveFiles: (folderName?: string) => Promise<void>;
  uploadAudioFileToGoogleDrive: (recording: AudioRecording, folderName?: string) => Promise<void>;
  triggerManualGoogleDriveSync: (folderName?: string) => Promise<void>;
  deleteRemoteDriveFile: (file: DriveRemoteFile) => Promise<void>;
  downloadRemoteDriveFile: (file: DriveRemoteFile) => Promise<void>;

  // Google Account / Auth
  userGoogleAccountEmail: string;
  googleAccountDisplayName: string;
  isGoogleAccountConnected: boolean;
  updateGoogleAccount: (email: string, displayName: string) => void;
  disconnectGoogleAccount: () => Promise<void>;
  connectPrimaryAccount: () => void;

  // Real Device Mode
  realDeviceParameters: RealDeviceParameters;
  toggleRealParameter: (key: keyof RealDeviceParameters, enabled: boolean) => void;
  activateAllRealModeParameters: () => void;

  // Contacts
  contacts: Contact[];
  contactsSearchQuery: string;
  setContactsSearchQuery: (q: string) => void;
  filterStarredOnly: boolean;
  toggleFilterStarredOnly: () => void;
  addContact: (contact: Omit<Contact, 'id'>) => void;
  updateContact: (contact: Contact) => void;
  deleteContact: (id: number) => void;
  toggleContactStarred: (contact: Contact) => void;
  importContactsFromCsv: (csvText: string) => number;
  restoreDefaultContact: () => void;

  // Live Stream
  currentStreamUrl: string;
  currentStreamTitle: string;
  setStream: (url: string, title: string) => void;

  // Termux Macros, Predefined Scripts & IA22
  macros: CommandMacro[];
  addMacro: (macro: Omit<CommandMacro, 'id'>) => void;
  updateMacro: (macro: CommandMacro) => void;
  deleteMacro: (id: number) => void;
  toggleFavoriteMacro: (id: number) => void;
  executeMacro: (macro: CommandMacro) => void;
  executeCustomTermuxCommand: (command: string, label?: string) => void;
  predefinedScripts: PredefinedTermuxScript[];
  executionHistory: TermuxExecutionResult[];
  lastExecutionResult: TermuxExecutionResult | null;
  executePredefinedScript: (
    script: PredefinedTermuxScript,
    customArgs: Record<string, string>,
    runInBackground: boolean
  ) => TermuxExecutionResult;
  ia22SessionStatus: Ia22SessionState;
  setIa22TunnelUrl: (url: string) => void;
  pingIa22Tunnel: () => Promise<void>;
  triggerIa22AdbSimulation: () => void;
  wipeIa22SessionTraces: () => void;

  // AI Studio (Gemini Server-Side)
  isAiAnalyzing: boolean;
  aiAnalysisResult: {
    summary: string;
    transcription: string;
    keyPoints: string[];
  } | null;
  aiError: string | null;
  analyzeRecordingWithAi: (
    recording: AudioRecording,
    customPrompt?: string
  ) => Promise<void>;

  // Camera Gallery
  capturedPhotos: CapturedPhoto[];
  addCapturedPhoto: (photo: CapturedPhoto) => void;
  deleteCapturedPhoto: (id: string) => void;
}

const AudioSyncContext = createContext<AudioSyncContextValue | null>(null);

export const AudioSyncProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [selectedTab, setSelectedTab] = useState<NavigationTab>('RECORDER_VAULT');
  const [themeMode, setThemeModeState] = useState<AppThemeMode>(() =>
    loadFromStorage<AppThemeMode>('themeMode', 'DARK')
  );
  const [appLanguage, setAppLanguageState] = useState<AppLanguage>(() =>
    loadFromStorage<AppLanguage>('language', 'FRENCH')
  );

  const [systemPrefersDark, setSystemPrefersDark] = useState(() =>
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: dark)').matches
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const isDarkEffective =
    themeMode === 'DARK' || (themeMode === 'SYSTEM' && systemPrefersDark);

  useEffect(() => {
    const root = document.documentElement;
    if (isDarkEffective) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [isDarkEffective]);

  const setThemeMode = useCallback((mode: AppThemeMode) => {
    setThemeModeState(mode);
    saveToStorage('themeMode', mode);
  }, []);

  const setAppLanguage = useCallback((lang: AppLanguage) => {
    setAppLanguageState(lang);
    saveToStorage('language', lang);
  }, []);

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toastCounter = useRef(1);
  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (text: string, type: ToastMessage['type'] = 'info') => {
      const id = toastCounter.current++;
      setToasts((prev) => [...prev.slice(-3), { id, text, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3800);
    },
    []
  );

  // Domain Collections
  const [recordings, setRecordings] = useState<AudioRecording[]>(() =>
    loadFromStorage<AudioRecording[]>('recordings', INITIAL_RECORDINGS)
  );
  useEffect(() => saveToStorage('recordings', recordings), [recordings]);

  const [macros, setMacros] = useState<CommandMacro[]>(() =>
    loadFromStorage<CommandMacro[]>('macros', INITIAL_MACROS)
  );
  useEffect(() => saveToStorage('macros', macros), [macros]);

  const [contacts, setContacts] = useState<Contact[]>(() =>
    loadFromStorage<Contact[]>('contacts', [NESRIN_OUIS_CONTACT])
  );
  useEffect(() => saveToStorage('contacts', contacts), [contacts]);

  const [syncLogs, setSyncLogs] = useState<SyncLog[]>(() =>
    loadFromStorage<SyncLog[]>('syncLogs', generateSeededSyncLogs())
  );
  useEffect(() => saveToStorage('syncLogs', syncLogs.slice(0, 260)), [syncLogs]);

  const [rcloneConfig, setRcloneConfig] = useState<RcloneSyncConfig>(() =>
    loadFromStorage<RcloneSyncConfig>('rcloneConfig', DEFAULT_RCLONE_CONFIG)
  );
  useEffect(() => saveToStorage('rcloneConfig', rcloneConfig), [rcloneConfig]);

  const [realDeviceParameters, setRealDeviceParameters] =
    useState<RealDeviceParameters>(() =>
      loadFromStorage<RealDeviceParameters>(
        'realDeviceParameters',
        DEFAULT_REAL_PARAMETERS
      )
    );
  useEffect(
    () => saveToStorage('realDeviceParameters', realDeviceParameters),
    [realDeviceParameters]
  );

  const [userGoogleAccountEmail, setUserGoogleAccountEmail] = useState<string>(() =>
    loadFromStorage<string>('googleEmail', DEFAULT_GOOGLE_EMAIL)
  );
  const [googleAccountDisplayName, setGoogleAccountDisplayName] = useState<string>(
    () => loadFromStorage<string>('googleDisplayName', DEFAULT_GOOGLE_DISPLAY_NAME)
  );
  const [isGoogleAccountConnected, setIsGoogleAccountConnected] = useState<boolean>(
    () => loadFromStorage<boolean>('googleConnected', true)
  );

  const [isRealDriveMode, setRealDriveModeState] = useState<boolean>(() =>
    loadFromStorage<boolean>('realDriveMode', true)
  );
  const setRealDriveMode = useCallback((enabled: boolean) => {
    setRealDriveModeState(enabled);
    saveToStorage('realDriveMode', enabled);
  }, []);

  const [hasRealDriveToken, setHasRealDriveToken] = useState<boolean>(() =>
    Boolean(getDriveAccessToken())
  );
  const [isGoogleSigningIn, setIsGoogleSigningIn] = useState<boolean>(false);

  useEffect(() => saveToStorage('googleEmail', userGoogleAccountEmail), [userGoogleAccountEmail]);
  useEffect(() => saveToStorage('googleDisplayName', googleAccountDisplayName), [googleAccountDisplayName]);
  useEffect(() => saveToStorage('googleConnected', isGoogleAccountConnected), [isGoogleAccountConnected]);

  useEffect(() => {
    const unsubscribe = initGoogleDriveAuth(
      (user, _token) => {
        setHasRealDriveToken(true);
        setIsGoogleAccountConnected(true);
        if (user.email) {
          setUserGoogleAccountEmail(user.email);
        }
        if (user.displayName) {
          setGoogleAccountDisplayName(user.displayName);
        }
      },
      () => {
        setHasRealDriveToken(false);
      }
    );
    return () => unsubscribe();
  }, []);

  const [capturedPhotos, setCapturedPhotos] = useState<CapturedPhoto[]>(() =>
    loadFromStorage<CapturedPhoto[]>('capturedPhotos', [])
  );
  useEffect(() => saveToStorage('capturedPhotos', capturedPhotos), [capturedPhotos]);

  // Search & Batch Selection
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRecordingIds, setSelectedRecordingIds] = useState<number[]>([]);
  const isSelectionMode = selectedRecordingIds.length > 0;

  const toggleRecordingSelection = useCallback((id: number) => {
    setSelectedRecordingIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }, []);

  const selectAllRecordings = useCallback(() => {
    setSelectedRecordingIds(recordings.map((r) => r.id));
  }, [recordings]);

  const clearSelection = useCallback(() => {
    setSelectedRecordingIds([]);
  }, []);

  const appendSyncLog = useCallback((log: Omit<SyncLog, 'id' | 'timestamp'>) => {
    setSyncLogs((prev) => [
      {
        ...log,
        id: Date.now() + Math.floor(Math.random() * 1000),
        timestamp: Date.now(),
      },
      ...prev,
    ]);
  }, []);

  // Cloud Sync Engine State
  const [isSyncingActive, setIsSyncingActive] = useState(false);
  const [syncProgressPercent, setSyncProgressPercent] = useState(0);
  const [activeSyncCommand, setActiveSyncCommand] = useState('');
  const [isAutoSyncEnabled, setIsAutoSyncEnabled] = useState<boolean>(
    rcloneConfig.autoSyncEnabled
  );
  const [remoteDriveFiles, setRemoteDriveFiles] = useState<DriveRemoteFile[]>([]);
  const [isFetchingDriveFiles, setIsFetchingDriveFiles] = useState(false);
  const [driveUploadState, setDriveUploadState] = useState<DriveUploadState>({
    isUploading: false,
    currentFileName: null,
    progressPercent: 0,
    bytesTransferredText: '',
    statusText: 'Prêt',
    errorMessage: null,
  });
  const [lastDriveSyncTimestamp, setLastDriveSyncTimestamp] = useState<number | null>(
    null
  );
  const [lastDriveSyncSummary, setLastDriveSyncSummary] = useState<string | null>(
    null
  );

  const toggleAutoSync = useCallback(
    (enabled: boolean) => {
      setIsAutoSyncEnabled(enabled);
      setRcloneConfig((prev) => ({ ...prev, autoSyncEnabled: enabled }));
      showToast(
        appLanguage === 'FRENCH'
          ? enabled
            ? 'Auto-Sync activé vers Google Drive'
            : 'Auto-Sync désactivé'
          : enabled
          ? 'Auto-Sync enabled to Google Drive'
          : 'Auto-Sync disabled',
        'info'
      );
    },
    [appLanguage, showToast]
  );

  const updateRcloneConfig = useCallback((cfg: RcloneSyncConfig) => {
    setRcloneConfig(cfg);
    setIsAutoSyncEnabled(cfg.autoSyncEnabled);
  }, []);

  const fetchRemoteDriveFiles = useCallback(
    async (folderName = 'Z-CORE Captures') => {
      if (isRealDriveMode) {
        const token = getDriveAccessToken();
        if (!token) {
          setRemoteDriveFiles([]);
          setIsFetchingDriveFiles(false);
          return;
        }
        setIsFetchingDriveFiles(true);
        try {
          const files = await listDriveFilesInFolderReal(token, folderName);
          setRemoteDriveFiles(files);
        } catch (err) {
          if (err instanceof DriveAuthExpiredError) {
            setHasRealDriveToken(false);
            setRemoteDriveFiles([]);
            showToast(
              appLanguage === 'FRENCH'
                ? 'Session Google Drive expirée. Veuillez vous reconnecter.'
                : 'Google Drive session expired. Please sign in again.',
              'warning'
            );
          } else {
            showToast(
              err instanceof Error
                ? err.message
                : appLanguage === 'FRENCH'
                ? 'Erreur de lecture Google Drive'
                : 'Failed to list Google Drive files',
              'error'
            );
          }
        } finally {
          setIsFetchingDriveFiles(false);
        }
        return;
      }

      setIsFetchingDriveFiles(true);
      setTimeout(() => {
        const synced = recordings.filter(
          (r) => r.isSynced || r.syncStatus === 'CLOUD_SYNCED'
        );
        const mapped: DriveRemoteFile[] = synced.map((rec) => ({
          id: `gdrive_${rec.id}`,
          name: rec.fileName,
          mimeType: rec.mimeType || 'audio/wav',
          sizeBytes: Math.round(rec.fileSizeMb * 1024 * 1024),
          sizeMb: rec.fileSizeMb,
          modifiedTime: new Date(rec.timestamp).toISOString(),
          webViewLink: `https://drive.google.com/file/d/drive_${rec.id}/view`,
          folderName,
        }));
        setRemoteDriveFiles(mapped);
        setIsFetchingDriveFiles(false);
      }, 320);
    },
    [appLanguage, isRealDriveMode, recordings, showToast]
  );

  useEffect(() => {
    if (!isRealDriveMode || hasRealDriveToken) {
      fetchRemoteDriveFiles();
    } else {
      setRemoteDriveFiles([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRealDriveMode, hasRealDriveToken]);

  const runRcloneSync = useCallback(
    (recording: AudioRecording) => {
      const cmd = buildRcloneCopyCommand(
        rcloneConfig,
        recording.localPath,
        recording.fileName
      );
      setIsSyncingActive(true);
      setActiveSyncCommand(cmd);
      setSyncProgressPercent(10);

      setRecordings((prev) =>
        prev.map((r) =>
          r.id === recording.id
            ? {
                ...r,
                syncStatus: 'SYNCING',
                cloudPath: `${rcloneConfig.remoteName}:${rcloneConfig.remotePath}${r.fileName}`,
              }
            : r
        )
      );

      const steps = [30, 58, 84, 100];
      steps.forEach((pct, idx) => {
        setTimeout(() => {
          setSyncProgressPercent(pct);
          if (pct === 100) {
            setRecordings((prev) =>
              prev.map((r) =>
                r.id === recording.id
                  ? {
                      ...r,
                      isSynced: !rcloneConfig.dryRun,
                      syncStatus: rcloneConfig.dryRun
                        ? r.syncStatus
                        : 'CLOUD_SYNCED',
                      cloudPath: `${rcloneConfig.remoteName}:${rcloneConfig.remotePath}${r.fileName}`,
                    }
                  : r
              )
            );
            appendSyncLog({
              recordingId: recording.id,
              commandExecuted: cmd,
              status: 'SUCCESS',
              progressPercent: 100,
              bytesTransferred: `${recording.fileSizeMb} MB`,
              errorMessage: null,
            });
            setLastDriveSyncTimestamp(Date.now());
            setLastDriveSyncSummary(
              `${recording.fileName} -> ${rcloneConfig.remoteName}:${rcloneConfig.remotePath}`
            );
            setIsSyncingActive(false);
            showToast(
              appLanguage === 'FRENCH'
                ? `Synchronisé sur Drive : ${recording.fileName}`
                : `Synced to Drive: ${recording.fileName}`,
              'success'
            );
          }
        }, (idx + 1) * 280);
      });
    },
    [appLanguage, appendSyncLog, rcloneConfig, showToast]
  );

  const batchSyncSelectedRecordings = useCallback(() => {
    const targets = recordings.filter((r) => selectedRecordingIds.includes(r.id));
    if (targets.length === 0) return;
    targets.forEach((rec, i) => {
      setTimeout(() => runRcloneSync(rec), i * 350);
    });
    setSelectedRecordingIds([]);
  }, [recordings, runRcloneSync, selectedRecordingIds]);

  const runCustomRcloneCommand = useCallback(
    (command: string) => {
      const trimmed = command.trim();
      if (!trimmed) return;
      setIsSyncingActive(true);
      setActiveSyncCommand(trimmed);
      setSyncProgressPercent(25);
      setTimeout(() => setSyncProgressPercent(70), 300);
      setTimeout(() => {
        setSyncProgressPercent(100);
        appendSyncLog({
          recordingId: null,
          commandExecuted: trimmed,
          status: 'SUCCESS',
          progressPercent: 100,
          bytesTransferred: '2.4 MB',
          errorMessage: null,
        });
        setIsSyncingActive(false);
        showToast(
          appLanguage === 'FRENCH'
            ? `Commande exécutée : ${trimmed.split(' ').slice(0, 2).join(' ')}`
            : `Command executed: ${trimmed.split(' ').slice(0, 2).join(' ')}`,
          'success'
        );
      }, 750);
    },
    [appLanguage, appendSyncLog, showToast]
  );

  const triggerBackgroundSyncNow = useCallback(() => {
    const unsynced = recordings.filter((r) => !r.isSynced);
    if (unsynced.length > 0) {
      unsynced.forEach((r, idx) => {
        setTimeout(() => runRcloneSync(r), idx * 300);
      });
    } else {
      runCustomRcloneCommand(
        `rclone sync ./storage/ ${rcloneConfig.remoteName}:${rcloneConfig.remotePath} --progress`
      );
    }
  }, [rcloneConfig, recordings, runCustomRcloneCommand, runRcloneSync]);

  const uploadAudioFileToGoogleDrive = useCallback(
    async (recording: AudioRecording, folderName = 'Z-CORE Captures') => {
      if (isRealDriveMode) {
        const token = getDriveAccessToken();
        if (!token) {
          setDriveUploadState({
            isUploading: false,
            currentFileName: null,
            progressPercent: 0,
            bytesTransferredText: '',
            statusText:
              appLanguage === 'FRENCH'
                ? 'Authentification Google Drive requise'
                : 'Google Drive authentication required',
            errorMessage:
              appLanguage === 'FRENCH'
                ? 'Cliquez sur « Se connecter avec Google » pour autoriser Google Drive.'
                : 'Click "Sign in with Google" to authorize Google Drive access.',
          });
          showToast(
            appLanguage === 'FRENCH'
              ? 'Connectez-vous avec Google OAuth2 avant de téléverser vers Drive.'
              : 'Sign in with Google OAuth2 before uploading to Drive.',
            'warning'
          );
          return;
        }

        setDriveUploadState({
          isUploading: true,
          currentFileName: recording.fileName,
          progressPercent: 20,
          bytesTransferredText: `0.0 MB / ${recording.fileSizeMb} MB`,
          statusText:
            appLanguage === 'FRENCH'
              ? `Préparation du fichier audio (${folderName})...`
              : `Preparing audio payload (${folderName})...`,
          errorMessage: null,
        });

        setRecordings((prev) =>
          prev.map((r) =>
            r.id === recording.id
              ? {
                  ...r,
                  syncStatus: 'SYNCING',
                  cloudPath: `gdrive:/${folderName}/${r.fileName}`,
                }
              : r
          )
        );

        try {
          const storedBlob = recording.hasLocalBlob
            ? await getAudioBlob(recording.id)
            : null;
          let uploadBlob: Blob;
          let uploadMime: string;
          let uploadFileName: string;

          if (storedBlob && storedBlob.size > 0) {
            uploadBlob = storedBlob;
            uploadMime = storedBlob.type || recording.mimeType || 'audio/webm';
            uploadFileName = recording.fileName;
          } else {
            const fallback = createFallbackAudioBlobForRecording(recording);
            uploadBlob = fallback.blob;
            uploadMime = fallback.mimeType;
            uploadFileName = fallback.fileName;
          }

          const payloadMb = Number((uploadBlob.size / (1024 * 1024)).toFixed(2)) || recording.fileSizeMb;

          setDriveUploadState({
            isUploading: true,
            currentFileName: uploadFileName,
            progressPercent: 60,
            bytesTransferredText: `${payloadMb} MB`,
            statusText:
              appLanguage === 'FRENCH'
                ? `Envoi multipart vers Google Drive (${folderName})...`
                : `Multipart upload to Google Drive (${folderName})...`,
            errorMessage: null,
          });

          const uploaded = await uploadRecordingToDriveReal(
            token,
            folderName,
            uploadFileName,
            uploadBlob,
            uploadMime
          );

          const finalCloudPath = `gdrive:/${uploaded.folderName}/${uploaded.name}`;
          setRecordings((prev) =>
            prev.map((r) =>
              r.id === recording.id
                ? {
                    ...r,
                    isSynced: true,
                    syncStatus: 'CLOUD_SYNCED',
                    cloudPath: finalCloudPath,
                  }
                : r
            )
          );

          setRemoteDriveFiles((prev) => {
            const filtered = prev.filter(
              (f) => f.id !== uploaded.id && f.name !== uploaded.name
            );
            return [uploaded, ...filtered];
          });

          setDriveUploadState({
            isUploading: false,
            currentFileName: null,
            progressPercent: 100,
            bytesTransferredText: `${uploaded.sizeMb} MB / ${uploaded.sizeMb} MB`,
            statusText:
              appLanguage === 'FRENCH'
                ? 'Téléversement réel terminé avec succès !'
                : 'Live Drive upload completed successfully!',
            errorMessage: null,
          });

          appendSyncLog({
            recordingId: recording.id,
            commandExecuted: `drive:upload [LIVE API v3] -> ${finalCloudPath} (${uploaded.id})`,
            status: 'SUCCESS',
            progressPercent: 100,
            bytesTransferred: `${uploaded.sizeMb} MB`,
            errorMessage: null,
          });

          setLastDriveSyncTimestamp(Date.now());
          setLastDriveSyncSummary(`${uploaded.name} (${uploaded.folderName})`);
          showToast(
            appLanguage === 'FRENCH'
              ? `${uploaded.name} téléversé sur votre Google Drive !`
              : `${uploaded.name} uploaded to your Google Drive!`,
            'success'
          );
        } catch (err) {
          if (err instanceof DriveAuthExpiredError) {
            setHasRealDriveToken(false);
          }
          const msg =
            err instanceof Error
              ? err.message
              : appLanguage === 'FRENCH'
              ? 'Échec du téléversement Google Drive'
              : 'Google Drive upload failed';

          setRecordings((prev) =>
            prev.map((r) =>
              r.id === recording.id
                ? {
                    ...r,
                    syncStatus: r.isSynced ? 'CLOUD_SYNCED' : 'SYNC_FAILED',
                  }
                : r
            )
          );

          setDriveUploadState({
            isUploading: false,
            currentFileName: null,
            progressPercent: 0,
            bytesTransferredText: '',
            statusText:
              appLanguage === 'FRENCH' ? 'Échec du téléversement' : 'Upload failed',
            errorMessage: msg,
          });

          appendSyncLog({
            recordingId: recording.id,
            commandExecuted: `drive:upload [FAILED] -> ${recording.fileName}`,
            status: 'FAILED',
            progressPercent: 0,
            bytesTransferred: '0 B',
            errorMessage: msg,
          });

          showToast(msg, 'error');
        }
        return;
      }

      if (!isGoogleAccountConnected) {
        setDriveUploadState({
          isUploading: false,
          currentFileName: null,
          progressPercent: 0,
          bytesTransferredText: '',
          statusText: 'Compte non connecté',
          errorMessage:
            appLanguage === 'FRENCH'
              ? 'Veuillez connecter votre compte Google avant de téléverser.'
              : 'Please connect your Google account before uploading.',
        });
        showToast(
          appLanguage === 'FRENCH'
            ? 'Connectez votre compte Google Drive d’abord.'
            : 'Connect Google Drive account first.',
          'warning'
        );
        return;
      }

      setDriveUploadState({
        isUploading: true,
        currentFileName: recording.fileName,
        progressPercent: 15,
        bytesTransferredText: `0.0 MB / ${recording.fileSizeMb} MB`,
        statusText:
          appLanguage === 'FRENCH'
            ? `Connexion à Google Drive (${folderName})...`
            : `Connecting to Google Drive (${folderName})...`,
        errorMessage: null,
      });

      setRecordings((prev) =>
        prev.map((r) =>
          r.id === recording.id
            ? {
                ...r,
                syncStatus: 'SYNCING',
                cloudPath: `gdrive:/${folderName}/${r.fileName}`,
              }
            : r
        )
      );

      for (const pct of [42, 74, 92, 100]) {
        await new Promise((res) => setTimeout(res, 220));
        setDriveUploadState({
          isUploading: pct < 100,
          currentFileName: pct < 100 ? recording.fileName : null,
          progressPercent: pct,
          bytesTransferredText: `${((recording.fileSizeMb * pct) / 100).toFixed(1)} MB / ${recording.fileSizeMb} MB`,
          statusText:
            pct < 100
              ? appLanguage === 'FRENCH'
                ? `Téléversement vers Drive (${pct}%)...`
                : `Uploading to Drive (${pct}%)...`
              : appLanguage === 'FRENCH'
              ? 'Téléversement terminé avec succès !'
              : 'Upload completed successfully!',
          errorMessage: null,
        });
      }

      const finalCloudPath = `gdrive:/${folderName}/${recording.fileName}`;
      setRecordings((prev) =>
        prev.map((r) =>
          r.id === recording.id
            ? {
                ...r,
                isSynced: true,
                syncStatus: 'CLOUD_SYNCED',
                cloudPath: finalCloudPath,
              }
            : r
        )
      );

      const driveFileId = `gdrive_${recording.id}_${Date.now()}`;
      setRemoteDriveFiles((prev) => {
        const filtered = prev.filter((f) => f.name !== recording.fileName);
        return [
          {
            id: driveFileId,
            name: recording.fileName,
            mimeType: recording.mimeType || 'audio/wav',
            sizeBytes: Math.round(recording.fileSizeMb * 1024 * 1024),
            sizeMb: recording.fileSizeMb,
            modifiedTime: new Date().toISOString(),
            webViewLink: `https://drive.google.com/file/d/${driveFileId}/view`,
            folderName,
          },
          ...filtered,
        ];
      });

      appendSyncLog({
        recordingId: recording.id,
        commandExecuted: `drive:upload [PREVIEW] -> ${finalCloudPath}`,
        status: 'SUCCESS',
        progressPercent: 100,
        bytesTransferred: `${recording.fileSizeMb} MB`,
        errorMessage: null,
      });

      setLastDriveSyncTimestamp(Date.now());
      setLastDriveSyncSummary(`${recording.fileName} (${folderName})`);
      showToast(
        appLanguage === 'FRENCH'
          ? `${recording.fileName} téléversé (aperçu local)`
          : `${recording.fileName} uploaded (local preview)`,
        'success'
      );
    },
    [appLanguage, appendSyncLog, isGoogleAccountConnected, isRealDriveMode, showToast]
  );

  const triggerManualGoogleDriveSync = useCallback(
    async (folderName = 'Z-CORE Captures') => {
      if (isRealDriveMode && !getDriveAccessToken()) {
        showToast(
          appLanguage === 'FRENCH'
            ? 'Connectez-vous avec Google pour synchroniser vers Drive.'
            : 'Sign in with Google to sync with Drive.',
          'warning'
        );
        return;
      }

      const pending = recordings.filter(
        (r) => !r.isSynced && r.syncStatus !== 'CLOUD_SYNCED'
      );
      if (pending.length === 0) {
        await fetchRemoteDriveFiles(folderName);
        setLastDriveSyncTimestamp(Date.now());
        setLastDriveSyncSummary(
          appLanguage === 'FRENCH'
            ? 'Tous les fichiers sont déjà à jour'
            : 'All files already up to date'
        );
        showToast(
          appLanguage === 'FRENCH'
            ? 'Google Drive est déjà synchronisé à 100%'
            : 'Google Drive is already 100% synced',
          'info'
        );
        return;
      }
      for (const rec of pending) {
        await uploadAudioFileToGoogleDrive(rec, folderName);
      }
    },
    [
      appLanguage,
      fetchRemoteDriveFiles,
      isRealDriveMode,
      recordings,
      showToast,
      uploadAudioFileToGoogleDrive,
    ]
  );

  const deleteRemoteDriveFile = useCallback(
    async (file: DriveRemoteFile) => {
      if (isRealDriveMode) {
        const token = getDriveAccessToken();
        if (!token) {
          showToast(
            appLanguage === 'FRENCH'
              ? 'Session Google Drive requise pour supprimer ce fichier.'
              : 'Google Drive sign-in required to delete this file.',
            'warning'
          );
          return;
        }
        try {
          await deleteDriveFileReal(token, file.id);
        } catch (err) {
          if (err instanceof DriveAuthExpiredError) {
            setHasRealDriveToken(false);
          }
          showToast(
            err instanceof Error
              ? err.message
              : appLanguage === 'FRENCH'
              ? 'Erreur lors de la suppression sur Drive'
              : 'Error deleting file from Drive',
            'error'
          );
          return;
        }
      }

      setRemoteDriveFiles((prev) => prev.filter((f) => f.id !== file.id));
      appendSyncLog({
        recordingId: null,
        commandExecuted: `drive:delete ${isRealDriveMode ? '[LIVE API v3]' : '[PREVIEW]'} -> ${file.name} (${file.id})`,
        status: 'CLEARED',
        progressPercent: 100,
        bytesTransferred: '0 B',
        errorMessage: null,
      });
      showToast(
        appLanguage === 'FRENCH'
          ? `Fichier supprimé de Drive : ${file.name}`
          : `Deleted from Drive: ${file.name}`,
        'info'
      );
    },
    [appLanguage, appendSyncLog, isRealDriveMode, showToast]
  );

  const downloadRemoteDriveFile = useCallback(
    async (file: DriveRemoteFile) => {
      if (isRealDriveMode) {
        const token = getDriveAccessToken();
        if (!token) {
          showToast(
            appLanguage === 'FRENCH'
              ? 'Connectez-vous avec Google pour télécharger ce fichier.'
              : 'Sign in with Google to download this file.',
            'warning'
          );
          return;
        }
        try {
          await downloadDriveFileReal(token, file.id, file.name);
          showToast(
            appLanguage === 'FRENCH'
              ? `Téléchargement Drive lancé : ${file.name}`
              : `Drive download started: ${file.name}`,
            'success'
          );
        } catch (err) {
          if (err instanceof DriveAuthExpiredError) {
            setHasRealDriveToken(false);
          }
          showToast(
            err instanceof Error ? err.message : 'Drive download failed',
            'error'
          );
        }
        return;
      }

      const matching = recordings.find((r) => r.fileName === file.name);
      const blob =
        matching?.hasLocalBlob ? await getAudioBlob(matching.id) : null;
      const downloadBlob =
        blob ||
        createFallbackAudioBlobForRecording(
          matching || {
            id: Date.now(),
            title: file.name,
            fileName: file.name,
            durationSeconds: 1,
            fileSizeMb: file.sizeMb,
            localPath: '',
            cloudPath: '',
            isSynced: true,
            syncStatus: 'CLOUD_SYNCED',
            sourceStream: 'Drive',
            timestamp: Date.now(),
            transcription: null,
            aiSummary: null,
            waveformData: '',
          }
        ).blob;
      const url = URL.createObjectURL(downloadBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = file.name;
      a.click();
      URL.revokeObjectURL(url);
      showToast(
        appLanguage === 'FRENCH'
          ? `Téléchargement local : ${file.name}`
          : `Local download: ${file.name}`,
        'success'
      );
    },
    [appLanguage, isRealDriveMode, recordings, showToast]
  );

  // Live Recorder State, Micro Hardware & VAD
  const [useForegroundServiceRecording, setUseForegroundServiceRecording] =
    useState(true);
  const [availableMics, setAvailableMics] = useState<AudioInputDeviceInfo[]>([]);
  const [selectedMicDeviceId, setSelectedMicDeviceId] = useState<string>('default');
  const [micGain, setMicGainState] = useState<number>(1.0);
  const [micEchoCancellation, setMicEchoCancellation] = useState<boolean>(true);
  const [micNoiseSuppression, setMicNoiseSuppression] = useState<boolean>(true);

  const [recorderState, setRecorderState] = useState<RecorderState>({
    isRecording: false,
    isPaused: false,
    durationSeconds: 0,
    recordingName: '',
    liveAmplitudes: [10, 15, 22, 18, 12, 14, 20, 16],
    isSilenceDetectionEnabled: true,
    isAutoPausedDueToSilence: false,
    silenceDurationSeconds: 0,
    micPermissionStatus: 'unknown',
  });

  const recorderSessionRef = useRef<LiveRecorderSession | null>(null);
  const recorderTickRef = useRef<number | null>(null);
  const amplitudePollRef = useRef<number | null>(null);
  const recorderStateRef = useRef(recorderState);
  recorderStateRef.current = recorderState;

  const refreshMicDevices = useCallback(async (requestPermission = false) => {
    const list = await listAudioInputDevices(requestPermission);
    setAvailableMics(list);
  }, []);

  useEffect(() => {
    refreshMicDevices(false);
  }, [refreshMicDevices]);

  const setMicGain = useCallback((gain: number) => {
    const clamped = Math.min(2.5, Math.max(0.5, gain));
    setMicGainState(clamped);
    recorderSessionRef.current?.setGain(clamped);
  }, []);

  const stopRecorderTimers = useCallback(() => {
    if (recorderTickRef.current) {
      window.clearInterval(recorderTickRef.current);
      recorderTickRef.current = null;
    }
    if (amplitudePollRef.current) {
      window.clearInterval(amplitudePollRef.current);
      amplitudePollRef.current = null;
    }
  }, []);

  const startRecording = useCallback(
    async (customName?: string) => {
      if (recorderStateRef.current.isRecording) return;

      const defaultName =
        customName?.trim() ||
        `rec_vocal_${new Date()
          .toISOString()
          .replace(/[:.]/g, '-')
          .slice(0, 16)}`;

      const session = await startBrowserAudioRecording({
        deviceId: selectedMicDeviceId,
        gain: micGain,
        echoCancellation: micEchoCancellation,
        noiseSuppression: micNoiseSuppression,
      });
      recorderSessionRef.current = session;
      refreshMicDevices(false);

      setRecorderState((prev) => ({
        ...prev,
        isRecording: true,
        isPaused: false,
        durationSeconds: 0,
        recordingName: defaultName,
        liveAmplitudes: [15, 22, 30],
        isAutoPausedDueToSilence: false,
        silenceDurationSeconds: 0,
        micPermissionStatus: session.isRealHardware ? 'granted' : 'fallback',
      }));

      if (!session.isRealHardware) {
        showToast(
          appLanguage === 'FRENCH'
            ? 'Micro navigateur indisponible : capture en mode studio virtuel activée'
            : 'Browser microphone unavailable: studio capture mode active',
          'info'
        );
      }

      // 150ms waveform & VAD monitor
      amplitudePollRef.current = window.setInterval(() => {
        const s = recorderSessionRef.current;
        if (!s) return;
        const amp = s.getAmplitude();
        const cur = recorderStateRef.current;

        if (!cur.isRecording) return;

        if (cur.isPaused) {
          // If auto-paused due to silence and user speaks again (amp > 14), auto-resume
          if (cur.isAutoPausedDueToSilence && amp > 14) {
            s.resume();
            setRecorderState((prev) => ({
              ...prev,
              isPaused: false,
              isAutoPausedDueToSilence: false,
              silenceDurationSeconds: 0,
            }));
          }
          return;
        }

        setRecorderState((prev) => ({
          ...prev,
          liveAmplitudes: [...prev.liveAmplitudes.slice(-45), amp],
        }));
      }, 150);

      // 1-second timer & 5-second silence auto-pause
      recorderTickRef.current = window.setInterval(() => {
        const cur = recorderStateRef.current;
        if (!cur.isRecording || cur.isPaused) return;

        const latestAmp = cur.liveAmplitudes[cur.liveAmplitudes.length - 1] ?? 20;
        const isSilent = cur.isSilenceDetectionEnabled && latestAmp < 8;
        const nextSilence = isSilent ? cur.silenceDurationSeconds + 1 : 0;

        if (isSilent && nextSilence >= 5) {
          recorderSessionRef.current?.pause();
          setRecorderState((prev) => ({
            ...prev,
            isPaused: true,
            isAutoPausedDueToSilence: true,
            silenceDurationSeconds: 0,
          }));
          return;
        }

        setRecorderState((prev) => ({
          ...prev,
          durationSeconds: prev.durationSeconds + 1,
          silenceDurationSeconds: nextSilence,
        }));
      }, 1000);
    },
    [
      appLanguage,
      micEchoCancellation,
      micGain,
      micNoiseSuppression,
      refreshMicDevices,
      selectedMicDeviceId,
      showToast,
    ]
  );

  const togglePauseRecording = useCallback(() => {
    const cur = recorderStateRef.current;
    if (!cur.isRecording) return;
    if (cur.isPaused) {
      recorderSessionRef.current?.resume();
      setRecorderState((prev) => ({
        ...prev,
        isPaused: false,
        isAutoPausedDueToSilence: false,
        silenceDurationSeconds: 0,
      }));
    } else {
      recorderSessionRef.current?.pause();
      setRecorderState((prev) => ({
        ...prev,
        isPaused: true,
        isAutoPausedDueToSilence: false,
      }));
    }
  }, []);

  const stopAndSaveRecording = useCallback(
    async (customTitle?: string) => {
      const cur = recorderStateRef.current;
      if (!cur.isRecording) return;
      stopRecorderTimers();

      const session = recorderSessionRef.current;
      recorderSessionRef.current = null;
      const result = session
        ? await session.stop()
        : { blob: null, mimeType: 'audio/webm' };

      const id = Date.now();
      const cleanName = (customTitle || cur.recordingName || `vocal_${id}`)
        .trim()
        .replace(/\s+/g, '_');
      const ext = result.mimeType.includes('mp4')
        ? 'm4a'
        : result.mimeType.includes('ogg')
        ? 'ogg'
        : result.blob
        ? 'webm'
        : 'wav';
      const fileName = cleanName.includes('.') ? cleanName : `${cleanName}.${ext}`;
      const duration = Math.max(1, cur.durationSeconds);
      const sizeMb = result.blob
        ? Number((result.blob.size / (1024 * 1024)).toFixed(2)) || 0.12
        : Number(((duration * 16) / 1024).toFixed(2));

      if (result.blob) {
        await saveAudioBlob(id, result.blob);
      }

      const newRecording: AudioRecording = {
        id,
        title: customTitle?.trim() || cur.recordingName || `Capture ${fileName}`,
        fileName,
        durationSeconds: duration,
        fileSizeMb: sizeMb,
        localPath: `./storage/recordings/${fileName}`,
        cloudPath: `${rcloneConfig.remoteName}:${rcloneConfig.remotePath}${fileName}`,
        isSynced: false,
        syncStatus: 'LOCAL_ONLY',
        sourceStream: session?.isRealHardware
          ? 'Microphone Matériel Direct'
          : 'Studio Virtuel Z-CORE',
        timestamp: id,
        transcription: null,
        aiSummary: null,
        waveformData:
          cur.liveAmplitudes.slice(-24).join(',') ||
          '25,45,60,35,70,55,80,45,30,65,50,40',
        hasLocalBlob: Boolean(result.blob),
        mimeType: result.mimeType,
      };

      setRecordings((prev) => [newRecording, ...prev]);
      setRecorderState((prev) => ({
        ...prev,
        isRecording: false,
        isPaused: false,
        durationSeconds: 0,
        isAutoPausedDueToSilence: false,
        silenceDurationSeconds: 0,
      }));

      showToast(
        appLanguage === 'FRENCH'
          ? `Enregistrement sauvegardé : ${fileName}`
          : `Recording saved: ${fileName}`,
        'success'
      );

      if (isAutoSyncEnabled) {
        setTimeout(() => runRcloneSync(newRecording), 400);
      }
    },
    [
      appLanguage,
      isAutoSyncEnabled,
      rcloneConfig.remoteName,
      rcloneConfig.remotePath,
      runRcloneSync,
      showToast,
      stopRecorderTimers,
    ]
  );

  const discardRecording = useCallback(async () => {
    stopRecorderTimers();
    const session = recorderSessionRef.current;
    recorderSessionRef.current = null;
    if (session) {
      await session.stop();
    }
    setRecorderState((prev) => ({
      ...prev,
      isRecording: false,
      isPaused: false,
      durationSeconds: 0,
      isAutoPausedDueToSilence: false,
      silenceDurationSeconds: 0,
    }));
  }, [stopRecorderTimers]);

  const toggleSilenceDetection = useCallback((enabled: boolean) => {
    setRecorderState((prev) => ({
      ...prev,
      isSilenceDetectionEnabled: enabled,
      silenceDurationSeconds: 0,
    }));
  }, []);

  // Audio Player Engine
  const [playerState, setPlayerState] = useState<PlayerState>({
    playingRecordingId: null,
    isPlaying: false,
    currentPositionSeconds: 0,
    playbackSpeed: 1.0,
  });

  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const currentObjectUrlRef = useRef<string | null>(null);
  const simPlayerTimerRef = useRef<number | null>(null);
  const playerStateRef = useRef(playerState);
  playerStateRef.current = playerState;

  const stopPlaybackResources = useCallback(() => {
    if (simPlayerTimerRef.current) {
      window.clearInterval(simPlayerTimerRef.current);
      simPlayerTimerRef.current = null;
    }
    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current.src = '';
      audioElRef.current = null;
    }
    if (currentObjectUrlRef.current) {
      URL.revokeObjectURL(currentObjectUrlRef.current);
      currentObjectUrlRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopPlaybackResources();
      stopRecorderTimers();
    };
  }, [stopPlaybackResources, stopRecorderTimers]);

  const togglePlayPause = useCallback(
    async (recording: AudioRecording) => {
      const cur = playerStateRef.current;

      if (cur.playingRecordingId === recording.id) {
        if (cur.isPlaying) {
          audioElRef.current?.pause();
          if (simPlayerTimerRef.current) {
            window.clearInterval(simPlayerTimerRef.current);
            simPlayerTimerRef.current = null;
          }
          setPlayerState((prev) => ({ ...prev, isPlaying: false }));
          return;
        } else {
          if (audioElRef.current) {
            await audioElRef.current.play().catch(() => {});
            setPlayerState((prev) => ({ ...prev, isPlaying: true }));
            return;
          }
        }
      }

      stopPlaybackResources();
      const startPos =
        cur.playingRecordingId === recording.id
          ? cur.currentPositionSeconds >= recording.durationSeconds
            ? 0
            : cur.currentPositionSeconds
          : 0;

      const blob = recording.hasLocalBlob ? await getAudioBlob(recording.id) : null;
      if (blob) {
        const url = URL.createObjectURL(blob);
        currentObjectUrlRef.current = url;
        const audio = new Audio(url);
        audio.playbackRate = cur.playbackSpeed;
        audio.currentTime = startPos;
        audio.ontimeupdate = () => {
          setPlayerState((prev) => ({
            ...prev,
            currentPositionSeconds: Math.floor(audio.currentTime),
          }));
        };
        audio.onended = () => {
          setPlayerState((prev) => ({
            ...prev,
            isPlaying: false,
            currentPositionSeconds: 0,
          }));
        };
        audioElRef.current = audio;
        setPlayerState((prev) => ({
          ...prev,
          playingRecordingId: recording.id,
          isPlaying: true,
          currentPositionSeconds: startPos,
        }));
        await audio.play().catch(() => {});
      } else {
        // Timer-driven playback for seeded archive recordings
        setPlayerState((prev) => ({
          ...prev,
          playingRecordingId: recording.id,
          isPlaying: true,
          currentPositionSeconds: startPos,
        }));
        simPlayerTimerRef.current = window.setInterval(() => {
          setPlayerState((prev) => {
            if (!prev.isPlaying || prev.playingRecordingId !== recording.id) {
              return prev;
            }
            const nextPos = prev.currentPositionSeconds + 1;
            if (nextPos >= recording.durationSeconds) {
              if (simPlayerTimerRef.current) {
                window.clearInterval(simPlayerTimerRef.current);
                simPlayerTimerRef.current = null;
              }
              return { ...prev, isPlaying: false, currentPositionSeconds: 0 };
            }
            return { ...prev, currentPositionSeconds: nextPos };
          });
        }, Math.round(1000 / Math.max(0.5, cur.playbackSpeed)));
      }
    },
    [stopPlaybackResources]
  );

  const seekTo = useCallback((seconds: number, recording?: AudioRecording) => {
    const clamped = Math.max(
      0,
      recording ? Math.min(seconds, recording.durationSeconds) : seconds
    );
    if (audioElRef.current) {
      audioElRef.current.currentTime = clamped;
    }
    setPlayerState((prev) => ({
      ...prev,
      playingRecordingId: recording ? recording.id : prev.playingRecordingId,
      currentPositionSeconds: clamped,
    }));
  }, []);

  const setPlaybackSpeed = useCallback((speed: number) => {
    if (audioElRef.current) {
      audioElRef.current.playbackRate = speed;
    }
    setPlayerState((prev) => ({ ...prev, playbackSpeed: speed }));
  }, []);

  const deleteRecording = useCallback(
    (id: number) => {
      if (playerStateRef.current.playingRecordingId === id) {
        stopPlaybackResources();
        setPlayerState((prev) => ({
          ...prev,
          playingRecordingId: null,
          isPlaying: false,
          currentPositionSeconds: 0,
        }));
      }
      deleteAudioBlob(id);
      setRecordings((prev) => prev.filter((r) => r.id !== id));
      setSelectedRecordingIds((prev) => prev.filter((x) => x !== id));
      showToast(
        appLanguage === 'FRENCH'
          ? 'Enregistrement supprimé.'
          : 'Recording deleted.',
        'info'
      );
    },
    [appLanguage, showToast, stopPlaybackResources]
  );

  const updateRecording = useCallback((rec: AudioRecording) => {
    setRecordings((prev) => prev.map((r) => (r.id === rec.id ? rec : r)));
  }, []);

  const updateTranscription = useCallback(
    (rec: AudioRecording, newText: string) => {
      setRecordings((prev) =>
        prev.map((r) =>
          r.id === rec.id ? { ...r, transcription: newText } : r
        )
      );
      showToast(
        appLanguage === 'FRENCH'
          ? 'Transcription enregistrée.'
          : 'Transcription saved.',
        'success'
      );
    },
    [appLanguage, showToast]
  );

  const shareRecordingFile = useCallback(
    async (rec: AudioRecording) => {
      const blob = rec.hasLocalBlob ? await getAudioBlob(rec.id) : null;
      if (blob && navigator.share) {
        try {
          const file = new File([blob], rec.fileName, {
            type: rec.mimeType || 'audio/webm',
          });
          await navigator.share({
            title: rec.title,
            text: `Audio Sync Hub: ${rec.title}`,
            files: [file],
          });
          return;
        } catch {
          // fallback to download
        }
      }
      if (blob) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = rec.fileName;
        a.click();
        URL.revokeObjectURL(url);
        showToast(
          appLanguage === 'FRENCH'
            ? `Téléchargement lancé : ${rec.fileName}`
            : `Downloading: ${rec.fileName}`,
          'success'
        );
      } else {
        await navigator.clipboard?.writeText(
          `${rec.title} — ${rec.cloudPath}\n${rec.transcription || ''}`
        );
        showToast(
          appLanguage === 'FRENCH'
            ? `Infos & lien Drive copiés (${rec.fileName})`
            : `Info & Drive path copied (${rec.fileName})`,
          'info'
        );
      }
    },
    [appLanguage, showToast]
  );

  // Google Auth / Account
  const updateGoogleAccount = useCallback(
    (email: string, displayName: string) => {
      setUserGoogleAccountEmail(email.trim() || DEFAULT_GOOGLE_EMAIL);
      setGoogleAccountDisplayName(
        displayName.trim() || email.split('@')[0] || DEFAULT_GOOGLE_DISPLAY_NAME
      );
      setIsGoogleAccountConnected(true);
      showToast(
        appLanguage === 'FRENCH'
          ? `Profil local mis à jour : ${email}`
          : `Local profile updated: ${email}`,
        'success'
      );
    },
    [appLanguage, showToast]
  );

  const signInWithGoogleDriveOAuth = useCallback(async () => {
    setIsGoogleSigningIn(true);
    try {
      const { user, accessToken } = await signInWithGoogleDrive();
      const email = user.email || DEFAULT_GOOGLE_EMAIL;
      const displayName =
        user.displayName || email.split('@')[0] || DEFAULT_GOOGLE_DISPLAY_NAME;
      setUserGoogleAccountEmail(email);
      setGoogleAccountDisplayName(displayName);
      setIsGoogleAccountConnected(true);
      setHasRealDriveToken(Boolean(accessToken));

      appendSyncLog({
        recordingId: null,
        commandExecuted: `drive:oauth2 [AUTHENTICATED] -> ${email}`,
        status: 'SUCCESS',
        progressPercent: 100,
        bytesTransferred: 'OAuth2 Token',
        errorMessage: null,
      });

      showToast(
        appLanguage === 'FRENCH'
          ? `Google Drive connecté en mode réel (${email})`
          : `Google Drive connected in real mode (${email})`,
        'success'
      );

      setIsFetchingDriveFiles(true);
      try {
        const files = await listDriveFilesInFolderReal(
          accessToken,
          'Z-CORE Captures'
        );
        setRemoteDriveFiles(files);
      } finally {
        setIsFetchingDriveFiles(false);
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : appLanguage === 'FRENCH'
          ? 'Connexion Google OAuth2 annulée ou refusée.'
          : 'Google OAuth2 sign-in cancelled or denied.';
      showToast(msg, 'error');
    } finally {
      setIsGoogleSigningIn(false);
    }
  }, [appLanguage, appendSyncLog, showToast]);

  const disconnectGoogleAccount = useCallback(async () => {
    try {
      await signOutGoogleDrive();
    } catch {
      // ignore signOut errors
    }
    setHasRealDriveToken(false);
    setIsGoogleAccountConnected(false);
    if (isRealDriveMode) {
      setRemoteDriveFiles([]);
    }
    showToast(
      appLanguage === 'FRENCH'
        ? 'Session Google Drive déconnectée.'
        : 'Google Drive session disconnected.',
      'info'
    );
  }, [appLanguage, isRealDriveMode, showToast]);

  const connectPrimaryAccount = useCallback(() => {
    updateGoogleAccount(DEFAULT_GOOGLE_EMAIL, DEFAULT_GOOGLE_DISPLAY_NAME);
  }, [updateGoogleAccount]);

  // Real Device Mode
  const toggleRealParameter = useCallback(
    (key: keyof RealDeviceParameters, enabled: boolean) => {
      setRealDeviceParameters((prev) => ({ ...prev, [key]: enabled }));
      if (key === 'realRcloneExecution') {
        setRcloneConfig((prev) => ({ ...prev, dryRun: !enabled }));
      }
      if (key === 'realAutoCloudSync') {
        setIsAutoSyncEnabled(enabled);
        setRcloneConfig((prev) => ({ ...prev, autoSyncEnabled: enabled }));
      }
      if (key === 'realSilenceVAD') {
        setRecorderState((prev) => ({
          ...prev,
          isSilenceDetectionEnabled: enabled,
        }));
      }
    },
    []
  );

  const activateAllRealModeParameters = useCallback(() => {
    setRealDeviceParameters({ ...DEFAULT_REAL_PARAMETERS });
    setRcloneConfig((prev) => ({
      ...prev,
      dryRun: false,
      autoSyncEnabled: true,
      maxRetries: 5,
    }));
    setIsAutoSyncEnabled(true);
    setUseForegroundServiceRecording(true);
    setRecorderState((prev) => ({ ...prev, isSilenceDetectionEnabled: true }));
    if (!isGoogleAccountConnected) {
      setIsGoogleAccountConnected(true);
    }
    showToast(
      appLanguage === 'FRENCH'
        ? 'Tous les paramètres Mode Réel sont activés (100% LIVE) !'
        : 'All Real Device Mode parameters activated (100% LIVE)!',
      'success'
    );
  }, [appLanguage, isGoogleAccountConnected, showToast]);

  // Contacts
  const [contactsSearchQuery, setContactsSearchQuery] = useState('');
  const [filterStarredOnly, setFilterStarredOnly] = useState(false);

  const toggleFilterStarredOnly = useCallback(
    () => setFilterStarredOnly((v) => !v),
    []
  );

  const addContact = useCallback(
    (contact: Omit<Contact, 'id'>) => {
      setContacts((prev) => [{ ...contact, id: Date.now() }, ...prev]);
      showToast(
        appLanguage === 'FRENCH' ? 'Contact ajouté.' : 'Contact added.',
        'success'
      );
    },
    [appLanguage, showToast]
  );

  const updateContact = useCallback(
    (contact: Contact) => {
      setContacts((prev) => prev.map((c) => (c.id === contact.id ? contact : c)));
      showToast(
        appLanguage === 'FRENCH' ? 'Contact mis à jour.' : 'Contact updated.',
        'success'
      );
    },
    [appLanguage, showToast]
  );

  const deleteContact = useCallback(
    (id: number) => {
      setContacts((prev) => prev.filter((c) => c.id !== id));
      showToast(
        appLanguage === 'FRENCH' ? 'Contact supprimé.' : 'Contact deleted.',
        'info'
      );
    },
    [appLanguage, showToast]
  );

  const toggleContactStarred = useCallback((contact: Contact) => {
    setContacts((prev) =>
      prev.map((c) => (c.id === contact.id ? { ...c, isStarred: !c.isStarred } : c))
    );
  }, []);

  const importContactsFromCsv = useCallback(
    (csvText: string) => {
      const parsed = parseGoogleContactsCsv(csvText);
      if (parsed.length === 0) {
        showToast(
          appLanguage === 'FRENCH'
            ? 'Aucun contact valide détecté dans le CSV.'
            : 'No valid contacts found in CSV.',
          'warning'
        );
        return 0;
      }
      const baseId = Date.now();
      const withIds = parsed.map((c, idx) => ({ ...c, id: baseId + idx }));
      setContacts((prev) => [...withIds, ...prev]);
      showToast(
        appLanguage === 'FRENCH'
          ? `${withIds.length} contact(s) importé(s) depuis CSV.`
          : `${withIds.length} contact(s) imported from CSV.`,
        'success'
      );
      return withIds.length;
    },
    [appLanguage, showToast]
  );

  const restoreDefaultContact = useCallback(() => {
    setContacts((prev) => {
      const exists = prev.some(
        (c) =>
          c.phoneNumber.includes('438-985-5041') ||
          c.firstName.toLowerCase().includes('nesrin')
      );
      if (exists) return prev;
      return [{ ...NESRIN_OUIS_CONTACT, id: Date.now() }, ...prev];
    });
    showToast(
      appLanguage === 'FRENCH'
        ? 'Contact Nesrin Ouis restauré.'
        : 'Nesrin Ouis contact restored.',
      'success'
    );
  }, [appLanguage, showToast]);

  // Live Stream
  const [currentStreamUrl, setCurrentStreamUrl] = useState(
    STREAM_CHANNEL_PRESETS[0].streamUrl
  );
  const [currentStreamTitle, setCurrentStreamTitle] = useState(
    STREAM_CHANNEL_PRESETS[0].title
  );

  const setStream = useCallback((url: string, title: string) => {
    setCurrentStreamUrl(url);
    setCurrentStreamTitle(title);
  }, []);

  // Termux Macros, Predefined Scripts & IA22
  const [executionHistory, setExecutionHistory] = useState<
    TermuxExecutionResult[]
  >([]);
  const [lastExecutionResult, setLastExecutionResult] =
    useState<TermuxExecutionResult | null>(null);
  const [ia22SessionStatus, setIa22SessionStatus] = useState<Ia22SessionState>(
    () => loadFromStorage<Ia22SessionState>('ia22Session', INITIAL_IA22_SESSION)
  );
  useEffect(() => saveToStorage('ia22Session', ia22SessionStatus), [ia22SessionStatus]);

  const addMacro = useCallback(
    (macro: Omit<CommandMacro, 'id'>) => {
      setMacros((prev) => [{ ...macro, id: Date.now() }, ...prev]);
      showToast(
        appLanguage === 'FRENCH' ? 'Macro enregistrée.' : 'Macro saved.',
        'success'
      );
    },
    [appLanguage, showToast]
  );

  const updateMacro = useCallback(
    (macro: CommandMacro) => {
      setMacros((prev) => prev.map((m) => (m.id === macro.id ? macro : m)));
      showToast(
        appLanguage === 'FRENCH' ? 'Macro mise à jour.' : 'Macro updated.',
        'success'
      );
    },
    [appLanguage, showToast]
  );

  const deleteMacro = useCallback(
    (id: number) => {
      setMacros((prev) => prev.filter((m) => m.id !== id));
      showToast(
        appLanguage === 'FRENCH' ? 'Macro supprimée.' : 'Macro deleted.',
        'info'
      );
    },
    [appLanguage, showToast]
  );

  const toggleFavoriteMacro = useCallback((id: number) => {
    setMacros((prev) =>
      prev.map((m) => (m.id === id ? { ...m, isFavorite: !m.isFavorite } : m))
    );
  }, []);

  const executeMacro = useCallback(
    (macro: CommandMacro) => {
      const result: TermuxExecutionResult = {
        success: true,
        message:
          appLanguage === 'FRENCH'
            ? `Intent Termux transmis (Mode Web Sandbox) : ${macro.name}`
            : `Termux Intent dispatched (Web Sandbox): ${macro.name}`,
        executedScriptId: `macro_${macro.id}`,
        scriptTitle: macro.name,
        commandDispatched: macro.commandText,
        timestamp: Date.now(),
        isBackground: true,
      };
      setLastExecutionResult(result);
      setExecutionHistory((prev) => [result, ...prev.slice(0, 29)]);
      appendSyncLog({
        recordingId: null,
        commandExecuted: `termux:macro -> ${macro.commandText}`,
        status: 'SUCCESS',
        progressPercent: 100,
        bytesTransferred: '0 B',
        errorMessage: null,
      });
      showToast(result.message, 'success');
    },
    [appLanguage, appendSyncLog, showToast]
  );

  const executeCustomTermuxCommand = useCallback(
    (command: string, label = 'Console Shell') => {
      const trimmed = command.trim();
      if (!trimmed) return;
      const result: TermuxExecutionResult = {
        success: true,
        message:
          appLanguage === 'FRENCH'
            ? 'Commande shell enregistrée & transmise.'
            : 'Shell command logged & dispatched.',
        executedScriptId: null,
        scriptTitle: label,
        commandDispatched: trimmed,
        timestamp: Date.now(),
        isBackground: true,
      };
      setLastExecutionResult(result);
      setExecutionHistory((prev) => [result, ...prev.slice(0, 29)]);
      appendSyncLog({
        recordingId: null,
        commandExecuted: `termux:shell -> ${trimmed}`,
        status: 'SUCCESS',
        progressPercent: 100,
        bytesTransferred: '0 B',
        errorMessage: null,
      });
      showToast(result.message, 'success');
    },
    [appLanguage, appendSyncLog, showToast]
  );

  const executePredefinedScript = useCallback(
    (
      script: PredefinedTermuxScript,
      customArgs: Record<string, string>,
      runInBackground: boolean
    ): TermuxExecutionResult => {
      const resolvedArgs: Record<string, string> = {};
      for (const arg of script.arguments) {
        resolvedArgs[arg.key] = customArgs[arg.key] ?? arg.defaultValue;
      }
      const commandText = script.templateScript(resolvedArgs);
      const result: TermuxExecutionResult = {
        success: true,
        message:
          appLanguage === 'FRENCH'
            ? `Script exécuté (${runInBackground ? 'Arrière-plan' : 'Terminal'}) : ${script.titleFr}`
            : `Script executed (${runInBackground ? 'Background' : 'Terminal'}): ${script.titleEn}`,
        executedScriptId: script.id,
        scriptTitle: appLanguage === 'FRENCH' ? script.titleFr : script.titleEn,
        commandDispatched: commandText,
        timestamp: Date.now(),
        isBackground: runInBackground,
      };
      setLastExecutionResult(result);
      setExecutionHistory((prev) => [result, ...prev.slice(0, 29)]);
      appendSyncLog({
        recordingId: null,
        commandExecuted: `termux:script[${script.id}]`,
        status: 'SUCCESS',
        progressPercent: 100,
        bytesTransferred: '0 B',
        errorMessage: null,
      });
      showToast(result.message, 'success');
      return result;
    },
    [appLanguage, appendSyncLog, showToast]
  );

  const setIa22TunnelUrl = useCallback((url: string) => {
    setIa22SessionStatus((prev) => ({
      ...prev,
      tunnelUrl: url.trim(),
      lastUpdatedTimestamp: Date.now(),
    }));
  }, []);

  const pingIa22Tunnel = useCallback(async () => {
    const target = ia22SessionStatus.tunnelUrl;
    try {
      const resp = await fetch(
        `/api/ia22/ping?url=${encodeURIComponent(target)}`
      );
      const data = (await resp.json()) as {
        success: boolean;
        statusCode: number;
        latencyMs: number;
        error?: string;
      };
      setIa22SessionStatus((prev) => ({
        ...prev,
        isTunnelActive: data.success,
        tunnelStatus: data.success
          ? `ONLINE (HTTP ${data.statusCode} - ${data.latencyMs}ms)`
          : `OFFLINE (${data.error || `HTTP ${data.statusCode}`})`,
        lastUpdatedTimestamp: Date.now(),
      }));
      appendSyncLog({
        recordingId: null,
        commandExecuted: `IA22_TUNNEL_PING: ${target} (Code ${data.statusCode} - ${data.latencyMs}ms)`,
        status: data.success ? 'SUCCESS' : 'FAILED',
        progressPercent: 100,
        bytesTransferred: `${data.latencyMs}ms`,
        errorMessage: data.error || null,
      });
      showToast(
        data.success
          ? `Tunnel IA22 ONLINE (${data.latencyMs}ms)`
          : `Tunnel IA22 hors ligne (${data.error || data.statusCode})`,
        data.success ? 'success' : 'warning'
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Tunnel ping failed',
        'error'
      );
    }
  }, [appendSyncLog, ia22SessionStatus.tunnelUrl, showToast]);

  const triggerIa22AdbSimulation = useCallback(() => {
    const msg = 'IA22 : SESSION ACTIVE - M.I. ZOUBIROU (Simulation ADB Locale)';
    setIa22SessionStatus((prev) => ({
      ...prev,
      isSessionActive: true,
      isTunnelActive: true,
      isRamCleaned: false,
      lastBroadcastMessage: msg,
      lastUpdatedTimestamp: Date.now(),
      totalBroadcastCount: prev.totalBroadcastCount + 1,
    }));
    appendSyncLog({
      recordingId: null,
      commandExecuted: `IA22_ADB: ${msg}`,
      status: 'SUCCESS',
      progressPercent: 100,
      bytesTransferred: '0 B',
      errorMessage: null,
    });
    showToast(
      appLanguage === 'FRENCH'
        ? 'Broadcast ADB IA22 simulé avec succès.'
        : 'IA22 ADB broadcast simulated.',
      'success'
    );
  }, [appLanguage, appendSyncLog, showToast]);

  const wipeIa22SessionTraces = useCallback(() => {
    setIa22SessionStatus((prev) => ({
      ...prev,
      isSessionActive: false,
      isRamCleaned: true,
      isTunnelActive: false,
      lastBroadcastMessage:
        'Traces RAM et journaux de session purgés (mx76 - S24)',
      lastUpdatedTimestamp: Date.now(),
    }));
    appendSyncLog({
      recordingId: null,
      commandExecuted: 'IA22_WIPE: Traces RAM purgées (mx76)',
      status: 'CLEARED',
      progressPercent: 100,
      bytesTransferred: '0 B',
      errorMessage: null,
    });
    showToast(
      appLanguage === 'FRENCH'
        ? 'Traces RAM & session purgées (mx76).'
        : 'RAM & session traces wiped (mx76).',
      'info'
    );
  }, [appLanguage, appendSyncLog, showToast]);

  // AI Studio (Server-Side Gemini)
  const [isAiAnalyzing, setIsAiAnalyzing] = useState(false);
  const [aiAnalysisResult, setAiAnalysisResult] = useState<{
    summary: string;
    transcription: string;
    keyPoints: string[];
  } | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const analyzeRecordingWithAi = useCallback(
    async (recording: AudioRecording, customPrompt?: string) => {
      setIsAiAnalyzing(true);
      setAiError(null);
      try {
        let audioBase64: string | undefined;
        let mimeType: string | undefined;

        if (recording.hasLocalBlob) {
          const blob = await getAudioBlob(recording.id);
          if (blob && blob.size > 0 && blob.size <= 15 * 1024 * 1024) {
            audioBase64 = await blobToBase64(blob);
            mimeType = blob.type || recording.mimeType || 'audio/webm';
          }
        }

        const response = await fetch('/api/gemini/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: recording.title,
            fileName: recording.fileName,
            durationSeconds: recording.durationSeconds,
            fileSizeMb: recording.fileSizeMb,
            sourceStream: recording.sourceStream,
            existingTranscription: recording.transcription || '',
            customPrompt: customPrompt || '',
            audioBase64,
            mimeType,
            language: appLanguage,
          }),
        });

        const payload = (await response.json()) as {
          summary?: string;
          transcription?: string;
          keyPoints?: string[];
          error?: string;
        };

        if (!response.ok || payload.error) {
          throw new Error(payload.error || `HTTP ${response.status}`);
        }

        const resultData = {
          summary: payload.summary || '',
          transcription: payload.transcription || recording.transcription || '',
          keyPoints: payload.keyPoints || [],
        };

        setAiAnalysisResult(resultData);

        const formattedSummary =
          resultData.keyPoints.length > 0
            ? `${resultData.summary}\n\n• ${resultData.keyPoints.join('\n• ')}`
            : resultData.summary;

        setRecordings((prev) =>
          prev.map((r) =>
            r.id === recording.id
              ? {
                  ...r,
                  aiSummary: formattedSummary,
                  transcription: resultData.transcription || r.transcription,
                }
              : r
          )
        );

        showToast(
          appLanguage === 'FRENCH'
            ? 'Analyse Gemini IA terminée !'
            : 'Gemini AI analysis complete!',
          'success'
        );
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Erreur d’analyse Gemini';
        setAiError(msg);
        showToast(msg, 'error');
      } finally {
        setIsAiAnalyzing(false);
      }
    },
    [appLanguage, showToast]
  );

  // Camera Gallery
  const addCapturedPhoto = useCallback(
    (photo: CapturedPhoto) => {
      setCapturedPhotos((prev) => [photo, ...prev]);
      showToast(
        appLanguage === 'FRENCH'
          ? `Photo enregistrée : ${photo.name}`
          : `Photo saved: ${photo.name}`,
        'success'
      );
      if (isAutoSyncEnabled) {
        appendSyncLog({
          recordingId: null,
          commandExecuted: `rclone copy ./pictures_vault/${photo.name} ${rcloneConfig.remoteName}:${rcloneConfig.remotePath}`,
          status: 'SUCCESS',
          progressPercent: 100,
          bytesTransferred: `${(photo.sizeBytes / 1024).toFixed(0)} KB`,
          errorMessage: null,
        });
      }
    },
    [
      appLanguage,
      appendSyncLog,
      isAutoSyncEnabled,
      rcloneConfig.remoteName,
      rcloneConfig.remotePath,
      showToast,
    ]
  );

  const deleteCapturedPhoto = useCallback(
    (id: string) => {
      setCapturedPhotos((prev) => prev.filter((p) => p.id !== id));
      showToast(
        appLanguage === 'FRENCH' ? 'Photo supprimée.' : 'Photo deleted.',
        'info'
      );
    },
    [appLanguage, showToast]
  );

  const value = useMemo<AudioSyncContextValue>(
    () => ({
      selectedTab,
      setTab: setSelectedTab,
      themeMode,
      setThemeMode,
      appLanguage,
      setAppLanguage,
      isDarkEffective,
      toasts,
      showToast,
      dismissToast,
      recordings,
      searchQuery,
      setSearchQuery,
      selectedRecordingIds,
      isSelectionMode,
      toggleRecordingSelection,
      selectAllRecordings,
      clearSelection,
      deleteRecording,
      updateRecording,
      updateTranscription,
      shareRecordingFile,
      recorderState,
      useForegroundServiceRecording,
      setUseForegroundServiceRecording,
      availableMics,
      selectedMicDeviceId,
      setSelectedMicDeviceId,
      micGain,
      setMicGain,
      micEchoCancellation,
      setMicEchoCancellation,
      micNoiseSuppression,
      setMicNoiseSuppression,
      refreshMicDevices,
      startRecording,
      togglePauseRecording,
      stopAndSaveRecording,
      discardRecording,
      toggleSilenceDetection,
      playerState,
      togglePlayPause,
      seekTo,
      setPlaybackSpeed,
      syncLogs,
      isSyncingActive,
      syncProgressPercent,
      activeSyncCommand,
      isAutoSyncEnabled,
      toggleAutoSync,
      rcloneConfig,
      updateRcloneConfig,
      runRcloneSync,
      batchSyncSelectedRecordings,
      runCustomRcloneCommand,
      triggerBackgroundSyncNow,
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
      fetchRemoteDriveFiles,
      uploadAudioFileToGoogleDrive,
      triggerManualGoogleDriveSync,
      deleteRemoteDriveFile,
      downloadRemoteDriveFile,
      userGoogleAccountEmail,
      googleAccountDisplayName,
      isGoogleAccountConnected,
      updateGoogleAccount,
      disconnectGoogleAccount,
      connectPrimaryAccount,
      realDeviceParameters,
      toggleRealParameter,
      activateAllRealModeParameters,
      contacts,
      contactsSearchQuery,
      setContactsSearchQuery,
      filterStarredOnly,
      toggleFilterStarredOnly,
      addContact,
      updateContact,
      deleteContact,
      toggleContactStarred,
      importContactsFromCsv,
      restoreDefaultContact,
      currentStreamUrl,
      currentStreamTitle,
      setStream,
      macros,
      addMacro,
      updateMacro,
      deleteMacro,
      toggleFavoriteMacro,
      executeMacro,
      executeCustomTermuxCommand,
      predefinedScripts: PREDEFINED_TERMUX_SCRIPTS,
      executionHistory,
      lastExecutionResult,
      executePredefinedScript,
      ia22SessionStatus,
      setIa22TunnelUrl,
      pingIa22Tunnel,
      triggerIa22AdbSimulation,
      wipeIa22SessionTraces,
      isAiAnalyzing,
      aiAnalysisResult,
      aiError,
      analyzeRecordingWithAi,
      capturedPhotos,
      addCapturedPhoto,
      deleteCapturedPhoto,
    }),
    [
      selectedTab,
      themeMode,
      setThemeMode,
      appLanguage,
      setAppLanguage,
      isDarkEffective,
      toasts,
      showToast,
      dismissToast,
      recordings,
      searchQuery,
      selectedRecordingIds,
      isSelectionMode,
      toggleRecordingSelection,
      selectAllRecordings,
      clearSelection,
      deleteRecording,
      updateRecording,
      updateTranscription,
      shareRecordingFile,
      recorderState,
      useForegroundServiceRecording,
      availableMics,
      selectedMicDeviceId,
      micGain,
      setMicGain,
      micEchoCancellation,
      micNoiseSuppression,
      refreshMicDevices,
      startRecording,
      togglePauseRecording,
      stopAndSaveRecording,
      discardRecording,
      toggleSilenceDetection,
      playerState,
      togglePlayPause,
      seekTo,
      setPlaybackSpeed,
      syncLogs,
      isSyncingActive,
      syncProgressPercent,
      activeSyncCommand,
      isAutoSyncEnabled,
      toggleAutoSync,
      rcloneConfig,
      updateRcloneConfig,
      runRcloneSync,
      batchSyncSelectedRecordings,
      runCustomRcloneCommand,
      triggerBackgroundSyncNow,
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
      fetchRemoteDriveFiles,
      uploadAudioFileToGoogleDrive,
      triggerManualGoogleDriveSync,
      deleteRemoteDriveFile,
      downloadRemoteDriveFile,
      userGoogleAccountEmail,
      googleAccountDisplayName,
      isGoogleAccountConnected,
      updateGoogleAccount,
      disconnectGoogleAccount,
      connectPrimaryAccount,
      realDeviceParameters,
      toggleRealParameter,
      activateAllRealModeParameters,
      contacts,
      contactsSearchQuery,
      filterStarredOnly,
      toggleFilterStarredOnly,
      addContact,
      updateContact,
      deleteContact,
      toggleContactStarred,
      importContactsFromCsv,
      restoreDefaultContact,
      currentStreamUrl,
      currentStreamTitle,
      setStream,
      macros,
      addMacro,
      updateMacro,
      deleteMacro,
      toggleFavoriteMacro,
      executeMacro,
      executeCustomTermuxCommand,
      executionHistory,
      lastExecutionResult,
      executePredefinedScript,
      ia22SessionStatus,
      setIa22TunnelUrl,
      pingIa22Tunnel,
      triggerIa22AdbSimulation,
      wipeIa22SessionTraces,
      isAiAnalyzing,
      aiAnalysisResult,
      aiError,
      analyzeRecordingWithAi,
      capturedPhotos,
      addCapturedPhoto,
      deleteCapturedPhoto,
    ]
  );

  return (
    <AudioSyncContext.Provider value={value}>
      {children}
    </AudioSyncContext.Provider>
  );
};

export function useAudioSync(): AudioSyncContextValue {
  const ctx = useContext(AudioSyncContext);
  if (!ctx) {
    throw new Error('useAudioSync must be used within AudioSyncProvider');
  }
  return ctx;
}
