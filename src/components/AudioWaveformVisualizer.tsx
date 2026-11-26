import React from 'react';

interface AudioWaveformVisualizerProps {
  amplitudes: number[];
  progressRatio?: number;
  isLive?: boolean;
  showFixedPlayhead?: boolean;
  onSeekRatio?: (ratio: number) => void;
}

export const AudioWaveformVisualizer: React.FC<AudioWaveformVisualizerProps> = ({
  amplitudes,
  progressRatio = 0,
  isLive = false,
  showFixedPlayhead = false,
  onSeekRatio,
}) => {
  const bars =
    amplitudes.length > 0
      ? amplitudes
      : [18, 34, 52, 40, 28, 64, 48, 70, 55, 36, 42, 60, 48, 30, 22, 40];

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!onSeekRatio) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    onSeekRatio(ratio);
  };

  return (
    <div
      onClick={handleClick}
      className={`relative flex h-14 w-full items-center gap-1 rounded-lg px-2 py-2 ${
        onSeekRatio ? 'cursor-pointer' : ''
      } bg-slate-100/70 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800`}
    >
      {bars.map((amp, idx) => {
        const clamped = Math.min(100, Math.max(8, amp));
        const barRatio = (idx + 1) / bars.length;
        const isActive = isLive
          ? idx >= bars.length - 4
          : barRatio <= progressRatio;

        return (
          <div
            key={idx}
            style={{ height: `${clamped}%` }}
            className={`flex-1 min-w-[3px] rounded-full transition-all duration-150 ${
              isLive
                ? isActive
                  ? 'bg-rose-500'
                  : 'bg-cyan-400/85'
                : isActive
                ? 'bg-cyan-500 dark:bg-cyan-400'
                : 'bg-slate-300 dark:bg-slate-700'
            }`}
          />
        );
      })}
      {showFixedPlayhead && (
        <div className="pointer-events-none absolute right-3 top-1 bottom-1 w-0.5 rounded-full bg-cyan-400/80" />
      )}
    </div>
  );
};
