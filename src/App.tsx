import React, { useState } from 'react';
import {
  Activity,
  AlertCircle,
  Brain,
  Camera,
  CheckCircle2,
  Cloud,
  CloudUpload,
  Cpu,
  Info,
  Menu,
  Mic,
  Palette,
  Radio,
  Smartphone,
  Store,
  Terminal,
  Tv,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useAudioSync } from './context/AudioSyncContext';
import { NavigationTab } from './types';
import { tr } from './utils/i18n';
import { RecorderVaultScreen } from './screens/RecorderVaultScreen';
import { VoiceRecorderScreen } from './screens/VoiceRecorderScreen';
import { CloudSyncScreen } from './screens/CloudSyncScreen';
import { GoogleDriveSyncScreen } from './screens/GoogleDriveSyncScreen';
import { ContactsScreen } from './screens/ContactsScreen';
import { LiveStreamScreen } from './screens/LiveStreamScreen';
import { TermuxMacroScreen } from './screens/TermuxMacroScreen';
import { TraceMobileScreen } from './screens/TraceMobileScreen';
import { AiStudioScreen } from './screens/AiStudioScreen';
import { LoginScreen } from './screens/LoginScreen';
import { RealModeSettingsDialog } from './components/RealModeSettingsDialog';
import { DeviceConfigurationDataDialog } from './components/DeviceConfigurationDataDialog';
import { PlayStoreListingDialog } from './components/PlayStoreListingDialog';
import { CameraCaptureDialog } from './components/CameraCaptureDialog';
import { ThemePickerDialog } from './components/ThemePickerDialog';
import { MouseAutoScrollController } from './components/MouseAutoScrollController';

interface NavItem {
  id: NavigationTab;
  labelFr: string;
  labelEn: string;
  icon: React.ReactNode;
}

