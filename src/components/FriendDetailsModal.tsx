import React, { useEffect, useState } from 'react';
import { Loader2, X } from 'lucide-react';
import type { ContactSummary } from '../../shared/types.ts';
import { Avatar } from './Avatar.tsx';

interface FriendDetailsModalProps {
  contact: ContactSummary | null;
  open: boolean;
  onClose: () => void;
  onRemove: (contactId: string) => Promise<void>;
}

export const FriendDetailsModal: React.FC<FriendDetailsModalProps> = ({
  contact,
  open,
  onClose,
  onRemove,
}) => {
  const [confirmMode, setConfirmMode] = useState(false);
  const [typedUsername, setTypedUsername] = useState('');
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setConfirmMode(false);
      setTypedUsername('');
      setError(null);
      setRemoving(false);
    }
  }, [open, contact?.id]);

  if (!open || !contact) return null;

  const expectedName = contact.displayName.trim().toLowerCase();
  const matches = typedUsername.trim().toLowerCase() === expectedName;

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
        className="w-full max-w-sm rounded-t-2xl border border-rule bg-panel p-6 sm:rounded-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <Avatar avatar={contact.avatar} name={contact.displayName} size={52} />
            <div>
              <h2 id="friend-modal-title" className="text-base font-semibold text-ink">
                {contact.displayName}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-full text-muted hover:bg-subtle hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 border-t border-rule pt-4">
          <p className="text-xs text-muted">Friend code</p>
          <p className="mt-0.5 font-mono text-sm font-medium text-ink">{contact.inviteCode}</p>
        </div>

        <div className="mt-5 border-t border-rule pt-4">
          {!confirmMode ? (
            <button
              type="button"
              onClick={() => setConfirmMode(true)}
              className="flex min-h-[42px] w-full items-center justify-center rounded-lg border border-air/40 bg-panel text-xs font-medium text-air transition-colors hover:bg-air/10"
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
                className="min-h-[42px] w-full rounded-lg border border-rule bg-canvas px-3 text-sm text-ink placeholder:text-muted/50 focus:border-air focus:outline-none"
              />
              {error && <p className="text-xs text-air-dark">{error}</p>}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmMode(false);
                    setTypedUsername('');
                  }}
                  className="flex min-h-[42px] flex-1 items-center justify-center rounded-lg border border-rule bg-panel text-xs font-medium text-ink hover:bg-subtle"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!matches || removing}
                  className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-air text-xs font-semibold text-white transition-opacity disabled:cursor-not-allowed disabled:opacity-40"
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
