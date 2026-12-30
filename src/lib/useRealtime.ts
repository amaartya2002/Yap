import { useCallback, useEffect, useRef, useState } from 'react';
import type { ClientSocketEvent, ServerEvent } from '../../shared/types.ts';
import { getSessionToken } from './api.ts';

export type SocketStatus = 'disconnected' | 'connecting' | 'connected';

export function useRealtime(
  enabled: boolean,
  userId: string | null,
  onEvent: (event: ServerEvent) => void,
  onAudioChunk: (pcmBuffer: ArrayBuffer) => void,
  onReconnect: () => void
) {
  const [status, setStatus] = useState<SocketStatus>('disconnected');
  const wsRef = useRef<WebSocket | null>(null);
  const onEventRef = useRef(onEvent);
  const onAudioChunkRef = useRef(onAudioChunk);
  const onReconnectRef = useRef(onReconnect);
  const hasConnectedOnceRef = useRef(false);

  useEffect(() => {
    onEventRef.current = onEvent;
  }, [onEvent]);

  useEffect(() => {
    onAudioChunkRef.current = onAudioChunk;
  }, [onAudioChunk]);

  useEffect(() => {
    onReconnectRef.current = onReconnect;
  }, [onReconnect]);

  useEffect(() => {
    if (!enabled || !userId) {
      setStatus('disconnected');
      hasConnectedOnceRef.current = false;
      return;
    }

    let cancelled = false;
    let reconnectTimer: number | null = null;
    let attempt = 0;

    function connect() {
      if (cancelled) return;
      setStatus('connecting');

      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      ws.binaryType = 'arraybuffer';
      wsRef.current = ws;

      ws.onopen = () => {
        if (cancelled) {
          ws.close();
          return;
        }
        const token = getSessionToken();
        if (token) {
          const authFrame: ClientSocketEvent = { type: 'auth', token };
          ws.send(JSON.stringify(authFrame));
        }
      };

      ws.onmessage = (ev) => {
        if (cancelled) return;
        if (ev.data instanceof ArrayBuffer) {
          onAudioChunkRef.current(ev.data);
          return;
        }
        let parsed: ServerEvent;
        try {
          parsed = JSON.parse(String(ev.data)) as ServerEvent;
        } catch {
          return;
        }
        if (parsed.type === 'init') {
          setStatus('connected');
          attempt = 0;
          if (ws.readyState === WebSocket.OPEN) {
            const visFrame: ClientSocketEvent = {
              type: 'visibility',
              hidden: typeof document !== 'undefined' ? document.hidden : false,
            };
            ws.send(JSON.stringify(visFrame));
          }
          if (hasConnectedOnceRef.current) {
            onReconnectRef.current();
          }
          hasConnectedOnceRef.current = true;
        }
        onEventRef.current(parsed);
      };

      ws.onclose = () => {
        if (wsRef.current === ws) {
          wsRef.current = null;
        }
        if (cancelled) return;
        setStatus('disconnected');
        attempt = Math.min(attempt + 1, 5);
        const delayMs = Math.min(1000 * Math.pow(1.6, attempt), 5000);
        reconnectTimer = window.setTimeout(connect, delayMs);
      };

      ws.onerror = () => {
        // close handler will schedule reconnect
      };
    }

    const handleVisibilityChange = () => {
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        const visFrame: ClientSocketEvent = { type: 'visibility', hidden: document.hidden };
        ws.send(JSON.stringify(visFrame));
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    connect();

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
      }
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [enabled, userId]);

  const startLive = useCallback(
    (recipientId: string, sampleRate: number, codec: 'pcm' | 'adpcm' = 'adpcm') => {
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        const payload: ClientSocketEvent = { type: 'live:start', recipientId, sampleRate, codec };
        ws.send(JSON.stringify(payload));
        return true;
      }
      return false;
    },
    []
  );

  const sendAudioChunk = useCallback((pcmBuffer: ArrayBuffer) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(pcmBuffer);
    }
  }, []);

  const endLive = useCallback((recipientId: string) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      const payload: ClientSocketEvent = { type: 'live:end', recipientId };
      ws.send(JSON.stringify(payload));
    }
  }, []);

  return { status, startLive, sendAudioChunk, endLive };
}
