let fallbackSession = '';
export function activitySession() {
  if (typeof window === 'undefined') return '';
  try {
    const stored = sessionStorage.getItem('sow_activity_session');
    if (stored) return stored;
    const id = crypto.randomUUID();
    sessionStorage.setItem('sow_activity_session', id);
    return id;
  } catch {
    if (!fallbackSession) fallbackSession = crypto.randomUUID();
    return fallbackSession;
  }
}
let playingAttempt: string | null = null;
export const currentPlayingAttempt = () => playingAttempt;
export function setPlayingAttempt(id: string | null) {
  playingAttempt = id;
  window.dispatchEvent(new Event('sow:game-activity'));
}
