import React, { useState } from 'react';
import { ArrowLeft, AtSign, Eye, EyeOff, Loader2, Lock, User } from 'lucide-react';
import { signIn, signUp } from '../lib/api.ts';
import type { AuthResponse, InvitePreviewResponse, UserAvatar } from '../../shared/types.ts';
import { unlockAudio } from '../lib/audio.ts';
import { pickRandomAvatar } from '../lib/avatarData.ts';
import { Avatar } from './Avatar.tsx';
import { AvatarPicker } from './AvatarPicker.tsx';
import { PWAInstallButton } from './PWAInstallButton.tsx';
import { ThemeToggle } from './ThemeToggle.tsx';
import { YapMark } from './YapMark.tsx';
import type { ThemeMode } from '../lib/useTheme.ts';

interface AuthViewProps {
  pendingInvite: InvitePreviewResponse | null;
  onAuthenticated: (auth: AuthResponse) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  initialMode?: 'signin' | 'signup';
  onBack?: () => void;
}

const inputBase =
  'h-12 w-full rounded-[11px] border border-black/[0.055] bg-black/[0.025] text-[14px] text-ink placeholder:text-muted/65 transition-colors focus:bg-white/65 focus:outline-none focus-visible:outline-none dark:border-white/[0.045] dark:bg-[#171613]/80 dark:focus:bg-[#12110F]';

const submitBtn =
  'flex h-12 w-full items-center justify-center gap-2 rounded-[11px] border border-black/[0.06] bg-[#1C1B18] text-[14px] font-semibold tracking-[-0.01em] text-[#F5F4F0] transition-all hover:bg-[#292824] active:scale-[0.985] disabled:opacity-55 dark:border-white/[0.05] dark:bg-white/[0.065] dark:text-[#F2F0EA] dark:hover:bg-white/[0.1]';

