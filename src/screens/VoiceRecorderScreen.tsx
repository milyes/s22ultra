import React, { useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  Mic,
  Pause,
  Play,
  Radio,
  ShieldCheck,
  Square,
  Trash2,
} from 'lucide-react';
import { useAudioSync } from '../context/AudioSyncContext';
import { AudioWaveformVisualizer } from '../components/AudioWaveformVisualizer';
import { AudioPlayerCard } from '../components/AudioPlayerCard';
import { formatTimerMMSS, tr } from '../utils/i18n';

export const VoiceRecorderScreen: React.FC = () => {
  const {
    appLanguage,
    recordings,
    recorderState,
    useForegroundServiceRecording,
    setUseForegroundServiceRecording,
    startRecording,
    togglePauseRecording,
    stopAndSaveRecording,
    discardRecording,
    toggleSilenceDetection,
    setTab,
  } = useAudioSync();

  const [autoScrollPlayhead, setAutoScrollPlayhead] = useState(true);
  const [titleInput, setTitleInput] = useState('');

  const handleSave = async () => {
    await stopAndSaveRecording(titleInput);
    setTitleInput('');
  };

  return (
    <div className="space-y-6">
      {/* Studio Console Header */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-500">
              <Mic className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900 dark:text-white">
                {tr(appLanguage, 'Studio Micro Haute Fidélité', 'High-Fidelity Mic Studio')}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {tr(
                  appLanguage,
                  'Capture vocale WebAudio 48kHz avec spectre temps réel et détection de silence VAD',
                  '48kHz WebAudio voice capture with real-time spectrum and VAD silence detection'
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold ${
                recorderState.micPermissionStatus === 'granted'
                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                  : 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400'
              }`}
            >
              <Cpu className="w-3.5 h-3.5" />
              {recorderState.micPermissionStatus === 'granted'
                ? tr(appLanguage, 'Matériel Micro Direct', 'Direct Hardware Mic')
                : recorderState.micPermissionStatus === 'fallback'
                ? tr(appLanguage, 'Studio Virtuel Actif', 'Virtual Studio Active')
                : tr(appLanguage, 'Prêt / Auto-Détection', 'Ready / Auto-Detect')}
            </span>
          </div>
        </div>

        {/* Giant Digital Timer */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-6 text-center space-y-4">
          <div className="flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-widest text-slate-500">
            {recorderState.isRecording && !recorderState.isPaused && (
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping" />
            )}
            <span>
              {recorderState.isRecording
                ? recorderState.isAutoPausedDueToSilence
                  ? tr(appLanguage, 'AUTO-PAUSE SILENCE (VAD)', 'SILENCE AUTO-PAUSE (VAD)')
                  : recorderState.isPaused
                  ? tr(appLanguage, 'EN PAUSE', 'PAUSED')
                  : tr(appLanguage, 'ENREGISTREMENT LIVE', 'RECORDING LIVE')
                : tr(appLanguage, 'VEILLE STUDIO', 'STUDIO STANDBY')}
            </span>
          </div>

          <div className="font-mono text-5xl sm:text-6xl font-black tracking-tight text-slate-900 dark:text-white tabular-nums">
            {formatTimerMMSS(recorderState.durationSeconds)}
          </div>

          <div className="max-w-md mx-auto">
            <input
              type="text"
              value={titleInput}
              onChange={(e) => setTitleInput(e.target.value)}
              placeholder={tr(
                appLanguage,
                'Titre de session (ex: Réunion Z-CORE)...',
                'Session title (e.g. Z-CORE Brief)...'
              )}
              className="w-full px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-center text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/40"
            />
          </div>

          <AudioWaveformVisualizer
            amplitudes={recorderState.liveAmplitudes}
            isLive={recorderState.isRecording && !recorderState.isPaused}
            showFixedPlayhead={autoScrollPlayhead}
          />

          {/* Main Transport Controls */}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {!recorderState.isRecording ? (
              <button
                type="button"
                onClick={() => startRecording(titleInput)}
                className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-bold shadow-lg shadow-rose-500/20 transition-all"
              >
                <Mic className="w-5 h-5" />
                {tr(appLanguage, 'Lancer Enregistrement', 'Start Capture')}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={togglePauseRecording}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-bold"
                >
                  {recorderState.isPaused ? (
                    <>
                      <Play className="w-4 h-4" />
                      {tr(appLanguage, 'Reprendre', 'Resume')}
                    </>
                  ) : (
                    <>
                      <Pause className="w-4 h-4" />
                      {tr(appLanguage, 'Pause', 'Pause')}
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold"
                >
                  <Square className="w-4 h-4" />
                  {tr(appLanguage, 'Arrêter & Sauvegarder', 'Stop & Save')}
                </button>
                <button
                  type="button"
                  onClick={discardRecording}
                  className="inline-flex items-center gap-2 px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-rose-500 text-sm font-semibold"
                >
                  <Trash2 className="w-4 h-4" />
                  {tr(appLanguage, 'Rejeter', 'Discard')}
                </button>
              </>
            )}
          </div>
        </div>

        {/* Studio Options Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() => toggleSilenceDetection(!recorderState.isSilenceDetectionEnabled)}
            className={`p-3.5 rounded-xl border text-left transition-colors ${
              recorderState.isSilenceDetectionEnabled
                ? 'border-cyan-500/40 bg-cyan-500/10'
                : 'border-slate-200 dark:border-slate-800'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-slate-100">
                <Radio className="w-4 h-4 text-cyan-500" />
                {tr(appLanguage, 'Détection Silence (VAD)', 'Silence Detection (VAD)')}
              </span>
              <CheckCircle2
                className={`w-4 h-4 ${
                  recorderState.isSilenceDetectionEnabled
                    ? 'text-cyan-500'
                    : 'text-slate-400'
                }`}
              />
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              {tr(
                appLanguage,
                'Pause automatique après 5s de silence, reprise à la voix.',
                'Auto-pauses after 5s silence, resumes on voice.'
              )}
            </p>
          </button>

          <button
            type="button"
            onClick={() => setAutoScrollPlayhead((prev) => !prev)}
            className={`p-3.5 rounded-xl border text-left transition-colors ${
              autoScrollPlayhead
                ? 'border-indigo-500/40 bg-indigo-500/10'
                : 'border-slate-200 dark:border-slate-800'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                {tr(appLanguage, 'Tête de Lecture Fixe', 'Fixed Auto-Scroll Playhead')}
              </span>
              <CheckCircle2
                className={`w-4 h-4 ${
                  autoScrollPlayhead ? 'text-indigo-500' : 'text-slate-400'
                }`}
              />
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              {tr(
                appLanguage,
                'Curseur vertical de monitoring actif sur le spectre.',
                'Vertical monitoring playhead active on spectrum.'
              )}
            </p>
          </button>

          <button
            type="button"
            onClick={() =>
              setUseForegroundServiceRecording(!useForegroundServiceRecording)
            }
            className={`p-3.5 rounded-xl border text-left transition-colors ${
              useForegroundServiceRecording
                ? 'border-emerald-500/40 bg-emerald-500/10'
                : 'border-slate-200 dark:border-slate-800'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-slate-100">
                <ShieldCheck className="w-4 h-4 text-emerald-500" />
                {tr(appLanguage, 'Service Avant-Plan', 'Foreground Service')}
              </span>
              <CheckCircle2
                className={`w-4 h-4 ${
                  useForegroundServiceRecording
                    ? 'text-emerald-500'
                    : 'text-slate-400'
                }`}
              />
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              {tr(
                appLanguage,
                'Maintient la capture active durant les synchronisations.',
                'Keeps audio capture active across sync tasks.'
              )}
            </p>
          </button>
        </div>
      </div>

      {/* Recent Captures */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {tr(appLanguage, 'Captures Récentes', 'Recent Captures')} ({recordings.length})
          </h2>
          <button
            type="button"
            onClick={() => setTab('RECORDER_VAULT')}
            className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
          >
            {tr(appLanguage, 'Voir tout le coffre →', 'View full vault →')}
          </button>
        </div>
        <div className="grid grid-cols-1 gap-4">
          {recordings.slice(0, 4).map((rec) => (
            <AudioPlayerCard
              key={rec.id}
              recording={rec}
              onAiAnalyzeClick={() => setTab('AI_STUDIO')}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
