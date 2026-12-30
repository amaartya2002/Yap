export interface UserAvatar {
  presetId: string;
  bgColor: string;
  customImageUrl?: string | null;
}

export interface PublicUser {
  id: string;
  username: string;
  displayName: string;
  inviteCode: string;
  avatar: UserAvatar;
  createdAt: number;
}

export interface ContactSummary {
  id: string;
  username: string;
  displayName: string;
  inviteCode: string;
  avatar: UserAvatar;
  online: boolean;
  talking: boolean;
  mutedUntil?: number | null;
  connectedAt: number;
}

export interface AuthResponse {
  user: PublicUser;
  token: string;
}

export interface InvitePreviewResponse {
  valid: boolean;
  username?: string;
  displayName?: string;
  code?: string;
  avatar?: UserAvatar;
}

export type ServerEvent =
  | {
      type: 'init';
      user: PublicUser;
      onlineContactIds: string[];
      talkingContactIds: string[];
    }
  | {
      type: 'auth:error';
      error: string;
    }
  | {
      type: 'presence';
      userId: string;
      online: boolean;
    }
  | {
      type: 'live:start';
      streamId: string;
      fromUserId: string;
      fromUsername: string;
      fromDisplayName: string;
      sampleRate: number;
      codec?: 'pcm' | 'adpcm';
    }
  | {
      type: 'live:end';
      streamId: string;
      fromUserId: string;
    }
  | {
      type: 'contact:added';
      contact: ContactSummary;
    }
  | {
      type: 'contact:removed';
      contactId: string;
    }
  | {
      type: 'contact:updated';
      contactId: string;
      displayName: string;
      avatar: UserAvatar;
    }
  | {
      type: 'contact:muted';
      contactId: string;
      mutedUntil: number | null;
    };

export type ClientSocketEvent =
  | {
      type: 'auth';
      token: string;
    }
  | {
      type: 'live:start';
      recipientId: string;
      sampleRate: number;
      codec?: 'pcm' | 'adpcm';
    }
  | {
      type: 'live:end';
      recipientId: string;
    }
  | {
      type: 'visibility';
      hidden: boolean;
    };

export interface PushSubscriptionPayload {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

