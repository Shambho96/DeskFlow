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

    const connect = () => {
      if (closed) return;
      try {
        ws = new WebSocket(buildPosWsUrl(outletId, guestToken));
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
        ws.onclose = () => {
          if (!closed) {
            reconnectTimer = window.setTimeout(connect, 3000);
          }
        };
      } catch {
        if (!closed) {
          reconnectTimer = window.setTimeout(connect, 4000);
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
