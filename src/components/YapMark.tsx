import React from 'react';

interface YapMarkProps {
  className?: string;
}

/**
 * Monochrome minimalist vibrating speaker mark for Yap.
 * Uses currentColor (text-ink): deep charcoal in light mode, warm off-white in dark mode.
 */
export const YapMark: React.FC<YapMarkProps> = ({ className = 'h-[22px] w-[22px]' }) => {
  const colorClass = /\btext-/.test(className) ? '' : 'text-ink';
  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center ${colorClass} ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className="h-full w-full overflow-visible"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {/* Solid minimalist speaker cone that pumps subtly like bass */}
        <path
          d="M11.2 5.2 6.8 8.7H4.2a1.4 1.4 0 0 0-1.4 1.4v3.8a1.4 1.4 0 0 0 1.4 1.4h2.6l4.4 3.5a.9.9 0 0 0 1.45-.7V5.9a.9.9 0 0 0-1.45-.7Z"
          fill="currentColor"
          className="tt-speaker-cone"
        />

        {/* Two crisp monochrome sound waves pulsing outward */}
        <path
          d="M15.8 8.9a4.4 4.4 0 0 1 0 6.2"
          stroke="currentColor"
          strokeWidth="2.1"
          className="tt-speaker-wave-1"
        />
        <path
          d="M18.6 6.2a8.2 8.2 0 0 1 0 11.6"
          stroke="currentColor"
          strokeWidth="2.1"
          className="tt-speaker-wave-2"
        />
      </svg>
    </span>
  );
};
