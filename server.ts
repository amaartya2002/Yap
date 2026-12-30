import crypto from 'crypto';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import express, { type Request, type Response, type NextFunction } from 'express';
import * as webpush from 'web-push';
import { WebSocketServer, WebSocket, type RawData } from 'ws';
import type {
  ClientSocketEvent,
  ContactSummary,
  PublicUser,
  PushSubscriptionPayload,
  ServerEvent,
  UserAvatar,
} from './shared/types.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const SESSION_COOKIE_NAME = 'taptalk_session';
const SESSION_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
const DEFAULT_SAMPLE_RATE = 16_000;
const USERNAME_PATTERN = /^[a-z0-9_]{3,20}$/;
const INVITE_CODE_PATTERN = /^[A-Z0-9]{6,12}$/;
const INVITE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_CUSTOM_AVATAR_LEN = 90_000; // matches optimized 256x256 JPEG avatar cap
const MAX_PUSH_SUBS_PER_USER = 10;
const ALLOWED_PUSH_HOST_SUFFIXES = [
  '.googleapis.com',
  '.push.services.mozilla.com',
  '.push.apple.com',
  '.notify.windows.com',
  '.push.opera.com',
  '.push.brave.com',
  '.samsungcloud.com',
  '.smp.samsung.com',
];

const AVATAR_PRESETS = [
  'maya',
  'alex',
  'chloe',
  'ben',
  'zoe',
  'leo',
  'nina',
  'sam',
  'fox',
  'cat',
  'bear',
  'owl',
];

const AVATAR_BG_COLORS = [
  '#FFE3A3',
  '#CBE8FF',
  '#FFD0D6',
  '#C9F2D9',
  '#E0D4FF',
  '#FFDAB9',
  '#D2F1F0',
  '#F5E1FD',
  '#E6F0C2',
  '#FFE4CC',
];

function randomAvatar(): UserAvatar {
  const presetId = AVATAR_PRESETS[crypto.randomInt(AVATAR_PRESETS.length)];
  const bgColor = AVATAR_BG_COLORS[crypto.randomInt(AVATAR_BG_COLORS.length)];
  return { presetId, bgColor, customImageUrl: null };
}

function sanitizeAvatar(input: unknown, fallback?: UserAvatar): UserAvatar {
  const base = fallback ?? randomAvatar();
  if (!input || typeof input !== 'object') return base;
  const obj = input as Partial<UserAvatar>;

  const presetId =
    typeof obj.presetId === 'string' && AVATAR_PRESETS.includes(obj.presetId)
      ? obj.presetId
      : base.presetId;

  const bgColor =
    typeof obj.bgColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(obj.bgColor)
      ? obj.bgColor.toUpperCase()
      : base.bgColor;

  let customImageUrl: string | null = null;
  if (typeof obj.customImageUrl === 'string' && obj.customImageUrl.length > 0) {
    const validMime = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(
      obj.customImageUrl
    );
    if (validMime && obj.customImageUrl.length <= MAX_CUSTOM_AVATAR_LEN) {
      customImageUrl = obj.customImageUrl;
    }
  }

  return { presetId, bgColor, customImageUrl };
}

// --- Storage setup ---
const DATA_DIR = path.resolve(__dirname, 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');
const VAPID_PATH = path.resolve(DATA_DIR, 'vapid.json');
fs.mkdirSync(DATA_DIR, { recursive: true });

interface VapidKeys {
  publicKey: string;
  privateKey: string;
  subject: string;
}

function loadOrCreateVapidKeys(): VapidKeys {
  const envPublic = process.env.VAPID_PUBLIC_KEY?.trim();
  const envPrivate = process.env.VAPID_PRIVATE_KEY?.trim();
  const envSubject =
    process.env.VAPID_SUBJECT?.trim() ||
    process.env.APP_URL?.trim() ||
    'https://yapwithfriends.ai.studio';
  if (envPublic && envPrivate) {
    return { publicKey: envPublic, privateKey: envPrivate, subject: envSubject };
  }
  try {
    if (fs.existsSync(VAPID_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(VAPID_PATH, 'utf8')) as Partial<VapidKeys>;
      if (parsed.publicKey && parsed.privateKey) {
        return {
          publicKey: parsed.publicKey,
          privateKey: parsed.privateKey,
          subject: parsed.subject || envSubject,
        };
      }
    }
  } catch (err) {
    console.error('Failed to read vapid.json, regenerating:', err);
  }
  const generated = webpush.generateVAPIDKeys();
  const keys: VapidKeys = {
    publicKey: generated.publicKey,
    privateKey: generated.privateKey,
    subject: envSubject,
  };
  try {
    fs.writeFileSync(VAPID_PATH, JSON.stringify(keys, null, 2), { encoding: 'utf8', mode: 0o600 });
  } catch (err) {
    console.error('Failed to save vapid.json:', err);
  }
  return keys;
}

const vapidKeys = loadOrCreateVapidKeys();
webpush.setVapidDetails(vapidKeys.subject, vapidKeys.publicKey, vapidKeys.privateKey);

interface StoredUser {
  id: string;
  username: string;
  displayName?: string;
  passwordSalt: string;
  passwordHash: string;
  inviteCode: string;
  avatar?: UserAvatar;
  createdAt: number;
}

interface StoredSession {
  tokenHash: string;
  userId: string;
  createdAt: number;
  expiresAt: number;
}

interface StoredContactEdge {
  pairKey: string;
  userAId: string;
  userBId: string;
  createdAt: number;
}

interface StoredPushSubscription {
  userId: string;
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  createdAt: number;
}

interface StoredMute {
  userId: string;
  mutedUserId: string;
  mutedUntil: number;
}

interface StoreData {
  users: StoredUser[];
  sessions: StoredSession[];
  contacts: StoredContactEdge[];
  pushSubscriptions: StoredPushSubscription[];
  mutes: StoredMute[];
}

function loadStore(): StoreData {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<StoreData>;
      return {
        users: Array.isArray(parsed.users) ? parsed.users : [],
        sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
        contacts: Array.isArray(parsed.contacts) ? parsed.contacts : [],
        pushSubscriptions: Array.isArray(parsed.pushSubscriptions) ? parsed.pushSubscriptions : [],
        mutes: Array.isArray(parsed.mutes) ? parsed.mutes : [],
      };
    }
  } catch (err) {
    console.error('Failed to read store.json, starting fresh:', err);
  }
  return { users: [], sessions: [], contacts: [], pushSubscriptions: [], mutes: [] };
}

