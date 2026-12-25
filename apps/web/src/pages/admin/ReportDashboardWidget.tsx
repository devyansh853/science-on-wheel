import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../lib/api';
import { reportDate, reportError, ReportSnapshot } from './reportHelpers';
import './reports.css';
import { celebrate } from '../../components/CompletionCelebrationHost';
import { MetricStrip } from '../../components/Studio';

type Live = { onlineUsers: number; playingUsers: number; windowMinutes: number; asOf: string; trackingStartedAt: string | null };
export default function ReportDashboardWidget() {
  const navigate = useNavigate();
  const [live, setLive] = useState<Live | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState('');
  const controller = useRef<AbortController | null>(null);
  const refresh = useCallback(async () => {
    if (document.visibilityState !== 'visible') return;
    controller.current?.abort();
    const request = new AbortController();
    controller.current = request;
    setLoading(true);
    try {
      const response = await api.get<Live>('/analytics/live', { signal: request.signal });
      if (!request.signal.aborted) { setLive(response.data); setError(''); }
    } catch (err) {
      if (!request.signal.aborted) setError(reportError(err, 'Live estimates could not be refreshed.'));
    } finally { if (!request.signal.aborted) setLoading(false); }
  }, []);
  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), 60_000);
    const visibility = () => {
      if (document.visibilityState === 'visible') void refresh();
      else controller.current?.abort();
    };
    document.addEventListener('visibilitychange', visibility);
    return () => { clearInterval(timer); controller.current?.abort(); document.removeEventListener('visibilitychange', visibility); };
  }, [refresh]);
  const generate = async () => {
    setGenerating(true); setGenerateError('');
    try {
      const response = await api.post<ReportSnapshot>('/reports/generate', {});
      window.dispatchEvent(new Event('sow:reports-updated'));
      celebrate('Report generated!', 'Your saved report is ready to review.'); navigate(`/admin/reports?report=${encodeURIComponent(response.data.id)}`);
    } catch (err) { setGenerateError(reportError(err, 'Report generation failed. Please try again.')); }
    finally { setGenerating(false); }
  };
  return <section className="report-ui report-dashboard" aria-labelledby="report-widget-title">
    <div className="report-toolbar"><div><span className="admin-kicker">Live reporting desk</span><h2 id="report-widget-title">Participation, in perspective.</h2><p>Recent presence estimates alongside saved monthly evidence.</p></div>
      <div className="report-actions"><button className="primary" disabled={generating} onClick={generate}>{generating ? 'Generating…' : 'Generate report'}</button><button onClick={() => navigate('/admin/reports')}>Report history</button></div>
    </div>
    <div aria-busy={loading}><MetricStrip items={[{label:'Online now · estimate',value:live ? live.onlineUsers : '—'},{label:'Playing now · estimate',value:live ? live.playingUsers : '—'}]}/></div>
    <p>Online means a recent heartbeat from a visible signed-in page within {live?.windowMinutes ?? 2} minutes; playing means recent visible game activity. These are not total accounts or login counts. Refreshes every 60 seconds while this tab is visible.</p>
    {loading && <p role="status">Refreshing live estimates…</p>}
    {error && <div role="alert" className="report-error">{error} {live && 'Last successful estimate shown.'} <button onClick={refresh}>Retry live estimates</button></div>}
    {live && <p className="report-note">As of {reportDate(live.asOf)} IST. {live.trackingStartedAt ? `Tracking started ${reportDate(live.trackingStartedAt)} IST.` : 'Tracking coverage has not yet been established.'}</p>}
    <p className="report-note">Generate report saves a current-month, month-to-date snapshot with period totals, school participation, feedback and rule-based suggestions.</p>
    {generateError && <p role="alert" className="report-error">{generateError}</p>}
  </section>;
}
