import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { clearApiCache } from './api';

export type InvalidationType =
  | 'users'
  | 'events'
  | 'registrations'
  | 'education'
  | 'experiments'
  | 'quizzes'
  | 'games'
  | 'feedback'
  | 'engagement'
  | 'certificates'
  | 'announcements'
  | 'reports'
  | 'all'
  | '*';

export type Invalidation = { type: InvalidationType | string; id?: string };
type Listener = (event: Invalidation) => void;
type InvalidationContext = {
  connected: boolean;
  subscribe: (types: InvalidationType | InvalidationType[], listener: Listener) => () => void;
};

const Context = createContext<InvalidationContext | null>(null);

export function InvalidationProvider({ children }: { children: React.ReactNode }) {
  const listeners = useRef(new Set<Listener>());
  const socket = useRef<Socket | null>(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const connect = () => {
      socket.current?.removeAllListeners();
      socket.current?.disconnect();
      socket.current = null;
      setConnected(false);

      const token = localStorage.getItem('sow_token');
      if (!token) return;

      const instance = io(import.meta.env.VITE_SOCKET_URL || 'http://localhost:4000', {
        auth: { token },
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionAttempts: Infinity,
        reconnectionDelay: 500,
        reconnectionDelayMax: 3000,
        timeout: 10000,
      });

      socket.current = instance;

      instance.on('connect', () => {
        setConnected(true);
      });

      instance.on('disconnect', () => {
        setConnected(false);
      });

      instance.on('connect_error', () => {
        setConnected(false);
      });

      instance.io.on('reconnect', () => {
        setConnected(true);
        clearApiCache('all');
        // On reconnection, trigger global invalidation so any missed updates are fetched
        listeners.current.forEach(listener => {
          try {
            listener({ type: 'all' });
          } catch (err) {
            console.error('[Realtime] Reconnect listener error:', err);
          }
        });
      });

      const handleDataChanged = (event: Invalidation) => {
        clearApiCache(event.type);
        listeners.current.forEach(listener => {
          try {
            listener(event);
          } catch (err) {
            console.error('[Realtime] Listener dispatch error:', err);
          }
        });
      };

      instance.on('data:changed', handleDataChanged);
      instance.on('data_changed', handleDataChanged);
    };

    connect();
    window.addEventListener('sow-auth-changed', connect);
    return () => {
      window.removeEventListener('sow-auth-changed', connect);
      socket.current?.removeAllListeners();
      socket.current?.disconnect();
      socket.current = null;
      setConnected(false);
    };
  }, []);

  const value = useMemo<InvalidationContext>(() => ({
    connected,
    subscribe: (types, listener) => {
      const accepted = new Set(Array.isArray(types) ? types : [types]);
      const wrapped: Listener = event => {
        if (
          accepted.has('*') ||
          accepted.has('all') ||
          event.type === 'all' ||
          event.type === '*' ||
          accepted.has(event.type as InvalidationType)
        ) {
          listener(event);
        }
      };
      listeners.current.add(wrapped);
      return () => {
        listeners.current.delete(wrapped);
      };
    }
  }), [connected]);

  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useInvalidation(types: InvalidationType | InvalidationType[], listener: Listener) {
  const context = useContext(Context);
  if (!context) throw new Error('useInvalidation must be used inside InvalidationProvider');

  const listenerRef = useRef(listener);
  listenerRef.current = listener;

  const typesKey = Array.isArray(types) ? [...types].sort().join(',') : types;

  useEffect(() => {
    return context.subscribe(types, event => {
      listenerRef.current?.(event);
    });
  }, [context, typesKey]);
}

export function useRealtimeStatus() {
  const context = useContext(Context);
  return context?.connected ?? false;
}
