import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowUpDown, Mouse, X } from 'lucide-react';
import { useAudioSync } from '../context/AudioSyncContext';
import { tr } from '../utils/i18n';

interface AnchorPoint {
  x: number;
  y: number;
}

function findScrollableTarget(startEl: EventTarget | null): HTMLElement | Window {
  if (typeof window === 'undefined') return window;
  let el = startEl instanceof HTMLElement ? startEl : null;
  while (el && el !== document.body && el !== document.documentElement) {
    const style = window.getComputedStyle(el);
    const overflowY = style.overflowY;
    const overflowX = style.overflowX;
    const canScrollY =
      (overflowY === 'auto' || overflowY === 'scroll') &&
      el.scrollHeight > el.clientHeight + 2;
    const canScrollX =
      (overflowX === 'auto' || overflowX === 'scroll') &&
      el.scrollWidth > el.clientWidth + 2;
    if (canScrollY || canScrollX) {
      return el;
    }
    el = el.parentElement;
  }
  return window;
}

export const MouseAutoScrollController: React.FC = () => {
  const { appLanguage, showToast } = useAudioSync();

  const [edgeAutoScrollEnabled, setEdgeAutoScrollEnabled] = useState(false);
  const [speedMultiplier, setSpeedMultiplier] = useState<number>(1.0);
  const [panAnchor, setPanAnchor] = useState<AnchorPoint | null>(null);
  const [activeEdgeZone, setActiveEdgeZone] = useState<'UP' | 'DOWN' | null>(null);

  const cursorRef = useRef<AnchorPoint>({ x: 0, y: 0 });
  const panAnchorRef = useRef<AnchorPoint | null>(null);
  const scrollTargetRef = useRef<HTMLElement | Window>(
    typeof window !== 'undefined' ? window : ({} as Window)
  );
  const rafRef = useRef<number | null>(null);

  panAnchorRef.current = panAnchor;

  const stopPan = useCallback(() => {
    setPanAnchor(null);
    panAnchorRef.current = null;
  }, []);

  // Middle-click (button === 1) anchor pan anywhere in the workspace
  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      if (e.button === 1) {
        const targetEl = e.target as HTMLElement | null;
        if (targetEl?.closest('a[href]')) return;
        e.preventDefault();

        if (panAnchorRef.current) {
          stopPan();
          return;
        }

        const pt = { x: e.clientX, y: e.clientY };
        cursorRef.current = pt;
        scrollTargetRef.current = findScrollableTarget(e.target);
        setPanAnchor(pt);
        return;
      }

      if (panAnchorRef.current && e.button === 0) {
        stopPan();
      }
    };

    const onMouseMove = (e: MouseEvent) => {
      cursorRef.current = { x: e.clientX, y: e.clientY };
      if (edgeAutoScrollEnabled && !panAnchorRef.current) {
        const vh = window.innerHeight;
        const edgeThreshold = 68;
        if (e.clientY > 64 && e.clientY < 64 + edgeThreshold) {
          setActiveEdgeZone('UP');
        } else if (e.clientY > vh - edgeThreshold) {
          setActiveEdgeZone('DOWN');
        } else {
          setActiveEdgeZone(null);
        }
      } else {
        setActiveEdgeZone(null);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopPan();
        setEdgeAutoScrollEnabled(false);
        setActiveEdgeZone(null);
      }
    };

    window.addEventListener('mousedown', onMouseDown, { passive: false });
    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [edgeAutoScrollEnabled, stopPan]);

  // 60fps animation loop for both middle-click pan and edge-hover autoscroll
  useEffect(() => {
    if (!panAnchor && !edgeAutoScrollEnabled) {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return;
    }

    const step = () => {
      if (panAnchorRef.current) {
        const dxRaw = cursorRef.current.x - panAnchorRef.current.x;
        const dyRaw = cursorRef.current.y - panAnchorRef.current.y;
        const deadZone = 14;
        const vx =
          Math.abs(dxRaw) > deadZone
            ? Math.sign(dxRaw) * Math.min(28, (Math.abs(dxRaw) - deadZone) * 0.14) * speedMultiplier
            : 0;
        const vy =
          Math.abs(dyRaw) > deadZone
            ? Math.sign(dyRaw) * Math.min(28, (Math.abs(dyRaw) - deadZone) * 0.14) * speedMultiplier
            : 0;

        if (vx !== 0 || vy !== 0) {
          const target = scrollTargetRef.current;
          if (target instanceof Window) {
            window.scrollBy(vx, vy);
          } else if (target && typeof target.scrollBy === 'function') {
            target.scrollBy(vx, vy);
          }
        }
      } else if (edgeAutoScrollEnabled) {
        const y = cursorRef.current.y;
        const vh = window.innerHeight;
        const topZoneStart = 64;
        const edgeThreshold = 68;

        if (y > topZoneStart && y < topZoneStart + edgeThreshold) {
          const ratio = 1 - (y - topZoneStart) / edgeThreshold;
          window.scrollBy(0, -Math.max(1.5, ratio * 14 * speedMultiplier));
        } else if (y > vh - edgeThreshold && y <= vh) {
          const ratio = 1 - (vh - y) / edgeThreshold;
          window.scrollBy(0, Math.max(1.5, ratio * 14 * speedMultiplier));
        }
      }

      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [edgeAutoScrollEnabled, panAnchor, speedMultiplier]);

  const handleToggleEdgeScroll = () => {
    const next = !edgeAutoScrollEnabled;
    setEdgeAutoScrollEnabled(next);
    if (!next) {
      setActiveEdgeZone(null);
    }
    showToast(
      next
        ? tr(
            appLanguage,
            'AutoScroll Souris activé (bords haut/bas ou clic molette)',
            'Mouse AutoScroll enabled (top/bottom edges or middle-click)'
          )
        : tr(appLanguage, 'AutoScroll Souris désactivé', 'Mouse AutoScroll disabled'),
      'info'
    );
  };

  const cycleSpeed = () => {
    setSpeedMultiplier((prev) => (prev === 1 ? 1.8 : prev === 1.8 ? 0.6 : 1));
  };

  return (
    <>
      {/* Top Bar Compact Control */}
      <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden shrink-0">
        <button
          type="button"
          onClick={handleToggleEdgeScroll}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-bold whitespace-nowrap transition-colors ${
            edgeAutoScrollEnabled || panAnchor
              ? 'bg-cyan-600 text-white'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
          title={tr(
            appLanguage,
            'Activer AutoScroll Souris (bords haut/bas ou clic molette)',
            'Toggle Mouse AutoScroll (edge hover or middle-click)'
          )}
        >
          <Mouse className="w-3.5 h-3.5" />
          <span className="hidden md:inline">AutoScroll</span>
        </button>
        {edgeAutoScrollEnabled && (
          <button
            type="button"
            onClick={cycleSpeed}
            className="px-2 py-1.5 bg-cyan-700 hover:bg-cyan-600 text-white font-mono text-[10px] font-bold border-l border-cyan-500/40 tabular-nums"
            title={tr(appLanguage, 'Vitesse AutoScroll', 'AutoScroll Speed')}
          >
            {speedMultiplier}x
          </button>
        )}
      </div>

      {/* Middle-click Pan Anchor Reticle */}
      {panAnchor && (
        <div
          style={{
            left: `${panAnchor.x - 16}px`,
            top: `${panAnchor.y - 16}px`,
          }}
          className="fixed z-50 w-8 h-8 rounded-full border-2 border-cyan-400 bg-slate-950/90 text-cyan-400 shadow-lg flex items-center justify-center pointer-events-none"
        >
          <ArrowUpDown className="w-4 h-4" />
        </div>
      )}

      {/* Subtle Edge-Hover Indicator Pill */}
      {edgeAutoScrollEnabled && activeEdgeZone && (
        <div
          className={`fixed left-1/2 -translate-x-1/2 z-40 px-3 py-1 rounded-full bg-cyan-600/90 text-white text-[11px] font-bold shadow-lg flex items-center gap-1.5 pointer-events-none ${
            activeEdgeZone === 'UP' ? 'top-20' : 'bottom-16 lg:bottom-4'
          }`}
        >
          <ArrowUpDown className="w-3.5 h-3.5 animate-pulse" />
          <span>
            {activeEdgeZone === 'UP'
              ? tr(appLanguage, 'AutoScroll Haut', 'AutoScroll Up')
              : tr(appLanguage, 'AutoScroll Bas', 'AutoScroll Down')}
          </span>
          <X className="w-3 h-3 opacity-75" />
        </div>
      )}
    </>
  );
};
