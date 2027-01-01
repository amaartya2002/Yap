import type {
  AuthResponse,
  ContactSummary,
  InvitePreviewResponse,
  PublicUser,
  PushSubscriptionPayload,
  UserAvatar,
} from '../../shared/types.ts';

import { getNativeSession, syncNativeSession } from './nativeBridge.ts';

let memoryToken: string | null = null;

export function setSessionToken(token: string | null) {
  memoryToken = token;
  syncNativeSession(token);
}

export function getSessionToken(): string | null {
  return memoryToken;
}

function buildHeaders(extra?: Record<string, string>): Headers {
  const headers = new Headers(extra);
  headers.set('X-Requested-With', 'TapTalk');
  if (memoryToken) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }
  return headers;
}

async function parseError(res: Response): Promise<string> {
  try {
    const data = (await res.json()) as { error?: string };
    if (data.error) return data.error;
  } catch {
    // ignore JSON error
  }
  return `Request failed (${res.status})`;
}

export async function fetchMe(): Promise<AuthResponse | null> {
  if (!memoryToken) {
    const saved = getNativeSession();
    if (saved) memoryToken = saved;
  }
  const res = await fetch('/api/auth/me', {
    method: 'GET',
    headers: buildHeaders(),
    credentials: 'same-origin',
  });
  if (res.status === 401) {
    if (memoryToken) {
      setSessionToken(null);
    }
    return null;
  }
  if (!res.ok) throw new Error(await parseError(res));
  const data = (await res.json()) as AuthResponse;
  setSessionToken(data.token);
  return data;
}

export async function signUp(
  username: string,
  password: string,
  displayName?: string,
  avatar?: UserAvatar
): Promise<AuthResponse> {
  const res = await fetch('/api/auth/signup', {
    method: 'POST',
    headers: buildHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'same-origin',
    body: JSON.stringify({ username, password, displayName, avatar }),
  });
  if (!res.ok) throw new Error(await parseError(res));
  const data = (await res.json()) as AuthResponse;
  setSessionToken(data.token);
  return data;
}

export async function signIn(username: string, password: string): Promise<AuthResponse> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: buildHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'same-origin',
    body: JSON.stringify({ username, password }),
  });
  if (!res.ok) throw new Error(await parseError(res));
  const data = (await res.json()) as AuthResponse;
  setSessionToken(data.token);
  return data;
}

export async function signOut(): Promise<void> {
  try {
    await fetch('/api/auth/logout', {
      method: 'POST',
      headers: buildHeaders(),
      credentials: 'same-origin',
    });
  } finally {
    setSessionToken(null);
  }
}

export async function updateProfile(payload: {
  displayName?: string;
  avatar?: UserAvatar;
}): Promise<PublicUser> {
  const res = await fetch('/api/account/profile', {
    method: 'PATCH',
    headers: buildHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'same-origin',
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await parseError(res));
  const data = (await res.json()) as { user: PublicUser };
  return data.user;
}

export async function changePassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const res = await fetch('/api/account/password', {
    method: 'POST',
    headers: buildHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'same-origin',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  if (!res.ok) throw new Error(await parseError(res));
}

export async function regenerateInviteCode(): Promise<PublicUser> {
  const res = await fetch('/api/account/regenerate-code', {
    method: 'POST',
    headers: buildHeaders(),
    credentials: 'same-origin',
  });
  if (!res.ok) throw new Error(await parseError(res));
  const data = (await res.json()) as { user: PublicUser };
  return data.user;
}

export async function previewInvite(code: string): Promise<InvitePreviewResponse> {
  const res = await fetch(`/api/invite/preview?code=${encodeURIComponent(code)}`, {
    method: 'GET',
    headers: buildHeaders(),
    credentials: 'same-origin',
  });
  if (!res.ok) return { valid: false };
  return (await res.json()) as InvitePreviewResponse;
}

export async function acceptInvite(
  code: string
): Promise<{ contact: ContactSummary; alreadyConnected: boolean }> {
  const res = await fetch('/api/invite/accept', {
    method: 'POST',
    headers: buildHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'same-origin',
    body: JSON.stringify({ code }),
  });
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()) as { contact: ContactSummary; alreadyConnected: boolean };
}

export async function fetchContacts(): Promise<ContactSummary[]> {
  const res = await fetch('/api/contacts', {
    method: 'GET',
    headers: buildHeaders(),
    credentials: 'same-origin',
  });
  if (!res.ok) throw new Error(await parseError(res));
  const data = (await res.json()) as { contacts: ContactSummary[] };
  return data.contacts;
}

export async function removeContact(contactId: string): Promise<void> {
  const res = await fetch(`/api/contacts/${encodeURIComponent(contactId)}`, {
    method: 'DELETE',
    headers: buildHeaders(),
    credentials: 'same-origin',
  });
  if (!res.ok) throw new Error(await parseError(res));
}

export async function muteContact(
  contactId: string,
  durationHours: 1 | 2 | 12 | 24
): Promise<{ contactId: string; mutedUntil: number }> {
  const res = await fetch(`/api/contacts/${encodeURIComponent(contactId)}/mute`, {
    method: 'POST',
    headers: buildHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'same-origin',
    body: JSON.stringify({ durationHours }),
  });
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()) as { contactId: string; mutedUntil: number };
}

export async function unmuteContact(contactId: string): Promise<void> {
  const res = await fetch(`/api/contacts/${encodeURIComponent(contactId)}/mute`, {
    method: 'DELETE',
    headers: buildHeaders(),
    credentials: 'same-origin',
  });
  if (!res.ok) throw new Error(await parseError(res));
}

export async function fetchPushPublicKey(): Promise<string> {
  const res = await fetch('/api/push/public-key', {
    method: 'GET',
    headers: buildHeaders(),
    credentials: 'same-origin',
  });
  if (!res.ok) throw new Error(await parseError(res));
  const data = (await res.json()) as { publicKey: string };
  return data.publicKey;
}

export async function savePushSubscription(sub: PushSubscriptionPayload): Promise<void> {
  const res = await fetch('/api/push/subscribe', {
    method: 'POST',
    headers: buildHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'same-origin',
    body: JSON.stringify(sub),
  });
  if (!res.ok) throw new Error(await parseError(res));
}

export async function removePushSubscription(endpoint: string): Promise<void> {
  const res = await fetch('/api/push/unsubscribe', {
    method: 'DELETE',
    headers: buildHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'same-origin',
    body: JSON.stringify({ endpoint }),
  });
  if (!res.ok) throw new Error(await parseError(res));
}

