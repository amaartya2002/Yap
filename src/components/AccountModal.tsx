import React, { useEffect, useState } from 'react';
import { Bell, BellOff, Check, Copy, Loader2, LogOut, RefreshCw, Share2, X } from 'lucide-react';
import { changePassword, regenerateInviteCode, updateProfile } from '../lib/api.ts';
import {
  disablePushAlerts,
  enablePushAlerts,
  getPushPermissionState,
  isPushSubscribed,
  type PushPermissionState,
} from '../lib/push.ts';
import type { PublicUser, UserAvatar } from '../../shared/types.ts';
import { AvatarPicker } from './AvatarPicker.tsx';

interface AccountModalProps {
  user: PublicUser;
  open: boolean;
  onClose: () => void;
  onUserUpdated: (user: PublicUser) => void;
  onSignOut: () => void;
}

export function buildInviteUrl(inviteCode: string): string {
  if (typeof window === 'undefined') return '';
  return `${window.location.origin}/?invite=${encodeURIComponent(inviteCode)}`;
}

export const AccountModal: React.FC<AccountModalProps> = ({
  user,
  open,
  onClose,
  onUserUpdated,
  onSignOut,
}) => {
  const [displayName, setDisplayName] = useState(user.displayName);
  const [avatarDraft, setAvatarDraft] = useState<UserAvatar>(user.avatar);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState<{
    text: string;
    tone: 'ok' | 'error';
  } | null>(null);

  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [regenerating, setRegenerating] = useState(false);

  const [pushPermission, setPushPermission] = useState<PushPermissionState>('default');
  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushFeedback, setPushFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setPushPermission(getPushPermissionState());
    setPushFeedback(null);
    let active = true;
    void isPushSubscribed().then((subscribed) => {
      if (active) setPushEnabled(subscribed);
    });
    return () => {
      active = false;
    };
  }, [open]);

  if (!open) return null;

  const handleTogglePushAlerts = async () => {
    setPushFeedback(null);
    setPushBusy(true);
    try {
      if (pushEnabled) {
        await disablePushAlerts();
        setPushEnabled(false);
        setPushFeedback('Alerts turned off.');
      } else {
        const result = await enablePushAlerts();
        setPushPermission(getPushPermissionState());
        if (result.ok) {
          setPushEnabled(true);
          setPushFeedback('Phone will vibrate and alert when a friend speaks.');
        } else {
          setPushEnabled(false);
          setPushFeedback(result.error ?? 'Could not enable alerts.');
        }
      }
    } finally {
      setPushBusy(false);
    }
  };

  const inviteUrl = buildInviteUrl(user.inviteCode);
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(user.inviteCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1600);
    } catch {
      // ignore
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1600);
    } catch {
      // ignore
    }
  };

  const handleShare = async () => {
    try {
      await navigator.share({
        title: 'Add me on Yap',
        text: `Use my Yap code ${user.inviteCode} to talk live.`,
        url: inviteUrl,
      });
    } catch {
      // dismissed
    }
  };

  const handleRegenerateCode = async () => {
    setRegenerating(true);
    try {
      const updated = await regenerateInviteCode();
      onUserUpdated(updated);
    } finally {
      setRegenerating(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileFeedback(null);
    const trimmed = displayName.trim();
    if (!trimmed) {
      setProfileFeedback('Name cannot be empty.');
      return;
    }
    setSavingProfile(true);
    try {
      const updated = await updateProfile({ displayName: trimmed, avatar: avatarDraft });
      onUserUpdated(updated);
      setProfileFeedback('Saved.');
      window.setTimeout(() => setProfileFeedback(null), 1800);
    } catch (err) {
      setProfileFeedback(err instanceof Error ? err.message : 'Failed to save profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordFeedback(null);
    if (newPassword.length < 8) {
      setPasswordFeedback({ text: 'New password must be at least 8 characters.', tone: 'error' });
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordFeedback({ text: 'New passwords do not match.', tone: 'error' });
      return;
    }
    setSavingPassword(true);
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPasswordFeedback({
        text: 'Password updated. Other devices were signed out.',
        tone: 'ok',
      });
    } catch (err) {
      setPasswordFeedback({
        text: err instanceof Error ? err.message : 'Could not change password.',
        tone: 'error',
      });
    } finally {
      setSavingPassword(false);
    }
  };

  const secondaryBtn =
    'inline-flex h-10 items-center justify-center gap-1.5 rounded-[10px] bg-gradient-to-b from-white to-[#F0EFEA] px-3.5 text-xs font-medium tracking-[-0.01em] text-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_0_0_1px_rgba(23,22,20,0.08),0_2px_6px_rgba(23,22,20,0.06),0_6px_14px_rgba(23,22,20,0.06)] transition-all hover:to-[#E7E5DE] active:scale-[0.97] disabled:opacity-50 dark:from-white/[0.11] dark:to-white/[0.04] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.16),inset_0_0_0_1px_rgba(255,255,255,0.08),0_6px_16px_rgba(0,0,0,0.42)] dark:hover:from-white/[0.16] dark:hover:to-white/[0.07]';

  const inputWell =
    'h-11 w-full rounded-[11px] bg-black/[0.05] px-3.5 text-sm text-ink placeholder:text-muted/60 shadow-[inset_0_1px_2px_rgba(0,0,0,0.08)] focus:outline-none focus:ring-1 focus:ring-ink/30 dark:bg-black/[0.3] dark:shadow-[inset_0_1px_3px_rgba(0,0,0,0.5)]';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/68 p-0 backdrop-blur-[4px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-modal-title"
        className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-[24px] bg-[#F5F4F0] p-6 shadow-[0_24px_64px_rgba(23,22,20,0.22)] dark:bg-[#171614] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.07),0_28px_72px_rgba(0,0,0,0.72)] sm:rounded-[22px]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header: user's actual name + @username below, zero horizontal line */}
        <div className="flex items-start justify-between gap-3 pb-5">
          <div className="min-w-0">
            <h2
              id="account-modal-title"
              className="truncate text-xl font-semibold tracking-tight text-ink"
            >
              {user.displayName}
            </h2>
            <p className="mt-0.5 truncate font-mono text-xs text-muted">@{user.username}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-black/[0.05] text-muted transition-all hover:bg-black/[0.09] hover:text-ink active:scale-[0.96] dark:bg-white/[0.06] dark:hover:bg-white/[0.11]"
          >
            <X className="h-4 w-4 stroke-[1.8]" />
          </button>
        </div>

        <div className="space-y-6">
          {/* Avatar & display name editor */}
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <AvatarPicker
              value={avatarDraft}
              onChange={setAvatarDraft}
              name={displayName || user.username}
            />

            <div>
              <label
                htmlFor="account-name"
                className="mb-1.5 block px-1 text-[11px] font-medium text-muted"
              >
                Display name
              </label>
              <input
                id="account-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                maxLength={32}
                className={inputWell}
              />
            </div>

            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={savingProfile}
                className="flex h-11 flex-1 items-center justify-center gap-2 rounded-[12px] bg-gradient-to-b from-[#23221F] to-[#11100E] px-5 text-sm font-semibold tracking-[-0.01em] text-[#F5F4F0] shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_2px_4px_rgba(0,0,0,0.16),0_8px_20px_rgba(0,0,0,0.18)] transition-all hover:from-[#2E2D29] hover:to-[#171614] active:scale-[0.98] disabled:opacity-55 dark:from-[#F7F5EF] dark:to-[#DFDDD5] dark:text-[#161513] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_2px_4px_rgba(0,0,0,0.35),0_10px_24px_rgba(0,0,0,0.48)] dark:hover:from-white dark:hover:to-[#E8E6DF]"
              >
                {savingProfile ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save profile'}
              </button>
              {profileFeedback && (
                <span className="shrink-0 text-xs font-medium text-muted">{profileFeedback}</span>
              )}
            </div>
          </form>

          {/* Personal alphanumeric code — soft borderless recessed card */}
          <div className="rounded-[18px] bg-white/80 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_4px_16px_rgba(23,22,20,0.05)] dark:bg-white/[0.04] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_8px_24px_rgba(0,0,0,0.28)]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-muted">Your code</span>
              <button
                type="button"
                onClick={() => void handleRegenerateCode()}
                disabled={regenerating}
                className="inline-flex h-7 items-center gap-1 rounded-[8px] px-2 text-xs text-muted transition-colors hover:bg-black/[0.05] hover:text-ink disabled:opacity-50 dark:hover:bg-white/[0.07]"
              >
                <RefreshCw className={`h-3 w-3 ${regenerating ? 'animate-spin' : ''}`} />
                <span>New code</span>
              </button>
            </div>
            <p className="mt-1.5 font-mono text-2xl font-semibold tracking-[0.12em] text-ink">
              {user.inviteCode}
            </p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => void handleCopyCode()}
                className={`${secondaryBtn} flex-1`}
              >
                {copiedCode ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedCode ? 'Copied' : 'Copy code'}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleCopyLink()}
                className={`${secondaryBtn} flex-1`}
              >
                {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedLink ? 'Copied' : 'Copy link'}</span>
              </button>
              {canShare && (
                <button
                  type="button"
                  onClick={() => void handleShare()}
                  aria-label="Share invite"
                  className={`${secondaryBtn} w-10 px-0`}
                >
                  <Share2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Background vibrate & push alerts — soft borderless recessed card */}
          <div className="rounded-[18px] bg-white/80 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_4px_16px_rgba(23,22,20,0.05)] dark:bg-white/[0.04] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_8px_24px_rgba(0,0,0,0.28)]">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-muted">Closed-app alerts</p>
                <p className="mt-0.5 text-xs text-ink/85">
                  {pushPermission === 'unsupported'
                    ? 'Not supported on this browser.'
                    : pushPermission === 'denied'
                      ? 'Notifications blocked in browser settings.'
                      : pushEnabled
                        ? 'Vibrates and notifies when friends speak.'
                        : 'Get a vibrating alert if Yap is closed.'}
                </p>
              </div>
              {pushPermission !== 'unsupported' && (
                <button
                  type="button"
                  onClick={() => void handleTogglePushAlerts()}
                  disabled={pushBusy || pushPermission === 'denied'}
                  className={`${secondaryBtn} shrink-0 px-3`}
                >
                  {pushBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : pushEnabled ? (
                    <>
                      <Bell className="h-3.5 w-3.5 text-[#2e9e68] dark:text-[#6ee09e]" />
                      <span>On</span>
                    </>
                  ) : (
                    <>
                      <BellOff className="h-3.5 w-3.5 text-muted" />
                      <span>Turn on</span>
                    </>
                  )}
                </button>
              )}
            </div>
            {pushFeedback && <p className="mt-2 text-xs text-muted">{pushFeedback}</p>}
          </div>

          {/* Change password — soft borderless recessed card */}
          <form
            onSubmit={handleChangePassword}
            className="space-y-2.5 rounded-[18px] bg-white/80 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_4px_16px_rgba(23,22,20,0.05)] dark:bg-white/[0.04] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_8px_24px_rgba(0,0,0,0.28)]"
          >
            <p className="px-0.5 pb-0.5 text-[11px] font-medium text-muted">Change password</p>
            <input
              type="password"
              autoComplete="current-password"
              placeholder="Current password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className={inputWell}
              required
            />
            <input
              type="password"
              autoComplete="new-password"
              placeholder="New password (8+ characters)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className={inputWell}
              required
            />
            <input
              type="password"
              autoComplete="new-password"
              placeholder="Confirm new password"
              value={confirmNewPassword}
              onChange={(e) => setConfirmNewPassword(e.target.value)}
              className={inputWell}
              required
            />
            {passwordFeedback && (
              <p
                className={`px-0.5 text-xs ${
                  passwordFeedback.tone === 'error' ? 'text-air-dark' : 'text-online'
                }`}
              >
                {passwordFeedback.text}
              </p>
            )}
            <button
              type="submit"
              disabled={savingPassword}
              className={`${secondaryBtn} mt-1 w-full`}
            >
              {savingPassword ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Update password'}
            </button>
          </form>

          {/* Bold solid crimson Sign out button */}
          <button
            type="button"
            onClick={onSignOut}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-[12px] bg-gradient-to-b from-[#CF3D2E] to-[#A6271A] text-sm font-semibold tracking-[-0.01em] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.24),0_2px_6px_rgba(166,39,26,0.32),0_10px_22px_rgba(166,39,26,0.34)] transition-all hover:from-[#DC4636] hover:to-[#B42D1E] active:scale-[0.98]"
          >
            <LogOut className="h-4 w-4 stroke-[2]" />
            <span>Sign out</span>
          </button>
        </div>
      </div>
    </div>
  );
};