export const AuthView: React.FC<AuthViewProps> = ({
  pendingInvite,
  onAuthenticated,
  theme,
  onToggleTheme,
  initialMode,
  onBack,
}) => {
  const [mode, setMode] = useState<'signin' | 'signup'>(
    pendingInvite?.valid ? 'signup' : initialMode ?? 'signin'
  );
  const [step, setStep] = useState<'credentials' | 'avatar'>('credentials');
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [avatar, setAvatar] = useState<UserAvatar>(() => pickRandomAvatar());
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const normalized = username.trim().toLowerCase().replace(/^@/, '');

  const validateCredentials = (): boolean => {
    if (!/^[a-z0-9_]{3,20}$/.test(normalized)) {
      setError('Username must be 3–20 letters, numbers, or underscores.');
      return false;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return false;
    }
    if (mode === 'signup' && password !== confirmPassword) {
      setError('Passwords do not match.');
      return false;
    }
    return true;
  };

  const finishSignup = async (chosenAvatar: UserAvatar) => {
    setLoading(true);
    setError(null);
    try {
      const result = await signUp(
        normalized,
        password,
        displayName.trim() || normalized,
        chosenAvatar
      );
      onAuthenticated(result);
    } catch (err) {
      setStep('credentials');
      setError(err instanceof Error ? err.message : 'Unable to create account.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    void unlockAudio();
    setError(null);

    if (!validateCredentials()) return;

    if (mode === 'signup') {
      setAvatar(pickRandomAvatar());
      setStep('avatar');
      return;
    }

    setLoading(true);
    try {
      const result = await signIn(normalized, password);
      onAuthenticated(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const switchMode = (next: 'signin' | 'signup') => {
    setMode(next);
    setStep('credentials');
    setError(null);
  };

  return (
    <div className="relative flex min-h-dvh w-full flex-col bg-canvas text-ink">
      {/* Seamless translucent top bar — zero horizontal divider */}
      <header className="relative z-10 flex h-16 items-center justify-between px-5 sm:px-8">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-2 rounded-lg py-1 transition-opacity hover:opacity-75"
            aria-label="Back to welcome screen"
          >
            <YapMark className="h-[22px] w-[22px]" />
            <span className="font-brand text-[20px] font-bold leading-none tracking-[-0.035em] text-ink">
              Yap
            </span>
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <YapMark className="h-[22px] w-[22px]" />
            <span className="font-brand text-[20px] font-bold leading-none tracking-[-0.035em] text-ink">
              Yap
            </span>
          </div>
        )}
        <div className="flex items-center gap-2">
          <PWAInstallButton compact />
          <ThemeToggle theme={theme} onToggle={onToggleTheme} variant="header" />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[392px] flex-1 flex-col items-center justify-center px-5 pb-14 pt-2">
        <div className="mb-7 text-center">
          <h1 className="font-brand text-[28px] font-bold leading-[1.08] tracking-[-0.035em] text-ink text-balance sm:text-[31px]">
            Hold. Speak. Gone.
          </h1>
          <p className="mt-2 text-[13px] leading-relaxed text-muted">
            Live voice only. Nothing saved.
          </p>
        </div>

        {/* Optional invite context */}
        {pendingInvite?.valid && pendingInvite.username && (
          <div className="mb-3.5 flex w-full items-center gap-3 rounded-[13px] border border-black/[0.05] bg-black/[0.02] px-4 py-2.5 dark:border-white/[0.04] dark:bg-white/[0.02]">
            {pendingInvite.avatar && (
              <Avatar
                avatar={pendingInvite.avatar}
                name={pendingInvite.displayName || pendingInvite.username}
                size={36}
              />
            )}
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-muted">Invite waiting</p>
              <p className="truncate text-sm font-semibold text-ink">
                {pendingInvite.displayName || pendingInvite.username}
              </p>
            </div>
          </div>
        )}

        {/* Ultra-sleek low-contrast card fused into the canvas */}
        <div className="w-full rounded-[16px] border border-black/[0.05] bg-black/[0.018] p-5 backdrop-blur-sm dark:border-white/[0.04] dark:bg-white/[0.02] sm:p-6">
          {mode === 'signup' && step === 'avatar' ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setStep('credentials')}
                  className="inline-flex h-8 items-center gap-1.5 text-xs font-medium text-muted transition-colors hover:text-ink"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void finishSignup(pickRandomAvatar())}
                  className="h-8 text-xs font-medium text-muted transition-colors hover:text-ink disabled:opacity-50"
                >
                  Skip
                </button>
              </div>

              <h2 className="font-brand text-xl font-semibold tracking-[-0.025em] text-ink">
                Pick an avatar
              </h2>

              <AvatarPicker
                value={avatar}
                onChange={setAvatar}
                name={displayName.trim() || normalized}
              />

              {error && (
                <p
                  role="alert"
                  className="rounded-[10px] border border-[#CF3D2E]/25 bg-[#CF3D2E]/10 px-3.5 py-2 text-xs font-medium text-[#B83225] dark:border-[#E05344]/25 dark:bg-[#E05344]/12 dark:text-[#FF8C7E]"
                >
                  {error}
                </p>
              )}

              <button
                type="button"
                disabled={loading}
                onClick={() => void finishSignup(avatar)}
                className={submitBtn}
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Creating...</span>
                  </>
                ) : (
                  <span>Finish</span>
                )}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3" noValidate>
              <h2 className="pb-2 text-center font-brand text-[21px] font-semibold tracking-[-0.025em] text-ink">
                {mode === 'signup' ? 'Create account' : 'Sign in'}
              </h2>
              {mode === 'signup' && (
                <div className="group relative flex items-center">
                  <User className="pointer-events-none absolute left-3.5 h-[17px] w-[17px] text-muted/60 stroke-[1.75] transition-colors duration-200 group-focus-within:text-ink" />
                  <input
                    id="displayName"
                    name="displayName"
                    type="text"
                    autoComplete="name"
                    aria-label="Full name"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Full name"
                    maxLength={32}
                    className={`${inputBase} pl-10 pr-4`}
                  />
                </div>
              )}

              <div className="group relative flex items-center">
                <AtSign className="pointer-events-none absolute left-3.5 h-[17px] w-[17px] text-muted/60 stroke-[1.75] transition-colors duration-200 group-focus-within:text-ink" />
                <input
                  id="username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  aria-label="Username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Username"
                  maxLength={21}
                  className={`${inputBase} pl-10 pr-4`}
                  required
                />
              </div>

              <div className="group relative flex items-center">
                <Lock className="pointer-events-none absolute left-3.5 h-[17px] w-[17px] text-muted/60 stroke-[1.75] transition-colors duration-200 group-focus-within:text-ink" />
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  aria-label="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'signup' ? 'Password (8+ characters)' : 'Password'}
                  maxLength={128}
                  className={`${inputBase} pl-10 pr-11`}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-1 flex h-10 w-10 items-center justify-center rounded-[9px] text-muted/70 transition-colors hover:text-ink"
                >
                  {showPassword ? (
                    <EyeOff className="h-[17px] w-[17px] stroke-[1.75]" />
                  ) : (
                    <Eye className="h-[17px] w-[17px] stroke-[1.75]" />
                  )}
                </button>
              </div>

              {mode === 'signup' && (
                <div className="group relative flex items-center">
                  <Lock className="pointer-events-none absolute left-3.5 h-[17px] w-[17px] text-muted/60 stroke-[1.75] transition-colors duration-200 group-focus-within:text-ink" />
                  <input
                    id="confirmPassword"
                    name="confirmPassword"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    aria-label="Confirm password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm password"
                    maxLength={128}
                    className={`${inputBase} pl-10 pr-4`}
                    required
                  />
                </div>
              )}

              {error && (
                <p
                  role="alert"
                  className="rounded-[10px] border border-[#CF3D2E]/25 bg-[#CF3D2E]/10 px-3.5 py-2 text-xs font-medium text-[#B83225] dark:border-[#E05344]/25 dark:bg-[#E05344]/12 dark:text-[#FF8C7E]"
                >
                  {error}
                </p>
              )}

              <div className="pt-1">
                <button type="submit" disabled={loading} className={submitBtn}>
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>{mode === 'signup' ? 'Continue...' : 'Signing in...'}</span>
                    </>
                  ) : (
                    <span>{mode === 'signup' ? 'Create account' : 'Sign in'}</span>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Minimal mode switch tucked cleanly below the card */}
        {step !== 'avatar' && (
          <p className="mt-5 text-center text-[13.5px] text-muted">
            {mode === 'signup' ? (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('signin')}
                  className="font-semibold text-ink transition-opacity hover:opacity-75"
                >
                  Sign in
                </button>
              </>
            ) : (
              <>
                New to Yap?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  className="font-semibold text-ink transition-opacity hover:opacity-75"
                >
                  Create account
                </button>
              </>
            )}
          </p>
        )}
      </main>
    </div>
  );
};
