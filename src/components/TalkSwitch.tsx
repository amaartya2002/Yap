import React, { useCallback, useEffect, useRef } from 'react';
import { Mic } from 'lucide-react';
import { formatDuration } from '../lib/audio.ts';

interface TalkSwitchProps {
  disabled: boolean;
  isLiveSending: boolean;
  isRequestingMic: boolean;
  sendLevel: number;
  elapsedMs: number;
  peerName: string;
  onStartHold: () => void;
  onReleaseHold: () => void;
}

export const TalkSwitch: React.FC<TalkSwitchProps> = ({
  disabled,
  isLiveSending,
  isRequestingMic,
  sendLevel,
  elapsedMs,
  peerName,
  onStartHold,
  onReleaseHold,
}) => {
  const holdingRef = useRef(false);
  const pointerIdRef = useRef<number | null>(null);

  const release = useCallback(() => {
    if (!holdingRef.current) return;
    holdingRef.current = false;
    pointerIdRef.current = null;
    onReleaseHold();
  }, [onReleaseHold]);

  useEffect(() => {
    if (disabled) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      if (!holdingRef.current) {
        holdingRef.current = true;
        onStartHold();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      if (holdingRef.current) {
        e.preventDefault();
        release();
      }
    };

    const onBlur = () => {
      if (holdingRef.current) release();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [disabled, onStartHold, release]);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (disabled || isRequestingMic) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    pointerIdRef.current = e.pointerId;
    holdingRef.current = true;
    onStartHold();
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (pointerIdRef.current !== null && pointerIdRef.current !== e.pointerId) return;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
    release();
  };

  // Smooth solid continuous ring scaling cleanly with real mic voice amplitude
  const ringScale = isLiveSending ? 1 + Math.min(0.28, sendLevel * 0.34) : 1;

  return (
    <div className="flex flex-col items-center">
      <div className="relative flex h-28 w-28 items-center justify-center sm:h-32 sm:w-32">
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 rounded-full border-[3px] transition-all duration-75 ${
            isLiveSending ? 'border-white opacity-95' : 'border-white/55 opacity-70'
          }`}
          style={{
            transform: `scale(${ringScale.toFixed(3)})`,
          }}
        />

        <button
          type="button"
          disabled={disabled}
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          onPointerCancel={release}
          onContextMenu={(e) => e.preventDefault()}
          aria-label={`Hold to talk live to ${peerName}`}
          className={`ptt-switch relative flex h-24 w-24 items-center justify-center rounded-full shadow-[0_10px_30px_rgba(0,0,0,0.4)] transition-transform duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-4 focus-visible:ring-offset-black/40 disabled:cursor-not-allowed disabled:opacity-45 sm:h-28 sm:w-28 ${
            isLiveSending
              ? 'scale-95 bg-white text-[#141413]'
              : 'bg-[#141413] text-white hover:scale-[1.03]'
          }`}
        >
          <Mic className="h-9 w-9 stroke-[2]" />
        </button>
      </div>

      <p
        aria-live="polite"
        className="mt-2.5 min-h-[20px] text-sm font-semibold tracking-tight text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.65)]"
      >
        {isRequestingMic
          ? 'Opening mic...'
          : isLiveSending
            ? `Live · ${formatDuration(elapsedMs)}`
            : ''}
      </p>
    </div>
  );
};
