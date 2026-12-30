import React from 'react';
import { Moon, Sun } from 'lucide-react';
import type { ThemeMode } from '../lib/useTheme.ts';

interface ThemeToggleProps {
  theme: ThemeMode;
  onToggle: () => void;
  className?: string;
  variant?: 'default' | 'header' | 'glass';
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({
  theme,
  onToggle,
  className = '',
  variant = 'default',
}) => {
  const isDark = theme === 'dark';

  const variantClasses =
    variant === 'glass'
      ? 'h-10 w-10 rounded-[10px] bg-black/30 text-white/90 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_2px_10px_rgba(0,0,0,0.22)] hover:bg-black/45 hover:text-white active:scale-[0.96]'
      : variant === 'header'
        ? 'h-9 w-9 rounded-[10px] text-ink bg-gradient-to-b from-white to-[#F2F2EE] shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_0_0_1px_rgba(20,21,23,0.08),0_1px_2px_rgba(20,21,23,0.06),0_6px_16px_rgba(20,21,23,0.07)] hover:to-[#E9E9E3] active:scale-[0.97] dark:from-white/[0.12] dark:to-white/[0.045] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.18),inset_0_0_0_1px_rgba(255,255,255,0.09),0_6px_16px_rgba(0,0,0,0.45)] dark:hover:from-white/[0.17] dark:hover:to-white/[0.07] backdrop-blur-md'
        : 'h-9 w-9 rounded-[10px] text-ink bg-gradient-to-b from-white to-[#F2F2EE] shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_0_0_1px_rgba(20,21,23,0.08),0_1px_2px_rgba(20,21,23,0.06)] hover:to-[#E9E9E3] active:scale-[0.97] dark:from-white/[0.11] dark:to-white/[0.04] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.16),inset_0_0_0_1px_rgba(255,255,255,0.09),0_4px_12px_rgba(0,0,0,0.38)] dark:hover:from-white/[0.16] dark:hover:to-white/[0.07]';

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Light mode' : 'Dark mode'}
      className={`inline-flex items-center justify-center transition-all shrink-0 ${variantClasses} ${className}`}
    >
      {isDark ? (
        <Sun className="h-[17px] w-[17px] stroke-[1.75]" />
      ) : (
        <Moon className="h-[17px] w-[17px] stroke-[1.75]" />
      )}
    </button>
  );
};
