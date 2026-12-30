import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Loader2,
  LogOut,
  Menu,
  MoreHorizontal,
  Settings,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from 'lucide-react';
import type {
  AuthResponse,
  ContactSummary,
  InvitePreviewResponse,
  PublicUser,
  ServerEvent,
} from '../shared/types.ts';
import {
  acceptInvite,
  fetchContacts,
  fetchMe,
  muteContact,
  previewInvite,
  removeContact,
  signOut,
  unmuteContact,
} from './lib/api.ts';
import {
  LiveAudioPlayer,
  LiveAudioStreamer,
  playTransmitEndChirp,
  playTransmitStartChirp,
  triggerHaptic,
  triggerIncomingVibrate,
  unlockAudio,
} from './lib/audio.ts';
import { disablePushAlerts } from './lib/push.ts';
import { useOnlineStatus } from './lib/useOnlineStatus.ts';
import { useRealtime } from './lib/useRealtime.ts';
import { useTheme } from './lib/useTheme.ts';
import { AccountModal } from './components/AccountModal.tsx';
import { AuthView } from './components/AuthView.tsx';
import { Avatar, AvatarBackdrop } from './components/Avatar.tsx';
import { EntryView } from './components/EntryView.tsx';
import { FriendDetailsModal } from './components/FriendDetailsModal.tsx';
import { PWAInstallButton } from './components/PWAInstallButton.tsx';
import { YapMark } from './components/YapMark.tsx';
import { TalkSwitch } from './components/TalkSwitch.tsx';
import { ThemeToggle } from './components/ThemeToggle.tsx';
import { VoiceCloud } from './components/VoiceCloud.tsx';

