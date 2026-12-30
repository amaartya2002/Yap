import React from 'react';

interface HoverBorderGradientProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  containerClassName?: string;
  innerClassName?: string;
  roundedClassName?: string;
}

/**
 * Lightweight, zero-dependency monochrome Hover Border Gradient button inspired by
 * Aceternity's HoverBorderGradient: an orbiting light beam glides around a crisp 1px
 * rim and gently illuminates the full border on hover.
 */
export const HoverBorderGradient: React.FC<HoverBorderGradientProps> = ({
  children,
  className = '',
  containerClassName = '',
  innerClassName = '',
  roundedClassName = 'rounded-[10px]',
  type = 'button',
  ...props
}) => {
  return (
    <button
      type={type}
      className={`group relative inline-flex shrink-0 items-center justify-center overflow-hidden p-[1px] transition-transform duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas ${roundedClassName} shadow-[0_2px_10px_rgba(0,0,0,0.08)] dark:shadow-[0_4px_14px_rgba(0,0,0,0.45)] ${containerClassName} ${className}`}
      {...props}
    >
      {/* Subtle static hairline base so the edge stays crisp in every frame */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 ${roundedClassName} bg-black/10 dark:bg-white/10`}
      />

      {/* Orbiting monochrome specular beam */}
      <span
        aria-hidden="true"
        className="tt-border-beam pointer-events-none absolute left-1/2 top-1/2 h-[260%] w-[260%] bg-[conic-gradient(from_0deg,transparent_0deg,transparent_250deg,rgba(20,21,23,0.55)_315deg,rgba(20,21,23,0.9)_345deg,transparent_360deg)] dark:bg-[conic-gradient(from_0deg,transparent_0deg,transparent_240deg,rgba(242,241,236,0.45)_310deg,rgba(255,255,255,0.95)_345deg,transparent_360deg)]"
      />

      {/* Full-rim soft glow bloom on hover */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 ${roundedClassName} opacity-0 transition-opacity duration-300 group-hover:opacity-100 bg-[radial-gradient(85%_85%_at_50%_50%,rgba(20,21,23,0.45)_0%,rgba(20,21,23,0.12)_100%)] dark:bg-[radial-gradient(85%_85%_at_50%_50%,rgba(255,255,255,0.55)_0%,rgba(255,255,255,0.14)_100%)]`}
      />

      {/* Solid inner face */}
      <span
        className={`relative z-10 inline-flex h-full w-full items-center justify-center ${roundedClassName} bg-canvas text-ink transition-colors group-hover:bg-panel dark:bg-[#1C1B18] dark:group-hover:bg-[#24231F] ${innerClassName}`}
      >
        {children}
      </span>
    </button>
  );
};
