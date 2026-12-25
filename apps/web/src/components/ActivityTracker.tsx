import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { activitySession, currentPlayingAttempt } from '../lib/activity';
let lastView = '';
let lastViewAt = 0;

export function ActivityTracker() {
  const location = useLocation();
  const pathname = location.pathname.startsWith('/verify/') ? '/verify' : location.pathname;
  const { user } = useAuth();
  useEffect(() => {
    const view = () => {
      if (document.visibilityState !== 'visible') return;
      const key = `${user?.id || 'anonymous'}:${pathname}`;
      if (key === lastView && Date.now() - lastViewAt < 2000) return;
      lastView = key; lastViewAt = Date.now();
      void api.post('/analytics/page', { path: pathname, sessionId: activitySession() }).catch(() => { /* telemetry must not interrupt learning */ });
    };
    view();
    const visible = () => { if (document.visibilityState === 'visible' && lastView !== `${user?.id || 'anonymous'}:${pathname}`) view(); };
    document.addEventListener('visibilitychange', visible);
    return () => document.removeEventListener('visibilitychange', visible);
  }, [pathname, user?.id]);
  useEffect(() => {
    if (!user) return;
    let inFlight = false;
    const heartbeat = async () => {
      if (document.visibilityState !== 'visible' || inFlight) return;
      inFlight = true;
       try { await api.post('/analytics/heartbeat', { path: pathname, attemptId: pathname === '/user/games' || pathname === '/student/games' ? currentPlayingAttempt() : null }); }
      catch { /* expires on the server if unavailable */ }
      finally { inFlight = false; }
    };
    void heartbeat();
    const timer = window.setInterval(heartbeat, 30_000);
    const visible = () => { void heartbeat(); };
    document.addEventListener('visibilitychange', visible);
    window.addEventListener('sow:game-activity', visible);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', visible); window.removeEventListener('sow:game-activity', visible); };
  }, [pathname, user?.id]);
  return null;
}