const MAX_LIVE_MS = 60_000;

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState<PublicUser | null>(null);
  const [contacts, setContacts] = useState<ContactSummary[]>([]);
  const [activePeerId, setActivePeerId] = useState<string | null>(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [friendDetailsOpen, setFriendDetailsOpen] = useState(false);
  const [authScreen, setAuthScreen] = useState<'entry' | 'signin' | 'signup'>('entry');

  const [pendingInviteCode, setPendingInviteCode] = useState<string | null>(null);
  const [pendingInvitePreview, setPendingInvitePreview] = useState<InvitePreviewResponse | null>(
    null
  );

  // Add friend by code in sidebar
  const [friendCodeInput, setFriendCodeInput] = useState('');
  const [addingFriend, setAddingFriend] = useState(false);
  const [addFriendError, setAddFriendError] = useState<string | null>(null);
  const [copiedMyCode, setCopiedMyCode] = useState(false);

  const [notice, setNotice] = useState<{ text: string; tone: 'info' | 'error' } | null>(null);

  // Live outgoing voice streaming state
  const [isRequestingMic, setIsRequestingMic] = useState(false);
  const [isLiveSending, setIsLiveSending] = useState(false);
  const [sendLevel, setSendLevel] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const streamerRef = useRef(new LiveAudioStreamer());
  const timerRef = useRef<number | null>(null);
  const maxTimerRef = useRef<number | null>(null);
  const liveStartedAtRef = useRef(0);
  const liveTargetRef = useRef<string | null>(null);
  const activePeerIdRef = useRef<string | null>(null);

  // Live incoming voice playback state
  const livePlayerRef = useRef(new LiveAudioPlayer());
  const [incomingLiveFrom, setIncomingLiveFrom] = useState<{
    userId: string;
    displayName: string;
    username: string;
  } | null>(null);
  const [incomingLevel, setIncomingLevel] = useState(0);
  const [speakerBlocked, setSpeakerBlocked] = useState(false);

  const isOnline = useOnlineStatus();

  useEffect(() => {
    activePeerIdRef.current = activePeerId;
  }, [activePeerId]);

  useEffect(() => {
    livePlayerRef.current.configure({
      onLevel: (lvl) => setIncomingLevel(lvl),
      onBlocked: (blocked) => setSpeakerBlocked(blocked),
    });
  }, []);

  const showNotice = useCallback((text: string, tone: 'info' | 'error' = 'info') => {
    setNotice({ text, tone });
    window.setTimeout(() => {
      setNotice((prev) => (prev?.text === text ? null : prev));
    }, 3800);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('invite')?.trim();
    if (code) {
      setPendingInviteCode(code);
      void previewInvite(code).then((preview) => {
        setPendingInvitePreview(preview);
      });
    }
  }, []);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const handleSwMessage = (event: MessageEvent) => {
      if (event.origin && event.origin !== window.location.origin) return;
      const data = event.data as { type?: string; userId?: string } | null;
      if (
        data?.type === 'yap:open-peer' &&
        typeof data.userId === 'string' &&
        data.userId.length > 0 &&
        data.userId.length <= 64
      ) {
        setActivePeerId(data.userId);
        void unlockAudio().then((ok) => {
          if (ok) setSpeakerBlocked(false);
        });
      }
    };
    navigator.serviceWorker.addEventListener('message', handleSwMessage);
    return () => {
      navigator.serviceWorker.removeEventListener('message', handleSwMessage);
    };
  }, []);

  const clearInviteUrlParam = useCallback(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.has('invite')) {
      url.searchParams.delete('invite');
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    }
  }, []);

  const loadContactsAndSelect = useCallback(async (preferredPeerId?: string) => {
    const list = await fetchContacts();
    setContacts(list);
    if (preferredPeerId) {
      setActivePeerId(preferredPeerId);
    }
  }, []);

  const consumePendingInvite = useCallback(
    async (codeToUse: string | null) => {
      if (!codeToUse) return undefined;
      try {
        const result = await acceptInvite(codeToUse);
        setPendingInviteCode(null);
        setPendingInvitePreview(null);
        clearInviteUrlParam();
        showNotice(
          result.alreadyConnected
            ? `Already friends with ${result.contact.displayName}.`
            : `Connected with ${result.contact.displayName}.`
        );
        return result.contact.id;
      } catch (err) {
        setPendingInviteCode(null);
        setPendingInvitePreview(null);
        clearInviteUrlParam();
        showNotice(err instanceof Error ? err.message : 'Invite code could not be used.', 'error');
        return undefined;
      }
    },
    [clearInviteUrlParam, showNotice]
  );

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const auth = await fetchMe();
        if (!active) return;
        if (auth) {
          setUser(auth.user);
          const params = new URLSearchParams(window.location.search);
          const urlInvite = params.get('invite')?.trim() || null;
          const urlPeer = params.get('peer')?.trim() || null;
          if (urlPeer) {
            const cleaned = new URL(window.location.href);
            cleaned.searchParams.delete('peer');
            window.history.replaceState({}, '', `${cleaned.pathname}${cleaned.search}${cleaned.hash}`);
          }
          const peerId = (await consumePendingInvite(urlInvite)) ?? urlPeer ?? undefined;
          await loadContactsAndSelect(peerId);
        }
      } catch {
        // Not signed in
      } finally {
        if (active) setBooting(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [consumePendingInvite, loadContactsAndSelect]);

  const handleServerEvent = useCallback((event: ServerEvent) => {
    if (event.type === 'init') {
      setUser(event.user);
      const onlineSet = new Set(event.onlineContactIds);
      const talkingSet = new Set(event.talkingContactIds);
      setContacts((prev) =>
        prev.map((c) => ({
          ...c,
          online: onlineSet.has(c.id),
          talking: talkingSet.has(c.id),
        }))
      );
      return;
    }

    if (event.type === 'presence') {
      setContacts((prev) =>
        prev.map((c) =>
          c.id === event.userId
            ? { ...c, online: event.online, talking: event.online ? c.talking : false }
            : c
        )
      );
      return;
    }

    if (event.type === 'live:start') {
      // Immediately surface WHO is speaking on the full-bleed display
      setIncomingLiveFrom({
        userId: event.fromUserId,
        displayName: event.fromDisplayName,
        username: event.fromUsername,
      });
      setContacts((prev) =>
        prev.map((c) => (c.id === event.fromUserId ? { ...c, talking: true } : c))
      );
      livePlayerRef.current.beginStream(event.sampleRate, event.codec ?? 'pcm');
      triggerIncomingVibrate();
      return;
    }

    if (event.type === 'live:end') {
      livePlayerRef.current.endStream();
      setIncomingLiveFrom((prev) => (prev?.userId === event.fromUserId ? null : prev));
      setContacts((prev) =>
        prev.map((c) => (c.id === event.fromUserId ? { ...c, talking: false } : c))
      );
      return;
    }

    if (event.type === 'contact:added') {
      setContacts((prev) => {
        if (prev.some((c) => c.id === event.contact.id)) return prev;
        return [event.contact, ...prev];
      });
      return;
    }

    if (event.type === 'contact:removed') {
      setContacts((prev) => prev.filter((c) => c.id !== event.contactId));
      if (activePeerIdRef.current === event.contactId) {
        setActivePeerId(null);
      }
      return;
    }

    if (event.type === 'contact:updated') {
      setContacts((prev) =>
        prev.map((c) =>
          c.id === event.contactId
            ? { ...c, displayName: event.displayName, avatar: event.avatar }
            : c
        )
      );
      return;
    }

    if (event.type === 'contact:muted') {
      setContacts((prev) =>
        prev.map((c) =>
          c.id === event.contactId ? { ...c, mutedUntil: event.mutedUntil } : c
        )
      );
    }
  }, []);

  const handleIncomingAudioChunk = useCallback((pcmBuffer: ArrayBuffer) => {
    livePlayerRef.current.pushChunk(pcmBuffer);
  }, []);

  const handleReconnect = useCallback(() => {
    void loadContactsAndSelect(activePeerIdRef.current ?? undefined);
  }, [loadContactsAndSelect]);

  const { startLive, sendAudioChunk, endLive } = useRealtime(
    Boolean(user),
    user?.id ?? null,
    handleServerEvent,
    handleIncomingAudioChunk,
    handleReconnect
  );

  const clearTimers = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (maxTimerRef.current !== null) {
      window.clearTimeout(maxTimerRef.current);
      maxTimerRef.current = null;
    }
  }, []);

  const handleReleaseHold = useCallback(() => {
    clearTimers();
    streamerRef.current.stop();
    const targetPeerId = liveTargetRef.current;
    liveTargetRef.current = null;
    setIsRequestingMic(false);
    setIsLiveSending(false);
    setSendLevel(0);
    setElapsedMs(0);
    if (targetPeerId) {
      endLive(targetPeerId);
      playTransmitEndChirp();
      triggerHaptic(12);
    }
  }, [clearTimers, endLive]);

  const handleStartHold = useCallback(async () => {
    const peerId = incomingLiveFrom?.userId ?? activePeerIdRef.current;
    if (!peerId || !user || isLiveSending || isRequestingMic) return;

    // Keep target aligned with the person currently shown on screen
    if (incomingLiveFrom?.userId && activePeerIdRef.current !== incomingLiveFrom.userId) {
      setActivePeerId(incomingLiveFrom.userId);
    }

    liveTargetRef.current = peerId;
    setIsRequestingMic(true);
    setElapsedMs(0);

    try {
      const sampleRate = await streamerRef.current.start((pcmBuffer, level) => {
        setSendLevel(level);
        sendAudioChunk(pcmBuffer);
      });

      if (liveTargetRef.current !== peerId) {
        streamerRef.current.stop();
        setIsRequestingMic(false);
        return;
      }

      const started = startLive(peerId, sampleRate, 'adpcm');
      if (!started) {
        streamerRef.current.stop();
        liveTargetRef.current = null;
        setIsRequestingMic(false);
        showNotice('Reconnecting — try again in a moment.', 'error');
        return;
      }

      liveStartedAtRef.current = Date.now();
      setIsRequestingMic(false);
      setIsLiveSending(true);
      playTransmitStartChirp();
      triggerHaptic(20);

      timerRef.current = window.setInterval(() => {
        setElapsedMs(Date.now() - liveStartedAtRef.current);
      }, 100);

      maxTimerRef.current = window.setTimeout(() => {
        handleReleaseHold();
      }, MAX_LIVE_MS);
    } catch (err) {
      liveTargetRef.current = null;
      streamerRef.current.stop();
      setIsRequestingMic(false);
      setIsLiveSending(false);
      const msg =
        err instanceof Error && err.name === 'NotAllowedError'
          ? 'Microphone permission was blocked. Allow microphone access to talk.'
          : err instanceof Error
            ? err.message
            : 'Unable to access microphone.';
      showNotice(msg, 'error');
    }
  }, [
    handleReleaseHold,
    incomingLiveFrom?.userId,
    isLiveSending,
    isRequestingMic,
    sendAudioChunk,
    showNotice,
    startLive,
    user,
  ]);

  useEffect(() => {
    const streamer = streamerRef.current;
    const player = livePlayerRef.current;
    return () => {
      clearTimers();
      streamer.stop();
      player.stopAll();
    };
  }, [clearTimers]);

  const handleAuthenticated = async (auth: AuthResponse) => {
    setUser(auth.user);
    const peerId = await consumePendingInvite(pendingInviteCode);
    await loadContactsAndSelect(peerId);
  };

  const handleLogout = async () => {
    handleReleaseHold();
    livePlayerRef.current.stopAll();
    await disablePushAlerts();
    await signOut();
    setUser(null);
    setAccountOpen(false);
    setFriendDetailsOpen(false);
    setMobileSidebarOpen(false);
    setContacts([]);
    setActivePeerId(null);
    setIncomingLiveFrom(null);
  };

  const handleAddFriendByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddFriendError(null);
    const trimmed = friendCodeInput.trim();
    if (!trimmed) return;
    setAddingFriend(true);
    try {
      const result = await acceptInvite(trimmed);
      setFriendCodeInput('');
      setContacts((prev) => {
        if (prev.some((c) => c.id === result.contact.id)) return prev;
        return [result.contact, ...prev];
      });
      setActivePeerId(result.contact.id);
      setMobileSidebarOpen(false);
      showNotice(
        result.alreadyConnected
          ? `Already friends with ${result.contact.displayName}.`
          : `Added ${result.contact.displayName}.`
      );
    } catch (err) {
      setAddFriendError(err instanceof Error ? err.message : 'Could not add friend.');
    } finally {
      setAddingFriend(false);
    }
  };

  const handleCopyMyCode = async () => {
    if (!user) return;
    try {
      await navigator.clipboard.writeText(user.inviteCode);
      setCopiedMyCode(true);
      window.setTimeout(() => setCopiedMyCode(false), 1600);
    } catch {
      setAccountOpen(true);
    }
  };

  const handleRemovePeer = async (peerId: string) => {
    await removeContact(peerId);
    showNotice('Friend removed.');
  };

  const handleMutePeer = async (peerId: string, hours: 1 | 2 | 12 | 24) => {
    const res = await muteContact(peerId, hours);
    setContacts((prev) =>
      prev.map((c) => (c.id === peerId ? { ...c, mutedUntil: res.mutedUntil } : c))
    );
    showNotice(`Muted for ${hours} hour${hours === 1 ? '' : 's'}.`);
  };

  const handleUnmutePeer = async (peerId: string) => {
    await unmuteContact(peerId);
    setContacts((prev) =>
      prev.map((c) => (c.id === peerId ? { ...c, mutedUntil: null } : c))
    );
    showNotice('Friend unmuted.');
  };

  // Whoever is actively speaking takes over the full-bleed display immediately!
  const displayedPeer = useMemo(() => {
    if (incomingLiveFrom) {
      const found = contacts.find((c) => c.id === incomingLiveFrom.userId);
      if (found) return found;
    }
    return contacts.find((c) => c.id === activePeerId) ?? null;
  }, [activePeerId, contacts, incomingLiveFrom]);

  const getLiveAnalyser = useCallback(() => livePlayerRef.current.getAnalyser(), []);

  const isDisplayedPeerSpeaking = Boolean(
    displayedPeer && incomingLiveFrom && incomingLiveFrom.userId === displayedPeer.id
  );

  if (booting) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-canvas text-muted">
        <Loader2 className="h-5 w-5 animate-spin" />
      </div>
    );
  }

  if (!user) {
    const showAuthForm = Boolean(pendingInvitePreview?.valid) || authScreen !== 'entry';
    return (
      <>
        {showAuthForm ? (
          <AuthView
            pendingInvite={pendingInvitePreview}
            onAuthenticated={handleAuthenticated}
            theme={theme}
            onToggleTheme={toggleTheme}
            initialMode={authScreen === 'signup' ? 'signup' : 'signin'}
            onBack={pendingInvitePreview?.valid ? undefined : () => setAuthScreen('entry')}
          />
        ) : (
          <EntryView
            theme={theme}
            onToggleTheme={toggleTheme}
            onSignIn={() => setAuthScreen('signin')}
            onStart={() => setAuthScreen('signup')}
          />
        )}
        {!isOnline && (
          <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg border border-rule bg-panel px-3 py-2 text-xs font-medium text-ink">
            <WifiOff className="h-3.5 w-3.5" />
            <span>Offline</span>
          </div>
        )}
      </>
    );
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-sidebar">
      {/* Top brand lockup — open breathing space, no divider line */}
      <div className="flex h-16 shrink-0 items-center justify-between px-5">
        <button
          type="button"
          onClick={() => {
            setActivePeerId(null);
            setMobileSidebarOpen(false);
          }}
          className="flex items-center gap-2 rounded-lg py-1 text-left transition-opacity hover:opacity-75"
        >
          <YapMark className="h-[22px] w-[22px]" />
          <span className="font-brand text-[19px] font-bold leading-none tracking-[-0.035em] text-ink">
            Yap
          </span>
        </button>
        <button
          type="button"
          onClick={() => setMobileSidebarOpen(false)}
          aria-label="Close sidebar"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-black/[0.06] hover:text-ink dark:hover:bg-white/[0.07] lg:hidden"
        >
          <X className="h-[18px] w-[18px] stroke-[1.75]" />
        </button>
      </div>

      {/* Add by code — concise label + recessed machined bar */}
      <form onSubmit={handleAddFriendByCode} className="shrink-0 px-4 pb-6">
        <label
          htmlFor="sidebar-add-code"
          className="mb-2 block px-1 text-[11px] font-medium tracking-[0.01em] text-muted"
        >
          Add by code
        </label>
        <div className="flex items-center gap-1.5 rounded-[12px] bg-black/[0.06] p-1 shadow-[inset_0_1px_2px_rgba(0,0,0,0.08)] dark:bg-black/[0.28] dark:shadow-[inset_0_1px_3px_rgba(0,0,0,0.5)]">
          <input
            id="sidebar-add-code"
            type="text"
            value={friendCodeInput}
            onChange={(e) => {
              setFriendCodeInput(e.target.value);
              if (addFriendError) setAddFriendError(null);
            }}
            placeholder="K7M9-P2XQ"
            className="h-9 min-w-0 flex-1 bg-transparent px-3 font-mono text-xs text-ink placeholder:text-muted/55 focus:outline-none"
          />
          <button
            type="submit"
            disabled={addingFriend || !friendCodeInput.trim()}
            className="flex h-9 shrink-0 items-center justify-center rounded-[9px] bg-cta px-3.5 text-xs font-semibold text-cta-ink transition-all hover:opacity-90 active:scale-[0.97] disabled:opacity-35"
          >
            {addingFriend ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Add'}
          </button>
        </div>
        {addFriendError && <p className="mt-2 px-1 text-xs text-air-dark">{addFriendError}</p>}
      </form>

      {/* Seamless single-color people list — zero horizontal lines, zero split tones */}
      <div className="flex flex-1 flex-col overflow-hidden">
        <div className="flex-1 overflow-y-auto px-3 pb-2">
          <p className="px-2.5 pb-2.5 text-[11px] font-medium tracking-[0.03em] text-muted/85">
            On dial
          </p>

          {contacts.length === 0 ? (
            <p className="px-2.5 py-4 text-xs leading-relaxed text-muted">
              No one here yet.
            </p>
          ) : (
            <ul className="space-y-1">
              {contacts.map((contact) => {
                const isSelected = displayedPeer?.id === contact.id;
                const isSpeaking = incomingLiveFrom?.userId === contact.id;

                return (
                  <li key={contact.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setActivePeerId(contact.id);
                        setMobileSidebarOpen(false);
                      }}
                      className={`flex min-h-[58px] w-full items-center gap-3 rounded-[14px] px-2.5 py-2 text-left transition-all ${
                        isSelected
                          ? 'bg-panel text-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_2px_8px_rgba(0,0,0,0.06)] dark:bg-[#24231F] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.07),0_4px_12px_rgba(0,0,0,0.3)]'
                          : 'text-ink hover:bg-black/[0.04] dark:hover:bg-white/[0.04]'
                      }`}
                    >
                      <Avatar avatar={contact.avatar} name={contact.displayName} size={40} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <p className="truncate text-sm font-medium leading-tight">
                            {contact.displayName}
                          </p>
                          {Boolean(contact.mutedUntil && contact.mutedUntil > Date.now()) && (
                            <VolumeX
                              aria-label="Muted"
                              className="h-3.5 w-3.5 shrink-0 text-muted/75"
                            />
                          )}
                        </div>
                        {isSpeaking && (
                          <p className="mt-0.5 text-xs font-semibold text-[#2e9e68] dark:text-[#6ee09e]">
                            Speaking now
                          </p>
                        )}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Floating detached profile island dock */}
        <div className="shrink-0 space-y-2 p-3">
          <PWAInstallButton />
          <div className="flex items-center gap-2 rounded-[16px] bg-panel/85 p-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.75),0_6px_18px_rgba(0,0,0,0.06)] dark:bg-[#22211D] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_10px_24px_rgba(0,0,0,0.36)]">
            <button
              type="button"
              onClick={() => setAccountOpen(true)}
              className="flex min-w-0 flex-1 items-center gap-2.5 rounded-[12px] p-1 text-left transition-opacity hover:opacity-80"
            >
              <Avatar avatar={user.avatar} name={user.displayName} size={36} />
              <p className="truncate text-sm font-medium leading-tight text-ink">
                {user.displayName}
              </p>
            </button>

            <button
              type="button"
              onClick={() => setAccountOpen(true)}
              aria-label="Profile and code"
              title="Profile & code"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] text-muted transition-colors hover:bg-subtle hover:text-ink dark:hover:bg-white/[0.07]"
            >
              <Settings className="h-4 w-4 stroke-[1.8]" />
            </button>

            <button
              type="button"
              onClick={() => void handleLogout()}
              aria-label="Sign out"
              title="Sign out"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] text-muted transition-colors hover:bg-subtle hover:text-ink dark:hover:bg-white/[0.07]"
            >
              <LogOut className="h-4 w-4 stroke-[1.8]" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div
      className="flex h-dvh w-full overflow-hidden bg-canvas text-ink"
      onPointerDown={() => {
        void unlockAudio();
      }}
    >
      {/* Persistent Desktop Sidebar */}
      <aside className="hidden h-full w-72 shrink-0 border-r border-rule lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 z-40 flex bg-black/60 backdrop-blur-[2px] lg:hidden"
          onClick={() => setMobileSidebarOpen(false)}
        >
          <aside
            className="h-full w-80 max-w-[85vw] border-r border-rule"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Full-Bleed Avatar Walkie-Talkie Display */}
      <main className="relative h-full min-w-0 flex-1 overflow-hidden">
        {displayedPeer ? (
          <>
            {/* Full-canvas edge-to-edge friend avatar */}
            <div className="absolute inset-0">
              <AvatarBackdrop
                avatar={displayedPeer.avatar}
                name={displayedPeer.displayName}
              />
              {/* Organic cloudy voice frequency visualizer when someone is speaking */}
              <VoiceCloud
                active={isDisplayedPeerSpeaking}
                level={incomingLevel}
                tintHex={displayedPeer.avatar.bgColor}
                getAnalyser={getLiveAnalyser}
              />
              {/* Measured contrast scrims at top and bottom so text/buttons always stay crisp */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 z-[6] h-36 bg-gradient-to-b from-black/60 via-black/25 to-transparent"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 z-[6] h-56 bg-gradient-to-t from-black/75 via-black/35 to-transparent"
              />
            </div>

            {/* Top Floating Bar with Speaker Identification */}
            <header className="relative z-10 flex h-16 items-center justify-between px-4 sm:px-6">
              <div className="flex min-w-0 items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMobileSidebarOpen(true)}
                  aria-label="Open friends sidebar"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-black/30 text-white/90 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_2px_10px_rgba(0,0,0,0.22)] transition-all hover:bg-black/45 hover:text-white active:scale-[0.96] lg:hidden"
                >
                  <Menu className="h-[18px] w-[18px] stroke-[1.75]" />
                </button>
                <div className="min-w-0">
                  <h1 className="truncate text-lg font-semibold leading-tight text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.65)] sm:text-xl">
                    {isDisplayedPeerSpeaking
                      ? `${displayedPeer.displayName} is speaking`
                      : displayedPeer.displayName}
                  </h1>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <ThemeToggle theme={theme} onToggle={toggleTheme} variant="glass" />
                <button
                  type="button"
                  onClick={() => setFriendDetailsOpen(true)}
                  aria-label="Friend details"
                  className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-black/30 text-white/90 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_2px_10px_rgba(0,0,0,0.22)] transition-all hover:bg-black/45 hover:text-white active:scale-[0.96]"
                >
                  <MoreHorizontal className="h-[18px] w-[18px] stroke-[1.75]" />
                </button>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="hidden h-10 items-center gap-1.5 rounded-[10px] bg-black/30 px-3.5 text-xs font-medium text-white/90 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_2px_10px_rgba(0,0,0,0.22)] transition-all hover:bg-black/45 hover:text-white active:scale-[0.96] sm:inline-flex"
                >
                  <LogOut className="h-3.5 w-3.5 stroke-[1.75]" />
                  <span>Sign out</span>
                </button>
              </div>
            </header>

            {/* Browser speaker unlock banner */}
            {speakerBlocked && (
              <div className="relative z-10 flex justify-center px-4">
                <button
                  type="button"
                  onClick={() => {
                    void unlockAudio().then((ok) => {
                      if (ok) setSpeakerBlocked(false);
                    });
                  }}
                  className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-full bg-black/75 px-4 text-xs font-medium text-white backdrop-blur-sm"
                >
                  <Volume2 className="h-4 w-4" />
                  <span>Tap once to turn on live speaker audio</span>
                </button>
              </div>
            )}

            {/* Circular Black-and-White Hold-to-Talk Button (always visible bottom center) */}
            <div className="absolute inset-x-0 bottom-0 z-10 flex justify-center pb-[max(2rem,env(safe-area-inset-bottom))]">
              <TalkSwitch
                disabled={!isOnline}
                isLiveSending={isLiveSending}
                isRequestingMic={isRequestingMic}
                sendLevel={sendLevel}
                elapsedMs={elapsedMs}
                peerName={displayedPeer.displayName}
                onStartHold={() => void handleStartHold()}
                onReleaseHold={handleReleaseHold}
              />
            </div>
          </>
        ) : (
          /* Minimalist Home Screen when no friend is selected */
          <>
            <div className="absolute inset-0 bg-canvas" />

            <header className="relative z-10 flex h-14 items-center justify-between bg-canvas/70 px-4 backdrop-blur-md sm:px-6">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setMobileSidebarOpen(true)}
                  aria-label="Open friends sidebar"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] text-muted transition-colors hover:bg-black/[0.06] hover:text-ink active:scale-[0.96] dark:hover:bg-white/[0.08] lg:hidden"
                >
                  <Menu className="h-[19px] w-[19px] stroke-[1.75]" />
                </button>
                <div className="flex items-center gap-2">
                  <YapMark className="h-[22px] w-[22px]" />
                  <span className="font-brand text-[19px] font-bold leading-none tracking-[-0.035em] text-ink">
                    Yap
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <ThemeToggle theme={theme} onToggle={toggleTheme} variant="header" />
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="hidden h-9 items-center gap-1.5 rounded-[10px] bg-gradient-to-b from-white to-[#F2F2EE] px-3.5 text-xs font-medium tracking-[-0.01em] text-ink backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_0_0_1px_rgba(20,21,23,0.08),0_1px_2px_rgba(20,21,23,0.06),0_6px_16px_rgba(20,21,23,0.07)] transition-all hover:to-[#E9E9E3] active:scale-[0.97] dark:from-white/[0.12] dark:to-white/[0.045] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.18),inset_0_0_0_1px_rgba(255,255,255,0.09),0_6px_16px_rgba(0,0,0,0.45)] dark:hover:from-white/[0.17] dark:hover:to-white/[0.07] sm:inline-flex"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign out</span>
                </button>
              </div>
            </header>

            <div className="relative z-10 flex h-[calc(100%-3.5rem)] flex-col items-center justify-center px-6 text-center">
              <Avatar avatar={user.avatar} name={user.displayName} size={108} className="border border-rule" />
              <h1 className="mt-6 max-w-md text-3xl font-semibold tracking-tight text-ink sm:text-4xl text-balance">
                Just hold and talk.
              </h1>
              <p className="mt-2.5 max-w-sm text-sm leading-relaxed text-muted">
                Pick a friend from the list and speak live. Nothing is saved or replayed.
              </p>

              <div className="mt-7 flex w-full max-w-[276px] flex-col items-center gap-3.5">
                <p className="font-mono text-2xl font-medium tracking-[0.14em] text-ink">
                  {user.inviteCode}
                </p>
                <div className="flex w-full gap-2.5">
                  <button
                    type="button"
                    onClick={() => void handleCopyMyCode()}
                    className="flex h-11 flex-1 items-center justify-center gap-2 rounded-[12px] bg-gradient-to-b from-[#232428] to-[#111214] px-5 text-sm font-semibold tracking-[-0.01em] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_2px_4px_rgba(0,0,0,0.16),0_8px_20px_rgba(0,0,0,0.18)] transition-all hover:from-[#2C2E33] hover:to-[#16171A] active:scale-[0.98] dark:from-[#FAF9F5] dark:to-[#E2E0D8] dark:text-[#141517] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_2px_4px_rgba(0,0,0,0.35),0_10px_24px_rgba(0,0,0,0.48)] dark:hover:from-white dark:hover:to-[#EAE8E1]"
                  >
                    {copiedMyCode ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    <span>{copiedMyCode ? 'Copied' : 'Copy code'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobileSidebarOpen(true)}
                    className="flex h-11 items-center justify-center rounded-[12px] bg-gradient-to-b from-white to-[#F0F0EC] px-5 text-sm font-medium tracking-[-0.01em] text-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_0_0_1px_rgba(20,21,23,0.09),0_2px_6px_rgba(20,21,23,0.07),0_8px_18px_rgba(20,21,23,0.06)] transition-all hover:to-[#E7E7E1] active:scale-[0.98] dark:from-white/[0.1] dark:to-white/[0.035] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.16),inset_0_0_0_1px_rgba(255,255,255,0.08),0_8px_20px_rgba(0,0,0,0.45)] dark:hover:from-white/[0.15] dark:hover:to-white/[0.06] lg:hidden"
                  >
                    Friends
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
      </main>

      <AccountModal
        user={user}
        open={accountOpen}
        onClose={() => setAccountOpen(false)}
        onUserUpdated={(updated) => setUser(updated)}
        onSignOut={() => void handleLogout()}
      />

      <FriendDetailsModal
        contact={displayedPeer}
        open={friendDetailsOpen}
        onClose={() => setFriendDetailsOpen(false)}
        onRemove={handleRemovePeer}
        onMute={handleMutePeer}
        onUnmute={handleUnmutePeer}
      />

      {notice && (
        <div
          role={notice.tone === 'error' ? 'alert' : 'status'}
          className={`fixed left-1/2 top-20 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 rounded-lg border px-4 py-2 text-center text-xs font-medium ${
            notice.tone === 'error'
              ? 'border-air/40 bg-panel text-air-dark'
              : 'border-rule bg-cta text-cta-ink'
          }`}
        >
          {notice.text}
        </div>
      )}

      {!isOnline && (
        <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg border border-white/15 bg-black/80 px-3 py-2 text-xs font-medium text-white backdrop-blur-sm">
          <WifiOff className="h-3.5 w-3.5" />
          <span>Offline</span>
        </div>
      )}
    </div>
  );
}
