import React from 'react';
import type { UserAvatar } from '../../shared/types.ts';
import type { ThemeMode } from '../lib/useTheme.ts';
import { AvatarBackdrop } from './Avatar.tsx';
import { PWAInstallButton } from './PWAInstallButton.tsx';
import { ThemeToggle } from './ThemeToggle.tsx';
import { YapMark } from './YapMark.tsx';

interface EntryViewProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onSignIn: () => void;
  onStart: () => void;
}

const FEATURED_AVATAR: UserAvatar = {
  presetId: 'maya',
  bgColor: '#9DB7B1',
  customImageUrl: null,
};

export const EntryView: React.FC<EntryViewProps> = ({
  theme,
  onToggleTheme,
  onSignIn,
  onStart,
}) => {
  return (
    <div className="relative flex min-h-dvh w-full flex-col overflow-hidden bg-canvas text-ink">
      {/* Upper full-bleed graphic-novel portrait with warm sage/ochre editorial tone */}
      <div className="relative min-h-[56dvh] flex-1 overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#8FA9A0] via-[#9DB7B1] to-[#C8A165]"
        />
        <div className="absolute inset-0">
          <AvatarBackdrop
            avatar={{ ...FEATURED_AVATAR, bgColor: 'transparent' }}
            name="Yap live voice portrait"
            className="items-end"
          />
        </div>

        {/* Soft horizontal misty pearl-white voice cloud drifting across the portrait */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-[46%] z-[5] flex -translate-y-1/2 items-center justify-center"
        >
          <svg
            viewBox="0 0 800 180"
            preserveAspectRatio="none"
            className="tt-entry-cloud h-28 w-[125%] max-w-none opacity-90 sm:h-36"
          >
            <defs>
              <filter id="ttEntryCloudBlur" x="-15%" y="-40%" width="130%" height="180%">
                <feGaussianBlur stdDeviation="12" />
              </filter>
              <linearGradient id="ttEntryCloudFade" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
                <stop offset="22%" stopColor="#FAF8F3" stopOpacity="0.62" />
                <stop offset="48%" stopColor="#FFFFFF" stopOpacity="0.88" />
                <stop offset="76%" stopColor="#FAF8F3" stopOpacity="0.62" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
              </linearGradient>
            </defs>
            <g filter="url(#ttEntryCloudBlur)">
              <path
                d="M-20 90 C70 68, 120 112, 200 84 C270 58, 320 26, 395 62 C465 95, 520 50, 600 76 C680 100, 730 72, 820 90 C730 108, 675 88, 600 116 C520 144, 460 98, 395 128 C325 160, 265 112, 195 102 C115 92, 65 110, -20 90 Z"
                fill="url(#ttEntryCloudFade)"
              />
            </g>
            <path
              d="M0 90 C120 74, 210 104, 315 80 C395 62, 465 102, 560 82 C650 64, 720 98, 800 90"
              fill="none"
              stroke="rgba(255,255,255,0.65)"
              strokeWidth="2.5"
            />
          </svg>
        </div>

        {/* Gentle top contrast scrim so header icons & logo stay crisp */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-[6] h-28 bg-gradient-to-b from-black/45 via-black/15 to-transparent"
        />

        {/* Smooth seamless fade into canvas background */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-[6] h-32 bg-gradient-to-t from-canvas via-canvas/70 to-transparent"
        />

        {/* Borderless floating top bar */}
        <header className="relative z-10 flex h-16 items-center justify-between px-5 sm:px-8">
          <div className="flex items-center gap-2 text-white drop-shadow-[0_1px_6px_rgba(0,0,0,0.4)]">
            <YapMark className="h-[22px] w-[22px] text-white" />
            <span className="font-brand text-[20px] font-bold leading-none tracking-[-0.035em] text-white">
              Yap
            </span>
          </div>
          <div className="flex items-center gap-2">
            <PWAInstallButton compact />
            <ThemeToggle theme={theme} onToggle={onToggleTheme} variant="glass" />
          </div>
        </header>
      </div>

      {/* Bottom editorial copy & thumb-zone action row */}
      <main className="relative z-10 mx-auto w-full max-w-[460px] shrink-0 px-6 pb-[max(2.25rem,env(safe-area-inset-bottom))] pt-1 sm:pb-12">
        <h1 className="font-brand text-[clamp(2.85rem,13vw,4rem)] font-bold leading-[0.98] tracking-[-0.04em] text-ink">
          Just live
          <br />
          voice.
        </h1>

        <div className="mt-4 flex items-center gap-2.5 text-sm text-muted">
          <span aria-hidden="true" className="h-px w-6 bg-muted/55" />
          <span>Nothing saved.</span>
        </div>

        <div className="mt-7 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onStart}
            className="flex h-12 items-center justify-center rounded-[12px] bg-gradient-to-b from-[#232428] to-[#111214] text-sm font-semibold tracking-[-0.01em] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_8px_22px_rgba(0,0,0,0.18)] transition-all hover:from-[#2C2E33] hover:to-[#16171A] active:scale-[0.97] dark:from-[#FAF9F5] dark:to-[#E2E0D8] dark:text-[#161513] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_10px_24px_rgba(0,0,0,0.48)] dark:hover:from-white dark:hover:to-[#EAE8E1]"
          >
            Create account
          </button>
          <button
            type="button"
            onClick={onSignIn}
            className="flex h-12 items-center justify-center rounded-[12px] border border-black/[0.1] bg-black/[0.03] text-sm font-medium tracking-[-0.01em] text-ink transition-all hover:bg-black/[0.06] active:scale-[0.97] dark:border-white/[0.12] dark:bg-white/[0.04] dark:hover:bg-white/[0.08]"
          >
            Sign in
          </button>
        </div>
      </main>
    </div>
  );
};
