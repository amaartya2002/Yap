import React, { useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../lib/usePWAInstall.ts';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`inline-flex min-h-[36px] items-center justify-center gap-2 rounded-lg border border-rule bg-subtle text-xs font-medium text-ink transition-colors hover:bg-rule/70 whitespace-nowrap shrink-0 ${
          compact ? 'px-3' : 'w-full px-3'
        }`}
      >
        <Download className="h-3.5 w-3.5 shrink-0" />
        <span>{compact ? 'Install' : 'Install on phone'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex min-h-[36px] items-center justify-center gap-2 rounded-lg border border-rule bg-subtle text-xs font-medium text-ink transition-colors hover:bg-rule/70 whitespace-nowrap shrink-0 ${
            compact ? 'px-3' : 'w-full px-3'
          }`}
        >
          <Download className="h-3.5 w-3.5 shrink-0" />
          <span>Install</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-4 backdrop-blur-[2px] sm:items-center">
            <div className="w-full max-w-sm rounded-xl border border-rule bg-panel p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-ink">Install on iPhone</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close"
                  className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-md text-muted hover:text-ink"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                Tap <span className="font-medium text-ink">Share</span> in Safari, then choose{' '}
                <span className="font-medium text-ink">Add to Home Screen</span>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 flex min-h-[42px] w-full items-center justify-center rounded-md border border-rule bg-subtle text-sm font-medium text-ink hover:bg-rule/60"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