const store: StoreData = loadStore();

function saveStore() {
  const tmpPath = `${STORE_PATH}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpPath, STORE_PATH);
}

function ensureUserAvatar(user: StoredUser): UserAvatar {
  if (user.avatar && user.avatar.presetId && user.avatar.bgColor) {
    return {
      presetId: user.avatar.presetId,
      bgColor: user.avatar.bgColor,
      customImageUrl: user.avatar.customImageUrl ?? null,
    };
  }
  // Deterministic fallback for older accounts created before avatars existed
  const hash = crypto.createHash('sha256').update(user.id).digest();
  const avatar: UserAvatar = {
    presetId: AVATAR_PRESETS[hash[0] % AVATAR_PRESETS.length],
    bgColor: AVATAR_BG_COLORS[hash[1] % AVATAR_BG_COLORS.length],
    customImageUrl: null,
  };
  user.avatar = avatar;
  return avatar;
}

function pairKeyFor(a: string, b: string): string {
  return a < b ? `${a}::${b}` : `${b}::${a}`;
}

function normalizeInviteCode(input: unknown): string {
  if (typeof input !== 'string') return '';
  let raw = input.trim();
  try {
    if (raw.includes('invite=')) {
      const url = new URL(raw, 'http://localhost');
      const fromUrl = url.searchParams.get('invite');
      if (fromUrl) raw = fromUrl;
    }
  } catch {
    // ignore URL parse error
  }
  return raw.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
}

function formatInviteCode(code: string): string {
  const clean = code.replace(/[^A-Z0-9]/g, '');
  if (clean.length === 8) {
    return `${clean.slice(0, 4)}-${clean.slice(4)}`;
  }
  return clean;
}

function toPublicUser(user: StoredUser): PublicUser {
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName || user.username,
    inviteCode: formatInviteCode(user.inviteCode),
    avatar: ensureUserAvatar(user),
    createdAt: user.createdAt,
  };
}

function normalizeUsername(input: unknown): string {
  return typeof input === 'string' ? input.trim().toLowerCase().replace(/^@/, '') : '';
}

function normalizeDisplayName(input: unknown, fallback: string): string {
  if (typeof input !== 'string') return fallback;
  const cleaned = input.trim().replace(/\s+/g, ' ').slice(0, 32);
  return cleaned.length >= 1 ? cleaned : fallback;
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function verifyPassword(password: string, salt: string, expectedHashHex: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHashHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function generateInviteCode(): string {
  const existing = new Set(store.users.map((u) => u.inviteCode.replace(/-/g, '')));
  for (let attempt = 0; attempt < 30; attempt++) {
    let code = '';
    const bytes = crypto.randomBytes(8);
    for (let i = 0; i < 8; i++) {
      code += INVITE_ALPHABET[bytes[i] % INVITE_ALPHABET.length];
    }
    if (!existing.has(code)) return code;
  }
  return crypto.randomBytes(4).toString('hex').toUpperCase();
}

function cleanupExpiredSessions() {
  const now = Date.now();
  const before = store.sessions.length;
  store.sessions = store.sessions.filter((s) => s.expiresAt > now);
  if (store.sessions.length !== before) {
    saveStore();
  }
}

cleanupExpiredSessions();

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

function extractToken(req: http.IncomingMessage): { token: string | null; viaCookie: boolean } {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return { token, viaCookie: false };
  }
  const cookies = parseCookies(req.headers.cookie);
  if (cookies[SESSION_COOKIE_NAME]) {
    return { token: cookies[SESSION_COOKIE_NAME], viaCookie: true };
  }
  return { token: null, viaCookie: false };
}

function findUserByToken(token: string | null): StoredUser | null {
  if (!token) return null;
  const now = Date.now();
  const tokenHash = hashToken(token);
  const session = store.sessions.find((s) => s.tokenHash === tokenHash && s.expiresAt > now);
  if (!session) return null;
  return store.users.find((u) => u.id === session.userId) ?? null;
}

function createSessionForUser(userId: string): string {
  const token = crypto.randomBytes(32).toString('hex');
  const now = Date.now();
  store.sessions.push({
    tokenHash: hashToken(token),
    userId,
    createdAt: now,
    expiresAt: now + SESSION_MAX_AGE_MS,
  });
  saveStore();
  return token;
}

function isHttpsRequest(req: Request): boolean {
  if (req.secure) return true;
  const proto = req.headers['x-forwarded-proto'];
  if (typeof proto === 'string') {
    return proto.split(',')[0].trim() === 'https';
  }
  return false;
}

function setSessionCookie(req: Request, res: Response, token: string) {
  const maxAgeSec = Math.floor(SESSION_MAX_AGE_MS / 1000);
  const encoded = encodeURIComponent(token);
  if (isHttpsRequest(req)) {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=${encoded}; Path=/; Max-Age=${maxAgeSec}; HttpOnly; Secure; SameSite=None; Partitioned`
    );
  } else {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=${encoded}; Path=/; Max-Age=${maxAgeSec}; HttpOnly; SameSite=Lax`
    );
  }
}

function clearSessionCookie(req: Request, res: Response) {
  if (isHttpsRequest(req)) {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`
    );
  } else {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`
    );
  }
}

function areContacts(userAId: string, userBId: string): boolean {
  const key = pairKeyFor(userAId, userBId);
  return store.contacts.some((c) => c.pairKey === key);
}

function getContactIdsForUser(userId: string): string[] {
  const ids: string[] = [];
  for (const edge of store.contacts) {
    if (edge.userAId === userId) ids.push(edge.userBId);
    else if (edge.userBId === userId) ids.push(edge.userAId);
  }
  return ids;
}

const rateLimitBuckets = new Map<string, { count: number; resetAt: number }>();
function checkRateLimit(key: string, maxRequests: number, windowMs = 60_000): boolean {
  const now = Date.now();
  if (rateLimitBuckets.size > 5_000) {
    for (const [k, v] of rateLimitBuckets) {
      if (v.resetAt <= now) rateLimitBuckets.delete(k);
    }
  }
  const entry = rateLimitBuckets.get(key);
  if (!entry || entry.resetAt <= now) {
    rateLimitBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  entry.count += 1;
  return entry.count <= maxRequests;
}

function checkAuthRateLimit(ip: string): boolean {
  return checkRateLimit(`auth:${ip}`, 30, 60_000);
}

function isOriginMatchingHost(req: http.IncomingMessage): boolean {
  const origin = req.headers.origin;
  if (typeof origin !== 'string' || !origin) return true;
  const hostHeader = (req.headers['x-forwarded-host'] || req.headers.host || '') as string;
  const expectedHost = hostHeader.split(',')[0].trim().toLowerCase();
  if (!expectedHost) return false;
  try {
    return new URL(origin).host.toLowerCase() === expectedHost;
  } catch {
    return false;
  }
}

// --- Real-time ephemeral WebSocket relay ---
interface LiveStreamSession {
  streamId: string;
  senderId: string;
  recipientId: string;
  sampleRate: number;
}

interface SocketClient {
  ws: WebSocket;
  userId: string;
  isAlive: boolean;
  isHidden: boolean;
  activeStream: LiveStreamSession | null;
  streamWindowStart: number;
  streamCountInWindow: number;
}

const userSockets = new Map<string, Set<SocketClient>>();
const activeTalking = new Map<string, Set<string>>();
const pushCooldowns = new Map<string, number>();

function sendJson(ws: WebSocket, event: ServerEvent) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(event));
  }
}

function broadcastToUser(userId: string, event: ServerEvent) {
  const clients = userSockets.get(userId);
  if (!clients) return;
  for (const client of clients) {
    sendJson(client.ws, event);
  }
}

function broadcastBinaryToUser(userId: string, payload: Buffer) {
  const clients = userSockets.get(userId);
  if (!clients) return;
  for (const client of clients) {
    if (client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(payload, { binary: true });
    }
  }
}

function isUserOnline(userId: string): boolean {
  const clients = userSockets.get(userId);
  return Boolean(clients && clients.size > 0);
}

function hasForegroundSocket(userId: string): boolean {
  const clients = userSockets.get(userId);
  if (!clients) return false;
  for (const client of clients) {
    if (client.ws.readyState === WebSocket.OPEN && !client.isHidden) {
      return true;
    }
  }
  return false;
}

function isAllowedPushHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host === '[::1]' ||
    host === '169.254.169.254' ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
    /^127\./.test(host) ||
    /^0\./.test(host)
  ) {
    return false;
  }
  return ALLOWED_PUSH_HOST_SUFFIXES.some(
    (suffix) => host === suffix.slice(1) || host.endsWith(suffix)
  );
}

function validatePushSubscription(input: unknown): PushSubscriptionPayload | null {
  if (!input || typeof input !== 'object') return null;
  const obj = input as Partial<PushSubscriptionPayload>;
  if (typeof obj.endpoint !== 'string' || obj.endpoint.length < 16 || obj.endpoint.length > 2048) {
    return null;
  }
  try {
    const parsedUrl = new URL(obj.endpoint);
    if (parsedUrl.protocol !== 'https:') return null;
    if (!isAllowedPushHost(parsedUrl.hostname)) return null;
  } catch {
    return null;
  }
  if (!obj.keys || typeof obj.keys !== 'object') return null;
  const { p256dh, auth } = obj.keys;
  if (typeof p256dh !== 'string' || p256dh.length < 16 || p256dh.length > 512) return null;
  if (typeof auth !== 'string' || auth.length < 8 || auth.length > 256) return null;
  return { endpoint: obj.endpoint, keys: { p256dh, auth } };
}

async function sendLivePushAlert(sender: StoredUser | undefined, recipientId: string) {
  const subs = store.pushSubscriptions.filter((s) => s.userId === recipientId);
  if (subs.length === 0) return;

  const senderId = sender?.id ?? '';
  const cooldownKey = `${senderId}::${recipientId}`;
  const now = Date.now();
  if (pushCooldowns.size > 5_000) {
    for (const [k, ts] of pushCooldowns) {
      if (now - ts > 60_000) pushCooldowns.delete(k);
    }
  }
  const lastSent = pushCooldowns.get(cooldownKey) ?? 0;
  if (now - lastSent < 8_000) return;
  pushCooldowns.set(cooldownKey, now);

  const senderName = sender?.displayName || sender?.username || 'A friend';
  const payload = JSON.stringify({
    title: `${senderName} is speaking`,
    body: 'Tap to listen live on Yap.',
    fromUserId: senderId,
    tag: `yap-live-${senderId || 'peer'}`,
  });

  const staleEndpoints = new Set<string>();
  await Promise.all(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: sub.keys,
          },
          payload,
          { TTL: 30, urgency: 'high' }
        );
      } catch (err) {
        const statusCode = (err as { statusCode?: number }).statusCode;
        if (statusCode === 404 || statusCode === 410) {
          staleEndpoints.add(sub.endpoint);
        } else {
          console.warn('Web Push delivery failed:', statusCode ?? err);
        }
      }
    })
  );

  if (staleEndpoints.size > 0) {
    store.pushSubscriptions = store.pushSubscriptions.filter(
      (s) => !staleEndpoints.has(s.endpoint)
    );
    saveStore();
  }
}

function isUserTalkingTo(senderId: string, recipientId: string): boolean {
  return activeTalking.get(senderId)?.has(recipientId) ?? false;
}

function finishLiveStream(client: SocketClient) {
  const stream = client.activeStream;
  if (!stream) return;
  client.activeStream = null;

  const targets = activeTalking.get(stream.senderId);
  if (targets) {
    targets.delete(stream.recipientId);
    if (targets.size === 0) activeTalking.delete(stream.senderId);
  }

  broadcastToUser(stream.recipientId, {
    type: 'live:end',
    streamId: stream.streamId,
    fromUserId: stream.senderId,
  });
}

const ALLOWED_MUTE_HOURS = new Set([1, 2, 12, 24]);
const MAX_MUTE_MS = 24 * 60 * 60 * 1000;

function getMuteUntil(userId: string, mutedUserId: string): number | null {
  const now = Date.now();
  const entry = store.mutes.find((m) => m.userId === userId && m.mutedUserId === mutedUserId);
  if (!entry) return null;
  if (entry.mutedUntil <= now) {
    store.mutes = store.mutes.filter(
      (m) => !(m.userId === userId && m.mutedUserId === mutedUserId)
    );
    saveStore();
    return null;
  }
  return entry.mutedUntil;
}

function isMutedBy(recipientId: string, senderId: string): boolean {
  return getMuteUntil(recipientId, senderId) !== null;
}

function buildContactSummary(viewerId: string, peerId: string): ContactSummary | null {
  const peer = store.users.find((u) => u.id === peerId);
  if (!peer) return null;
  const key = pairKeyFor(viewerId, peerId);
  const edge = store.contacts.find((c) => c.pairKey === key);
  if (!edge) return null;
  return {
    id: peer.id,
    username: peer.username,
    displayName: peer.displayName || peer.username,
    inviteCode: formatInviteCode(peer.inviteCode),
    avatar: ensureUserAvatar(peer),
    online: isUserOnline(peer.id),
    talking: isUserTalkingTo(peer.id, viewerId),
    mutedUntil: getMuteUntil(viewerId, peer.id),
    connectedAt: edge.createdAt,
  };
}

function buildContactsForUser(userId: string): ContactSummary[] {
  const ids = getContactIdsForUser(userId);
  const list: ContactSummary[] = [];
  for (const peerId of ids) {
    const summary = buildContactSummary(userId, peerId);
    if (summary) list.push(summary);
  }
  list.sort((a, b) => {
    if (a.online !== b.online) return a.online ? -1 : 1;
    return b.connectedAt - a.connectedAt;
  });
  return list;
}

// --- Express App ---
const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(express.json({ limit: '256kb' }));

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), geolocation=(), microphone=(self), payment=(), usb=()');
  if (isHttpsRequest(req)) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

function verifyCsrf(req: Request, res: Response, next: NextFunction) {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    return next();
  }
  const { viaCookie } = extractToken(req);
  if (!viaCookie) return next();
  if (req.headers['x-requested-with'] === 'TapTalk') return next();
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '') as string;
  if (typeof origin === 'string' && host) {
    try {
      if (new URL(origin).host === host.split(',')[0].trim()) {
        return next();
      }
    } catch {
      // reject
    }
  }
  res.status(403).json({ error: 'Cross-site request rejected' });
}

interface AuthedRequest extends Request {
  user?: StoredUser;
  sessionToken?: string;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const { token } = extractToken(req);
  const user = findUserByToken(token);
  if (!user || !token) {
    res.status(401).json({ error: 'Please sign in to continue.' });
    return;
  }
  req.user = user;
  req.sessionToken = token;
  next();
}

app.get('/.well-known/assetlinks.json', (_req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.json([
    {
      relation: ['delegate_permission/common.handle_all_urls'],
      target: {
        namespace: 'android_app',
        package_name: 'studio.ai.yapwithfriends.twa',
        sha256_cert_fingerprints: [
          '46:58:C0:48:98:66:D2:AE:A1:04:85:66:37:14:B5:74:68:E9:E1:3C:27:26:2F:DC:93:1B:8F:3E:C6:98:DD:7F',
        ],
      },
    },
  ]);
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// --- Auth routes ---
app.get('/api/auth/me', (req: AuthedRequest, res) => {
  const { token } = extractToken(req);
  const user = findUserByToken(token);
  if (!user || !token) {
    res.status(401).json({ error: 'Not signed in' });
    return;
  }
  res.json({ user: toPublicUser(user), token });
});

app.post('/api/auth/signup', (req, res) => {
  const ip = req.ip || 'unknown';
  if (!checkAuthRateLimit(ip)) {
    res.status(429).json({ error: 'Too many attempts. Please wait a minute and try again.' });
    return;
  }

  const username = normalizeUsername(req.body?.username);
  const displayName = normalizeDisplayName(req.body?.displayName, username);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const avatar = req.body?.avatar ? sanitizeAvatar(req.body.avatar) : randomAvatar();

  if (!USERNAME_PATTERN.test(username)) {
    res.status(400).json({
      error: 'Username must be 3–20 characters using lowercase letters, numbers, or underscores.',
    });
    return;
  }
  if (password.length < 8 || password.length > 128) {
    res.status(400).json({
      error: 'Password must be between 8 and 128 characters.',
    });
    return;
  }

  if (store.users.some((u) => u.username === username)) {
    res.status(409).json({ error: 'That username is already taken. Try another one.' });
    return;
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const user: StoredUser = {
    id: crypto.randomUUID(),
    username,
    displayName,
    passwordSalt: salt,
    passwordHash: hashPassword(password, salt),
    inviteCode: generateInviteCode(),
    avatar,
    createdAt: Date.now(),
  };

  store.users.push(user);
  saveStore();

  const token = createSessionForUser(user.id);
  setSessionCookie(req, res, token);
  res.status(201).json({ user: toPublicUser(user), token });
});

app.post('/api/auth/login', (req, res) => {
  const ip = req.ip || 'unknown';
  if (!checkAuthRateLimit(ip)) {
    res.status(429).json({ error: 'Too many attempts. Please wait a minute and try again.' });
    return;
  }

  const username = normalizeUsername(req.body?.username);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!username || !password) {
    res.status(400).json({ error: 'Enter both your username and password.' });
    return;
  }

  if (!checkRateLimit(`login-user:${username}`, 12, 60_000)) {
    res.status(429).json({ error: 'Too many sign-in attempts for this account. Try again shortly.' });
    return;
  }

  const user = store.users.find((u) => u.username === username);
  if (!user || !verifyPassword(password, user.passwordSalt, user.passwordHash)) {
    res.status(401).json({ error: 'Incorrect username or password.' });
    return;
  }

  const token = createSessionForUser(user.id);
  setSessionCookie(req, res, token);
  res.json({ user: toPublicUser(user), token });
});

app.post('/api/auth/logout', verifyCsrf, (req, res) => {
  const { token } = extractToken(req);
  if (token) {
    const tokenHash = hashToken(token);
    store.sessions = store.sessions.filter((s) => s.tokenHash !== tokenHash);
    saveStore();
  }
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

// --- Account profile + avatar management ---
app.patch('/api/account/profile', verifyCsrf, requireAuth, (req: AuthedRequest, res) => {
  const me = req.user!;
  const currentAvatar = ensureUserAvatar(me);

  if (req.body?.displayName !== undefined) {
    const nextName = normalizeDisplayName(req.body.displayName, '');
    if (!nextName) {
      res.status(400).json({ error: 'Enter a display name (1–32 characters).' });
      return;
    }
    me.displayName = nextName;
  }

  if (req.body?.avatar !== undefined) {
    me.avatar = sanitizeAvatar(req.body.avatar, currentAvatar);
  }

  saveStore();

  const updated = toPublicUser(me);
  for (const peerId of getContactIdsForUser(me.id)) {
    broadcastToUser(peerId, {
      type: 'contact:updated',
      contactId: me.id,
      displayName: updated.displayName,
      avatar: updated.avatar,
    });
  }

  res.json({ user: updated });
});

app.post('/api/account/password', verifyCsrf, requireAuth, (req: AuthedRequest, res) => {
  const me = req.user!;
  if (!checkRateLimit(`pw:${me.id}`, 10, 60_000)) {
    res.status(429).json({ error: 'Too many attempts. Please wait a minute and try again.' });
    return;
  }
  const currentPassword =
    typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

  if (!verifyPassword(currentPassword, me.passwordSalt, me.passwordHash)) {
    res.status(401).json({ error: 'Your current password is incorrect.' });
    return;
  }
  if (newPassword.length < 8 || newPassword.length > 128) {
    res.status(400).json({ error: 'New password must be between 8 and 128 characters.' });
    return;
  }

  const newSalt = crypto.randomBytes(16).toString('hex');
  me.passwordSalt = newSalt;
  me.passwordHash = hashPassword(newPassword, newSalt);

  const currentHash = hashToken(req.sessionToken!);
  store.sessions = store.sessions.filter(
    (s) => s.userId !== me.id || s.tokenHash === currentHash
  );
  saveStore();

  res.json({ ok: true });
});

app.post('/api/account/regenerate-code', verifyCsrf, requireAuth, (req: AuthedRequest, res) => {
  const me = req.user!;
  me.inviteCode = generateInviteCode();
  saveStore();
  res.json({ user: toPublicUser(me) });
});

// --- Invite / Connect by Code routes ---
app.get('/api/invite/preview', (req, res) => {
  const ip = req.ip || 'unknown';
  if (!checkRateLimit(`invite-preview:${ip}`, 40, 60_000)) {
    res.status(429).json({ valid: false });
    return;
  }
  const code = normalizeInviteCode(req.query.code);
  if (!INVITE_CODE_PATTERN.test(code)) {
    res.json({ valid: false });
    return;
  }
  const user = store.users.find((u) => u.inviteCode.replace(/-/g, '') === code);
  if (!user) {
    res.json({ valid: false });
    return;
  }
  res.json({
    valid: true,
    username: user.username,
    displayName: user.displayName || user.username,
    code: formatInviteCode(user.inviteCode),
    avatar: ensureUserAvatar(user),
  });
});

app.post('/api/invite/accept', verifyCsrf, requireAuth, (req: AuthedRequest, res) => {
  const me = req.user!;
  if (!checkRateLimit(`invite-accept:${me.id}`, 20, 60_000)) {
    res.status(429).json({ error: 'Too many code attempts. Please wait a minute.' });
    return;
  }
  const code = normalizeInviteCode(req.body?.code);

  if (!INVITE_CODE_PATTERN.test(code)) {
    res.status(400).json({ error: 'Enter a valid 8-character code (like K7M9-P2XQ).' });
    return;
  }

  const inviter = store.users.find((u) => u.inviteCode.replace(/-/g, '') === code);
  if (!inviter) {
    res.status(404).json({ error: 'No account found with that code.' });
    return;
  }
  if (inviter.id === me.id) {
    res.status(400).json({ error: "You can't add your own code." });
    return;
  }

  const key = pairKeyFor(me.id, inviter.id);
  let edge = store.contacts.find((c) => c.pairKey === key);
  const alreadyConnected = Boolean(edge);

  if (!edge) {
    edge = {
      pairKey: key,
      userAId: me.id < inviter.id ? me.id : inviter.id,
      userBId: me.id < inviter.id ? inviter.id : me.id,
      createdAt: Date.now(),
    };
    store.contacts.push(edge);
    saveStore();
  }

  const myContactView = buildContactSummary(me.id, inviter.id)!;
  const inviterContactView = buildContactSummary(inviter.id, me.id)!;

  if (!alreadyConnected) {
    broadcastToUser(me.id, { type: 'contact:added', contact: myContactView });
    broadcastToUser(inviter.id, { type: 'contact:added', contact: inviterContactView });
  }

  res.json({ contact: myContactView, alreadyConnected });
});

// --- Contacts routes ---
app.get('/api/contacts', requireAuth, (req: AuthedRequest, res) => {
  res.json({ contacts: buildContactsForUser(req.user!.id) });
});

app.delete('/api/contacts/:contactId', verifyCsrf, requireAuth, (req: AuthedRequest, res) => {
  const me = req.user!;
  const contactId = String(req.params.contactId || '');
  const key = pairKeyFor(me.id, contactId);
  const before = store.contacts.length;
  store.contacts = store.contacts.filter((c) => c.pairKey !== key);
  store.mutes = store.mutes.filter(
    (m) =>
      !(m.userId === me.id && m.mutedUserId === contactId) &&
      !(m.userId === contactId && m.mutedUserId === me.id)
  );

  if (store.contacts.length !== before) {
    saveStore();
    broadcastToUser(me.id, { type: 'contact:removed', contactId });
    broadcastToUser(contactId, { type: 'contact:removed', contactId: me.id });
  }

  res.json({ ok: true });
});

app.post('/api/contacts/:contactId/mute', verifyCsrf, requireAuth, (req: AuthedRequest, res) => {
  const me = req.user!;
  const contactId = String(req.params.contactId || '');
  if (!areContacts(me.id, contactId)) {
    res.status(404).json({ error: 'Friend not found.' });
    return;
  }

  const rawHours = Number(req.body?.durationHours);
  if (!Number.isFinite(rawHours) || !ALLOWED_MUTE_HOURS.has(rawHours)) {
    res.status(400).json({ error: 'Choose 1, 2, 12, or 24 hours (maximum 1 day).' });
    return;
  }

  const now = Date.now();
  const mutedUntil = now + Math.min(rawHours * 60 * 60 * 1000, MAX_MUTE_MS);
  store.mutes = store.mutes.filter(
    (m) => m.mutedUntil > now && !(m.userId === me.id && m.mutedUserId === contactId)
  );
  store.mutes.push({ userId: me.id, mutedUserId: contactId, mutedUntil });
  saveStore();

  // If this friend is currently speaking to me, stop their stream immediately on my side
  for (const clients of userSockets.values()) {
    for (const c of clients) {
      if (c.userId === contactId && c.activeStream?.recipientId === me.id) {
        finishLiveStream(c);
      }
    }
  }

  broadcastToUser(me.id, { type: 'contact:muted', contactId, mutedUntil });
  res.json({ contactId, mutedUntil });
});

app.delete('/api/contacts/:contactId/mute', verifyCsrf, requireAuth, (req: AuthedRequest, res) => {
  const me = req.user!;
  const contactId = String(req.params.contactId || '');
  const before = store.mutes.length;
  store.mutes = store.mutes.filter(
    (m) => !(m.userId === me.id && m.mutedUserId === contactId)
  );
  if (store.mutes.length !== before) {
    saveStore();
  }
  broadcastToUser(me.id, { type: 'contact:muted', contactId, mutedUntil: null });
  res.json({ contactId, mutedUntil: null });
});

// --- Web Push subscription routes ---
app.get('/api/push/public-key', (_req, res) => {
  res.json({ publicKey: vapidKeys.publicKey });
});

app.post('/api/push/subscribe', verifyCsrf, requireAuth, (req: AuthedRequest, res) => {
  const sub = validatePushSubscription(req.body);
  if (!sub) {
    res.status(400).json({ error: 'Invalid notification subscription.' });
    return;
  }
  const me = req.user!;
  if (!checkRateLimit(`push-sub:${me.id}`, 20, 60_000)) {
    res.status(429).json({ error: 'Too many alert updates. Please wait a moment.' });
    return;
  }
  const existingIdx = store.pushSubscriptions.findIndex((s) => s.endpoint === sub.endpoint);
  if (existingIdx !== -1) {
    store.pushSubscriptions[existingIdx] = {
      userId: me.id,
      endpoint: sub.endpoint,
      keys: sub.keys,
      createdAt: Date.now(),
    };
  } else {
    const mine = store.pushSubscriptions
      .filter((s) => s.userId === me.id)
      .sort((a, b) => a.createdAt - b.createdAt);
    if (mine.length >= MAX_PUSH_SUBS_PER_USER) {
      const dropEndpoint = mine[0].endpoint;
      store.pushSubscriptions = store.pushSubscriptions.filter((s) => s.endpoint !== dropEndpoint);
    }
    store.pushSubscriptions.push({
      userId: me.id,
      endpoint: sub.endpoint,
      keys: sub.keys,
      createdAt: Date.now(),
    });
  }
  saveStore();
  res.json({ ok: true });
});

app.delete('/api/push/unsubscribe', verifyCsrf, requireAuth, (req: AuthedRequest, res) => {
  const me = req.user!;
  const endpoint = typeof req.body?.endpoint === 'string' ? req.body.endpoint : '';
  if (endpoint) {
    const before = store.pushSubscriptions.length;
    store.pushSubscriptions = store.pushSubscriptions.filter(
      (s) => !(s.userId === me.id && s.endpoint === endpoint)
    );
    if (store.pushSubscriptions.length !== before) {
      saveStore();
    }
  }
  res.json({ ok: true });
});

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Endpoint not found.' });
});

app.use((err: Error & { status?: number }, _req: Request, res: Response, _next: NextFunction) => {
  const status = err.status && err.status >= 400 && err.status < 600 ? err.status : 500;
  console.error('Server error:', err.message);
  res.status(status).json({ error: status >= 500 ? 'Something went wrong.' : err.message });
});

// --- Start HTTP + WebSocket + Vite ---
async function startServer() {
  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 128 * 1024 });

  function registerAuthenticatedSocket(ws: WebSocket, user: StoredUser): SocketClient {
    const client: SocketClient = {
      ws,
      userId: user.id,
      isAlive: true,
      isHidden: false,
      activeStream: null,
      streamWindowStart: Date.now(),
      streamCountInWindow: 0,
    };
    const wasOnline = isUserOnline(user.id);

    let set = userSockets.get(user.id);
    if (!set) {
      set = new Set();
      userSockets.set(user.id, set);
    }
    set.add(client);

    const contactIds = getContactIdsForUser(user.id);
    const onlineContactIds = contactIds.filter((id) => isUserOnline(id));
    const talkingContactIds = contactIds.filter((id) => isUserTalkingTo(id, user.id));

    sendJson(ws, {
      type: 'init',
      user: toPublicUser(user),
      onlineContactIds,
      talkingContactIds,
    });

    if (!wasOnline) {
      for (const peerId of contactIds) {
        broadcastToUser(peerId, { type: 'presence', userId: user.id, online: true });
      }
    }

    return client;
  }

  function handleJsonMessage(client: SocketClient, raw: string) {
    let msg: ClientSocketEvent;
    try {
      msg = JSON.parse(raw) as ClientSocketEvent;
    } catch {
      return;
    }

    if (msg.type === 'live:start' && typeof msg.recipientId === 'string') {
      if (msg.recipientId.length > 64) return;
      const now = Date.now();
      if (now - client.streamWindowStart > 10_000) {
        client.streamWindowStart = now;
        client.streamCountInWindow = 0;
      }
      client.streamCountInWindow += 1;
      if (client.streamCountInWindow > 15) return;

      if (!areContacts(client.userId, msg.recipientId)) return;
      if (isMutedBy(msg.recipientId, client.userId)) return;
      if (client.activeStream) finishLiveStream(client);

      const sender = store.users.find((u) => u.id === client.userId);
      const sampleRate =
        Number.isFinite(msg.sampleRate) && msg.sampleRate >= 8000 && msg.sampleRate <= 48000
          ? Math.round(msg.sampleRate)
          : DEFAULT_SAMPLE_RATE;
      const codec: 'pcm' | 'adpcm' = msg.codec === 'adpcm' ? 'adpcm' : 'pcm';

      const stream: LiveStreamSession = {
        streamId: crypto.randomUUID(),
        senderId: client.userId,
        recipientId: msg.recipientId,
        sampleRate,
      };
      client.activeStream = stream;

      let targets = activeTalking.get(client.userId);
      if (!targets) {
        targets = new Set();
        activeTalking.set(client.userId, targets);
      }
      targets.add(msg.recipientId);

      broadcastToUser(msg.recipientId, {
        type: 'live:start',
        streamId: stream.streamId,
        fromUserId: client.userId,
        fromUsername: sender?.username ?? 'unknown',
        fromDisplayName: sender?.displayName || sender?.username || 'unknown',
        sampleRate,
        codec,
      });

      if (!hasForegroundSocket(msg.recipientId)) {
        void sendLivePushAlert(sender, msg.recipientId);
      }
      return;
    }

    if (msg.type === 'live:end') {
      finishLiveStream(client);
      return;
    }

    if (msg.type === 'visibility') {
      client.isHidden = Boolean(msg.hidden);
    }
  }

  function handleBinaryAudio(client: SocketClient, data: RawData) {
    const stream = client.activeStream;
    if (!stream) return;
    if (
      !areContacts(stream.senderId, stream.recipientId) ||
      isMutedBy(stream.recipientId, stream.senderId)
    ) {
      finishLiveStream(client);
      return;
    }
    const buf = Buffer.isBuffer(data)
      ? data
      : Array.isArray(data)
        ? Buffer.concat(data)
        : Buffer.from(data);
    if (buf.length === 0) return;

    // Pure ephemeral real-time relay — never written to disk
    broadcastBinaryToUser(stream.recipientId, buf);
  }

  function detachClient(client: SocketClient) {
    if (client.activeStream) {
      finishLiveStream(client);
    }
    const set = userSockets.get(client.userId);
    if (set) {
      set.delete(client);
      if (set.size === 0) {
        userSockets.delete(client.userId);
        for (const peerId of getContactIdsForUser(client.userId)) {
          broadcastToUser(peerId, { type: 'presence', userId: client.userId, online: false });
        }
      }
    }
  }

  wss.on('connection', (ws, req) => {
    let client: SocketClient | null = null;
    let authTimer: NodeJS.Timeout | null = null;

    ws.on('pong', () => {
      if (client) client.isAlive = true;
    });

    const { token, viaCookie } = extractToken(req);
    if (viaCookie && !isOriginMatchingHost(req)) {
      sendJson(ws, { type: 'auth:error', error: 'Cross-site connection rejected' });
      ws.close(4003, 'Forbidden');
      return;
    }
    const cookieUser = findUserByToken(token);

    if (cookieUser) {
      client = registerAuthenticatedSocket(ws, cookieUser);
    } else {
      authTimer = setTimeout(() => {
        if (!client) {
          sendJson(ws, { type: 'auth:error', error: 'Authentication timeout' });
          ws.close(4001, 'Unauthorized');
        }
      }, 5000);
    }

    ws.on('message', (data, isBinary) => {
      if (!client) {
        if (isBinary) return;
        const text = typeof data === 'string' ? data : data.toString('utf8');
        try {
          const parsed = JSON.parse(text) as ClientSocketEvent;
          if (parsed.type === 'auth' && typeof parsed.token === 'string') {
            const user = findUserByToken(parsed.token);
            if (user) {
              if (authTimer) clearTimeout(authTimer);
              client = registerAuthenticatedSocket(ws, user);
              return;
            }
          }
        } catch {
          // ignore
        }
        sendJson(ws, { type: 'auth:error', error: 'Invalid session' });
        ws.close(4001, 'Unauthorized');
        return;
      }

      if (isBinary) {
        handleBinaryAudio(client, data);
      } else {
        handleJsonMessage(client, typeof data === 'string' ? data : data.toString('utf8'));
      }
    });

    ws.on('close', () => {
      if (authTimer) clearTimeout(authTimer);
      if (client) detachClient(client);
    });
  });

  const heartbeat = setInterval(() => {
    for (const clients of userSockets.values()) {
      for (const client of clients) {
        if (!client.isAlive) {
          client.ws.terminate();
          continue;
        }
        client.isAlive = false;
        client.ws.ping();
      }
    }
  }, 30_000);

  wss.on('close', () => clearInterval(heartbeat));

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`TapTalk server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start TapTalk server:', err);
  process.exit(1);
});