export const App: React.FC = () => {
  const {
    selectedTab,
    setTab,
    appLanguage,
    setAppLanguage,
    toasts,
    dismissToast,
    realDeviceParameters,
    recorderState,
    recordings,
    contacts,
    isGoogleAccountConnected,
    userGoogleAccountEmail,
  } = useAudioSync();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showRealModeModal, setShowRealModeModal] = useState(false);
  const [showDeviceS22Modal, setShowDeviceS22Modal] = useState(false);
  const [showPlayStoreModal, setShowPlayStoreModal] = useState(false);
  const [showCameraModal, setShowCameraModal] = useState(false);
  const [showThemeModal, setShowThemeModal] = useState(false);

  const navItems: NavItem[] = [
    {
      id: 'RECORDER_VAULT',
      labelFr: 'Coffre Audio',
      labelEn: 'Audio Vault',
      icon: <Radio className="w-4 h-4" />,
    },
    {
      id: 'VOICE_RECORDER',
      labelFr: 'Studio Micro',
      labelEn: 'Voice Studio',
      icon: <Mic className="w-4 h-4" />,
    },
    {
      id: 'CLOUD_SYNC',
      labelFr: 'Cloud & Rclone',
      labelEn: 'Cloud & Rclone',
      icon: <CloudUpload className="w-4 h-4" />,
    },
    {
      id: 'GOOGLE_DRIVE_SYNC',
      labelFr: 'Google Drive',
      labelEn: 'Google Drive',
      icon: <Cloud className="w-4 h-4" />,
    },
    {
      id: 'CONTACTS',
      labelFr: 'Contacts',
      labelEn: 'Contacts',
      icon: <Users className="w-4 h-4" />,
    },
    {
      id: 'LIVE_STREAM',
      labelFr: 'Flux Live HLS',
      labelEn: 'Live Stream',
      icon: <Tv className="w-4 h-4" />,
    },
    {
      id: 'TERMUX_MACROS',
      labelFr: 'Termux & IA22',
      labelEn: 'Termux & IA22',
      icon: <Terminal className="w-4 h-4" />,
    },
    {
      id: 'TRACE_MOBILE',
      labelFr: 'Trace Mobile',
      labelEn: 'Mobile Trace',
      icon: <Activity className="w-4 h-4" />,
    },
    {
      id: 'AI_STUDIO',
      labelFr: 'Gemini IA Studio',
      labelEn: 'Gemini AI Studio',
      icon: <Brain className="w-4 h-4" />,
    },
    {
      id: 'LOGIN',
      labelFr: 'Compte & Accès',
      labelEn: 'Account & Auth',
      icon: <UserCheck className="w-4 h-4" />,
    },
  ];

  const activeRealCount = Object.values(realDeviceParameters).filter(Boolean).length;
  const activeNavItem = navItems.find((n) => n.id === selectedTab) || navItems[0];

  const handleNavClick = (id: NavigationTab) => {
    setTab(id);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0">
        <div className="h-16 px-5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 via-cyan-600 to-emerald-500 flex items-center justify-center text-white font-black text-sm">
            ASH
          </div>
          <div className="min-w-0">
            <div className="text-sm font-extrabold tracking-tight text-slate-900 dark:text-white truncate">
              Audio Sync Hub
            </div>
            <div className="text-[10px] font-mono text-indigo-500 uppercase">
              Z-CORE • S22/S24
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const active = selectedTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  {item.icon}
                  <span>{tr(appLanguage, item.labelFr, item.labelEn)}</span>
                </span>
                {item.id === 'RECORDER_VAULT' && (
                  <span
                    className={`font-mono text-[10px] px-1.5 py-0.5 rounded tabular-nums ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {recordings.length}
                  </span>
                )}
                {item.id === 'CONTACTS' && (
                  <span
                    className={`font-mono text-[10px] px-1.5 py-0.5 rounded tabular-nums ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {contacts.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <button
            type="button"
            onClick={() => setShowDeviceS22Modal(true)}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Smartphone className="w-4 h-4 text-indigo-500" />
            <span>Galaxy S22 SM-S901W</span>
          </button>
          <button
            type="button"
            onClick={() => setShowPlayStoreModal(true)}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Store className="w-4 h-4 text-teal-500" />
            <span>{tr(appLanguage, 'Fiche Play Store', 'Play Store Listing')}</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col z-10">
            <div className="h-16 px-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <span className="font-extrabold text-sm">Audio Sync Hub</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 rounded-lg text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {navItems.map((item) => {
                const active = selectedTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold ${
                      active
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {item.icon}
                    <span>{tr(appLanguage, item.labelFr, item.labelEn)}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="h-16 px-4 lg:px-6 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur sticky top-0 z-30 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {tr(appLanguage, activeNavItem.labelFr, activeNavItem.labelEn)}
              </h2>
              <p className="text-[11px] text-slate-500 hidden sm:block truncate">
                {recorderState.isRecording
                  ? tr(appLanguage, 'Capture vocale en cours...', 'Live voice capture active...')
                  : isGoogleAccountConnected
                  ? userGoogleAccountEmail
                  : tr(appLanguage, 'Hors ligne / Local', 'Offline / Local')}
              </p>
            </div>
          </div>

          {/* Quick Top Action Buttons */}
          <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto">
            <MouseAutoScrollController />

            <button
              type="button"
              onClick={() =>
                setAppLanguage(appLanguage === 'FRENCH' ? 'ENGLISH' : 'FRENCH')
              }
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
              title="Switch Language"
            >
              {appLanguage === 'FRENCH' ? 'VERSION FR 🇫🇷' : 'EN 🇺🇸'}
            </button>

            <button
              type="button"
              onClick={() => setShowRealModeModal(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[11px] font-bold whitespace-nowrap shrink-0 tabular-nums"
              title={tr(appLanguage, 'Mode Matériel Réel', 'Real Hardware Mode')}
            >
              <Cpu className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {tr(appLanguage, 'Mode Réel', 'Real Mode')}
              </span>
              <span>{activeRealCount}/9</span>
            </button>

            <button
              type="button"
              onClick={() => setTab('VOICE_RECORDER')}
              className={`p-2 rounded-lg border whitespace-nowrap shrink-0 ${
                recorderState.isRecording
                  ? 'border-rose-500 bg-rose-500/15 text-rose-500 animate-pulse'
                  : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title={tr(appLanguage, 'Studio Micro', 'Voice Studio')}
            >
              <Mic className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setTab('GOOGLE_DRIVE_SYNC')}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
              title="Google Drive Sync"
            >
              <Cloud className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setShowCameraModal(true)}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
              title={tr(appLanguage, 'Caméra', 'Camera')}
            >
              <Camera className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setShowDeviceS22Modal(true)}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
              title="Galaxy S22 SM-S901W"
            >
              <Smartphone className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setShowThemeModal(true)}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
              title={tr(appLanguage, 'Thème & Langue', 'Theme & Language')}
            >
              <Palette className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Active Screen Viewport */}
        <main className="flex-1 p-4 lg:p-6 max-w-6xl w-full mx-auto pb-24 lg:pb-8">
          {selectedTab === 'RECORDER_VAULT' && (
            <RecorderVaultScreen onOpenRealMode={() => setShowRealModeModal(true)} />
          )}
          {selectedTab === 'VOICE_RECORDER' && <VoiceRecorderScreen />}
          {selectedTab === 'CLOUD_SYNC' && (
            <CloudSyncScreen onOpenRealMode={() => setShowRealModeModal(true)} />
          )}
          {selectedTab === 'GOOGLE_DRIVE_SYNC' && <GoogleDriveSyncScreen />}
          {selectedTab === 'CONTACTS' && <ContactsScreen />}
          {selectedTab === 'LIVE_STREAM' && <LiveStreamScreen />}
          {selectedTab === 'TERMUX_MACROS' && <TermuxMacroScreen />}
          {selectedTab === 'TRACE_MOBILE' && <TraceMobileScreen />}
          {selectedTab === 'AI_STUDIO' && <AiStudioScreen />}
          {selectedTab === 'LOGIN' && (
            <LoginScreen onOpenRealMode={() => setShowRealModeModal(true)} />
          )}
        </main>
      </div>

      {/* Mobile Compact Bottom Bar */}
      <nav className="fixed bottom-0 inset-x-0 z-30 lg:hidden border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur flex items-center justify-around px-1 py-1.5">
        {(
          [
            { id: 'RECORDER_VAULT', icon: <Radio className="w-4 h-4" />, label: 'Audio' },
            { id: 'VOICE_RECORDER', icon: <Mic className="w-4 h-4" />, label: 'Micro' },
            { id: 'CLOUD_SYNC', icon: <CloudUpload className="w-4 h-4" />, label: 'Sync' },
            { id: 'TRACE_MOBILE', icon: <Activity className="w-4 h-4" />, label: 'Trace' },
            { id: 'AI_STUDIO', icon: <Brain className="w-4 h-4" />, label: 'IA' },
          ] as Array<{ id: NavigationTab; icon: React.ReactNode; label: string }>
        ).map((item) => {
          const active = selectedTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-lg text-[10px] font-semibold ${
                active
                  ? 'text-indigo-600 dark:text-indigo-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Toast Stack */}
      {toasts.length > 0 && (
        <div className="fixed bottom-16 lg:bottom-5 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 rounded-xl border shadow-lg text-xs font-semibold ${
                toast.type === 'success'
                  ? 'bg-emerald-950/95 border-emerald-500/40 text-emerald-200'
                  : toast.type === 'error'
                  ? 'bg-rose-950/95 border-rose-500/40 text-rose-200'
                  : toast.type === 'warning'
                  ? 'bg-amber-950/95 border-amber-500/40 text-amber-200'
                  : 'bg-slate-900/95 border-slate-700 text-slate-100'
              }`}
            >
              <span className="flex items-center gap-2 min-w-0">
                {toast.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : toast.type === 'error' || toast.type === 'warning' ? (
                  <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                ) : (
                  <Info className="w-4 h-4 text-indigo-400 shrink-0" />
                )}
                <span className="truncate">{toast.text}</span>
              </span>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="text-slate-400 hover:text-white shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Global Dialogs */}
      <RealModeSettingsDialog
        isOpen={showRealModeModal}
        onClose={() => setShowRealModeModal(false)}
      />
      <DeviceConfigurationDataDialog
        isOpen={showDeviceS22Modal}
        onClose={() => setShowDeviceS22Modal(false)}
      />
      <PlayStoreListingDialog
        isOpen={showPlayStoreModal}
        onClose={() => setShowPlayStoreModal(false)}
      />
      <CameraCaptureDialog
        isOpen={showCameraModal}
        onClose={() => setShowCameraModal(false)}
      />
      <ThemePickerDialog
        isOpen={showThemeModal}
        onClose={() => setShowThemeModal(false)}
      />
    </div>
  );
};

export default App;
