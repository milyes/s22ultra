import React, { useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  Globe,
  KeyRound,
  LogOut,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useAudioSync } from '../context/AudioSyncContext';
import { GoogleSignInButton } from '../components/GoogleSignInButton';
import { NetsecureProLicenseCard } from '../components/NetsecureProLicenseCard';
import { DEFAULT_GOOGLE_DISPLAY_NAME, DEFAULT_GOOGLE_EMAIL } from '../data/seedData';
import { tr } from '../utils/i18n';

interface LoginScreenProps {
  onOpenRealMode: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onOpenRealMode }) => {
  const {
    appLanguage,
    setAppLanguage,
    userGoogleAccountEmail,
    googleAccountDisplayName,
    isGoogleAccountConnected,
    isRealDriveMode,
    setRealDriveMode,
    hasRealDriveToken,
    isGoogleSigningIn,
    signInWithGoogleDriveOAuth,
    updateGoogleAccount,
    disconnectGoogleAccount,
    realDeviceParameters,
  } = useAudioSync();

  const [emailInput, setEmailInput] = useState(userGoogleAccountEmail);
  const [nameInput, setNameInput] = useState(googleAccountDisplayName);

  const activeRealCount = Object.values(realDeviceParameters).filter(Boolean).length;

  const handleManualConnect = (e: React.FormEvent) => {
    e.preventDefault();
    updateGoogleAccount(emailInput, nameInput);
  };

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      {/* Account Status Hero */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center border ${
                hasRealDriveToken
                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-500'
                  : isGoogleAccountConnected
                  ? 'bg-blue-500/15 border-blue-500/30 text-blue-500'
                  : 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-500'
              }`}
            >
              <UserCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-bold text-slate-900 dark:text-white">
                  {isGoogleAccountConnected || hasRealDriveToken
                    ? googleAccountDisplayName
                    : tr(appLanguage, 'Compte Google Non Connecté', 'Google Account Disconnected')}
                </h1>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                    hasRealDriveToken
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                  }`}
                >
                  <KeyRound className="w-3 h-3" />
                  {hasRealDriveToken
                    ? tr(appLanguage, 'Jeton Drive ACTIF', 'Drive Token ACTIVE')
                    : tr(appLanguage, 'Jeton NON CONNECTÉ', 'Token NOT CONNECTED')}
                </span>
              </div>
              <p className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                {isGoogleAccountConnected || hasRealDriveToken
                  ? userGoogleAccountEmail
                  : tr(appLanguage, 'Connectez-vous via Google OAuth2 pour synchroniser Drive', 'Sign in with Google OAuth2 to sync Drive')}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!hasRealDriveToken && (
              <GoogleSignInButton
                onClick={signInWithGoogleDriveOAuth}
                isLoading={isGoogleSigningIn}
                appLanguage={appLanguage}
              />
            )}
            {(isGoogleAccountConnected || hasRealDriveToken) && (
              <button
                type="button"
                onClick={() => disconnectGoogleAccount()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs font-bold hover:bg-rose-500/20"
              >
                <LogOut className="w-4 h-4" />
                {tr(appLanguage, 'Déconnexion', 'Sign Out')}
              </button>
            )}
          </div>
        </div>

        {/* Real Google Drive Mode Toggle Strip */}
        <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs">
            <div className="font-bold text-slate-900 dark:text-slate-100">
              {tr(appLanguage, 'Mode Réel Google Drive API v3', 'Google Drive Real Mode (API v3)')}
            </div>
            <div className="text-slate-500 dark:text-slate-400">
              {isRealDriveMode
                ? tr(
                    appLanguage,
                    'Actif — utilise un vrai jeton Google OAuth2 en mémoire pour l’API Drive.',
                    'Active — uses a real in-memory Google OAuth2 token for Drive API calls.'
                  )
                : tr(
                    appLanguage,
                    'Désactivé — mode aperçu local uniquement.',
                    'Disabled — local preview mode only.'
                  )}
            </div>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={isRealDriveMode}
              onChange={(e) => setRealDriveMode(e.target.checked)}
              className="rounded border-slate-400 text-blue-600 focus:ring-blue-500"
            />
            {isRealDriveMode
              ? tr(appLanguage, 'Mode Réel Activé', 'Real Mode On')
              : tr(appLanguage, 'Aperçu Local', 'Local Preview')}
          </label>
        </div>

        {/* Manual Local Profile Form */}
        <form
          onSubmit={handleManualConnect}
          className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800"
        >
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
              {tr(appLanguage, 'Email Profil Local', 'Local Profile Email')}
            </label>
            <input
              type="email"
              required
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              placeholder={DEFAULT_GOOGLE_EMAIL}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
              {tr(appLanguage, 'Nom affiché', 'Display Name')}
            </label>
            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder={DEFAULT_GOOGLE_DISPLAY_NAME}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              className="w-full px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold"
            >
              {tr(appLanguage, 'Mettre à jour Profil', 'Update Profile')}
            </button>
          </div>
        </form>
      </div>

      {/* Real Device Mode & Language Settings */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <Cpu className="w-4 h-4 text-emerald-500" />
              {tr(appLanguage, 'Mode Appareil Réel', 'Real Device Mode')}
            </span>
            <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-xs font-bold tabular-nums">
              {activeRealCount}/9
            </span>
          </div>
          <p className="text-xs text-slate-500">
            {tr(
              appLanguage,
              'Contrôle direct du microphone WebAudio, Rclone sans dry-run et reprise exponentielle.',
              'Controls WebAudio mic, non-dry-run Rclone transfers and exponential retries.'
            )}
          </p>
          <button
            type="button"
            onClick={onOpenRealMode}
            className="w-full px-3.5 py-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs font-bold hover:bg-emerald-500/20"
          >
            {tr(appLanguage, 'Ouvrir Paramètres Mode Réel', 'Open Real Mode Settings')}
          </button>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <Globe className="w-4 h-4 text-indigo-500" />
            {tr(appLanguage, 'Langue de l’Interface', 'Interface Language')}
          </div>
          <p className="text-xs text-slate-500">
            {tr(
              appLanguage,
              'Bascule instantanée entre la version française et anglaise.',
              'Instant toggle between French and English localization.'
            )}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setAppLanguage('FRENCH')}
              className={`py-2 rounded-xl border text-xs font-bold ${
                appLanguage === 'FRENCH'
                  ? 'border-indigo-500 bg-indigo-500/15 text-indigo-600 dark:text-indigo-300'
                  : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              Français 🇫🇷
            </button>
            <button
              type="button"
              onClick={() => setAppLanguage('ENGLISH')}
              className={`py-2 rounded-xl border text-xs font-bold ${
                appLanguage === 'ENGLISH'
                  ? 'border-indigo-500 bg-indigo-500/15 text-indigo-600 dark:text-indigo-300'
                  : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              English 🇺🇸
            </button>
          </div>
        </div>
      </div>

      {/* OAuth2 & RGPD Notice */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-blue-500 shrink-0 mt-0.5" />
        <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1">
          <div className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
            {tr(appLanguage, 'Sécurité OAuth2 & Conformité Loi 25 / RGPD', 'OAuth2 Security & Loi 25 / GDPR Compliance')}
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
          </div>
          <p>
            {tr(
              appLanguage,
              'Vos enregistrements audio, contacts et journaux Rclone restent stockés localement dans votre navigateur (IndexedDB & localStorage) et ne sont analysés par Gemini AI que sur demande explicite.',
              'Your audio recordings, contacts and Rclone logs remain stored locally in your browser (IndexedDB & localStorage) and are sent to Gemini AI only upon explicit request.'
            )}
          </p>
        </div>
      </div>

      <NetsecureProLicenseCard />
    </div>
  );
};
