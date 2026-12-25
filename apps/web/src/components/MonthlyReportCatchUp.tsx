import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
const checked = new Map<string, number>();
let running: Promise<{ created: number; pendingMonths: number }> | null = null;
const month = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 7);

export function MonthlyReportCatchUp() {
  const { user } = useAuth();
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (user?.role !== 'ADMIN') return;
    let alive = true;
    const check = async () => {
      if (document.visibilityState !== 'visible') return;
      const key = `${user.id}:${month()}`;
      if (Date.now() - (checked.get(key) || 0) < 300_000) return;
      try {
        running ??= api.post('/reports/catch-up', {}).then(r => r.data).finally(() => { running = null; });
        const result = await running;
        checked.set(key, result.pendingMonths ? 0 : Date.now());
        if (alive) { setError(''); setNotice(result.created ? `${result.created} month-end report${result.created === 1 ? '' : 's'} saved. ${result.pendingMonths ? `${result.pendingMonths} months remain; processing continues while this page is visible.` : ''}` : ''); }
        if (result.created) window.dispatchEvent(new Event('sow:reports-updated'));
      } catch { if (alive) setError('Month-end catch-up could not run. Your saved reports are unchanged.'); }
    };
    void check();
    const timer = window.setInterval(check, 60_000);
    const visible = () => { void check(); };
    document.addEventListener('visibilitychange', visible);
    return () => { alive = false; clearInterval(timer); document.removeEventListener('visibilitychange', visible); };
  }, [user?.id, user?.role, retry]);
  if (!error && !notice) return null;
  return <div className="catchup-notice report-no-print" role={error ? 'alert' : 'status'}>{error || notice} {error ? <button onClick={() => setRetry(v => v + 1)}>Retry</button> : <Link to="/admin/reports">View reports →</Link>}</div>;
}
