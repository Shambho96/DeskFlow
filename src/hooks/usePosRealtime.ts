import { useEffect, useRef } from 'react';
import { useSWRConfig } from 'swr';
import { audioAlert } from '../utils/audioAlert';

function buildPosWsUrl(outletId: number, guestToken?: string): string {
  const query = guestToken ? `?guest_token=${encodeURIComponent(guestToken)}` : '';
  const apiBase = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
  if (apiBase) {
    const wsBase = apiBase.replace(/^http/i, 'ws');
    return `${wsBase}/ws/pos/${outletId}${query}`;
  }
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws/pos/${outletId}${query}`;
}

export function usePosRealtime(
  outletId: number,
  enabled: boolean,
  onEvent?: () => void,
  guestToken?: string
) {
  const { mutate } = useSWRConfig();
  const onEventRef = useRef(onEvent);
  useEffect(() => {
    onEventRef.current = onEvent;
  }, [onEvent]);

  useEffect(() => {
    if (!enabled || !outletId) return;

    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let closed = false;
    let attempt = 0;
    let authRetryDone = false;

    const connect = () => {
      if (closed) return;
      try {
        ws = new WebSocket(buildPosWsUrl(outletId, guestToken));
        ws.onopen = () => {
          attempt = 0;
          authRetryDone = false;
        };
        ws.onmessage = event => {
          if (!onEventRef.current) {
            try {
              const msg = JSON.parse(event.data) as { type?: string };
              if (msg.type === 'KOT_CREATED') {
                audioAlert.playNewOrderChime();
              } else if (msg.type === 'KOT_UPDATED') {
                audioAlert.playOrderReadyChime();
              }
            } catch {
              // Ignore malformed socket frames
            }
            void mutate(['pos_kots', outletId]);
            void mutate(['pos_orders', outletId]);
            void mutate(['pos_floor_plan', outletId]);
            void mutate(
              key => Array.isArray(key) && key[0] === 'pos_order_history' && key[1] === outletId
            );
          } else {
            onEventRef.current();
          }
        };
        ws.onclose = event => {
          if (closed) return;
          // 4401/4403 = unauthorized/forbidden: stop looping for guests; try a single token refresh for staff
          if (event.code === 4401 || event.code === 4403) {
            if (guestToken || authRetryDone) return;
            authRetryDone = true;
            void fetch('/api/v1/auth/refresh', { method: 'POST', credentials: 'include' })
              .then(res => {
                if (res.ok && !closed) {
                  reconnectTimer = window.setTimeout(connect, 1000);
                }
              })
              .catch(() => {
                // Auth session expired; stop reconnecting
              });
            return;
          }
          const delay = Math.min(30_000, 3000 * Math.pow(2, Math.min(attempt, 4)));
          attempt += 1;
          reconnectTimer = window.setTimeout(connect, delay);
        };
      } catch {
        if (!closed) {
          const delay = Math.min(30_000, 4000 * Math.pow(2, Math.min(attempt, 4)));
          attempt += 1;
          reconnectTimer = window.setTimeout(connect, delay);
        }
      }
    };

    connect();

    return () => {
      closed = true;
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
      }
      if (ws) {
        ws.close();
      }
    };
  }, [outletId, enabled, guestToken, mutate]);
}
