import React, { useEffect, useState } from 'react';
import { Loader2, Volume2, VolumeX, X } from 'lucide-react';
import type { ContactSummary } from '../../shared/types.ts';
import { Avatar } from './Avatar.tsx';

interface FriendDetailsModalProps {
  contact: ContactSummary | null;
  open: boolean;
  onClose: () => void;
  onRemove: (contactId: string) => Promise<void>;
  onMute: (contactId: string, hours: 1 | 2 | 12 | 24) => Promise<void>;
  onUnmute: (contactId: string) => Promise<void>;
}

const MUTE_OPTIONS: Array<{ hours: 1 | 2 | 12 | 24; label: string }> = [
  { hours: 1, label: '1h' },
  { hours: 2, label: '2h' },
  { hours: 12, label: '12h' },
  { hours: 24, label: '24h' },
];

function formatMuteRemaining(mutedUntil: number, now: number): string {
  const remainingMs = Math.max(0, mutedUntil - now);
  const totalMins = Math.ceil(remainingMs / 60_000);
  if (totalMins < 60) return `${totalMins}m left`;
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return mins > 0 ? `${hrs}h ${mins}m left` : `${hrs}h left`;
}

export const FriendDetailsModal: React.FC<FriendDetailsModalProps> = ({
  contact,
  open,
  onClose,
  onRemove,
  onMute,
  onUnmute,
}) => {
  const [confirmMode, setConfirmMode] = useState(false);
  const [typedUsername, setTypedUsername] = useState('');
  const [removing, setRemoving] = useState(false);
  const [muting, setMuting] = useState<number | 'unmute' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (open) {
      setConfirmMode(false);
      setTypedUsername('');
      setError(null);
      setRemoving(false);
      setMuting(null);
      setNow(Date.now());
    }
  }, [open, contact?.id]);

  useEffect(() => {
    if (!open || !contact?.mutedUntil) return;
    const id = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, [open, contact?.mutedUntil]);

  if (!open || !contact) return null;

  const isMuted = Boolean(contact.mutedUntil && contact.mutedUntil > now);
  const expectedName = contact.displayName.trim().toLowerCase();
  const matches = typedUsername.trim().toLowerCase() === expectedName;

  const handleMute = async (hours: 1 | 2 | 12 | 24) => {
    if (muting !== null) return;
    setMuting(hours);
    setError(null);
    try {
      await onMute(contact.id, hours);
      setNow(Date.now());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not mute friend.');
    } finally {
      setMuting(null);
    }
  };

  const handleUnmute = async () => {
    if (muting !== null) return;
    setMuting('unmute');
    setError(null);
    try {
      await onUnmute(contact.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not unmute friend.');
    } finally {
      setMuting(null);
    }
  };

  const handleConfirmRemove = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!matches || removing) return;
    setRemoving(true);
    setError(null);
    try {
      await onRemove(contact.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove friend.');
      setRemoving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="friend-modal-title"
        className="w-full max-w-sm rounded-t-[24px] bg-[#F5F4F0] p-6 shadow-[0_24px_64px_rgba(23,22,20,0.22)] dark:bg-[#171614] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.07),0_28px_72px_rgba(0,0,0,0.72)] sm:rounded-[22px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <Avatar avatar={contact.avatar} name={contact.displayName} size={52} />
            <div className="min-w-0">
              <h2 id="friend-modal-title" className="truncate text-base font-semibold text-ink">
                {contact.displayName}
              </h2>
              <p className="mt-0.5 font-mono text-xs text-muted">{contact.inviteCode}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-black/[0.05] text-muted transition-colors hover:bg-black/[0.09] hover:text-ink dark:bg-white/[0.06] dark:hover:bg-white/[0.11]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mute friend (strictly up to 24 hours max) */}
        <div className="mt-5 rounded-[18px] bg-white/80 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_4px_16px_rgba(23,22,20,0.05)] dark:bg-white/[0.04] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_8px_24px_rgba(0,0,0,0.28)]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {isMuted ? (
                <VolumeX className="h-4 w-4 text-air" />
              ) : (
                <Volume2 className="h-4 w-4 text-muted" />
              )}
              <p className="text-xs font-medium text-ink">
                {isMuted ? 'Muted' : 'Mute friend'}
              </p>
            </div>
            {isMuted && contact.mutedUntil && (
              <span className="font-mono text-[11px] text-muted">
                {formatMuteRemaining(contact.mutedUntil, now)}
              </span>
            )}
          </div>

          <p className="mt-1 text-[11px] leading-relaxed text-muted">
            {isMuted
              ? `Voice and alerts from ${contact.displayName} are silenced.`
              : 'Silence voice and alerts for up to 1 day.'}
          </p>

          <div className="mt-3 grid grid-cols-4 gap-2">
            {MUTE_OPTIONS.map((opt) => (
              <button
                key={opt.hours}
                type="button"
                disabled={muting !== null}
                onClick={() => void handleMute(opt.hours)}
                className="flex h-9 items-center justify-center rounded-[10px] bg-black/[0.05] text-xs font-semibold text-ink transition-all hover:bg-black/[0.1] active:scale-[0.97] disabled:opacity-45 dark:bg-white/[0.07] dark:hover:bg-white/[0.13]"
              >
                {muting === opt.hours ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : opt.label}
              </button>
            ))}
          </div>

          {isMuted && (
            <button
              type="button"
              disabled={muting !== null}
              onClick={() => void handleUnmute()}
              className="mt-2.5 flex h-9 w-full items-center justify-center rounded-[10px] bg-cta text-xs font-semibold text-cta-ink transition-opacity hover:opacity-90 disabled:opacity-45"
            >
              {muting === 'unmute' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Unmute now'}
            </button>
          )}
        </div>

        <div className="mt-5">
          {!confirmMode ? (
            <button
              type="button"
              onClick={() => setConfirmMode(true)}
              className="flex min-h-[42px] w-full items-center justify-center rounded-[12px] bg-[#CF3D2E]/10 text-xs font-semibold text-[#B83225] transition-colors hover:bg-[#CF3D2E]/16 dark:bg-[#E05344]/14 dark:text-[#FF8C7E] dark:hover:bg-[#E05344]/20"
            >
              Remove friend
            </button>
          ) : (
            <form onSubmit={handleConfirmRemove} className="space-y-3">
              <p className="text-xs leading-relaxed text-muted">
                Removing disconnects both of you. To confirm, type{' '}
                <span className="font-semibold text-ink">{contact.displayName}</span> below.
              </p>
              <input
                type="text"
                autoFocus
                autoCorrect="off"
                spellCheck={false}
                value={typedUsername}
                onChange={(e) => setTypedUsername(e.target.value)}
                placeholder={contact.displayName}
                className="min-h-[42px] w-full rounded-[11px] bg-black/[0.05] px-3 text-sm text-ink placeholder:text-muted/50 focus:outline-none focus:ring-1 focus:ring-air dark:bg-black/[0.3]"
              />
              {error && <p className="text-xs text-air-dark">{error}</p>}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmMode(false);
                    setTypedUsername('');
                  }}
                  className="flex min-h-[42px] flex-1 items-center justify-center rounded-[11px] bg-black/[0.05] text-xs font-medium text-ink hover:bg-black/[0.09] dark:bg-white/[0.06] dark:hover:bg-white/[0.11]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!matches || removing}
                  className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-[11px] bg-[#CF3D2E] text-xs font-semibold text-white transition-opacity disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {removing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Confirm remove'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
