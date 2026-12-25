import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../../lib/api';
import { useInvalidation } from '../../lib/invalidation';
import { currentReportMonth, reportDate, reportError, reportNumber, ReportData, ReportMetadata, ReportSnapshot } from './reportHelpers';
import './reports.css';
import { PageHero, MetricStrip, EmptyState } from '../../components/Studio';
import '../../styles/admin-workspace.css';

const metricLabels: Array<[keyof ReportData['metrics'], string, string?]> = [
  ['registeredUsers', 'Registered accounts'], ['studentAccounts', 'Student accounts'], ['schoolAccounts', 'School accounts'], ['newUsers', 'New accounts in period'],
  ['loginEvents', 'Login events'], ['uniqueLoggedInUsers', 'Unique users who logged in'],
  ['activeUsers', 'Active users in period'], ['gamePlayers', 'Game players in period'],
  ['gameAttempts', 'Game attempts'], ['averageGameScore', 'Average game score'],
  ['quizAttempts', 'Quiz attempts'], ['averageQuizPercent', 'Average quiz result', '%'],
  ['feedbackCount', 'Feedback responses'], ['averageFeedbackRating', 'Average feedback rating', ' / 5'],
  ['pageViews', 'Page views'], ['visitsTotal', 'Visits'], ['completedVisits', 'Completed visits'],
  ['pendingRequests', 'Pending visit requests'], ['experimentsActive', 'Active experiments'],
];
const statusLabels = { strong: 'Positive learning evidence', 'needs-support': 'Support opportunity', developing: 'Developing learning evidence', 'insufficient-data': 'Insufficient evidence' };
const pageLabels: Record<string, string> = { '/': 'Public home', '/user': 'School portal home', '/student': 'Student portal home', '/admin': 'Admin dashboard', '/admin/users': 'Schools & users', '/admin/reports': 'Reports', '/admin/insights': 'Insights', '/admin/education': 'Education operations', '/admin/engagement': 'Learning & certificates', '/user/games': 'Games', '/user/quiz': 'Quizzes', '/user/feedback': 'Feedback', '/user/events': 'School visits', '/user/experiments': 'Experiments', '/login/user': 'School login', '/login/student': 'Student login', '/login/admin': 'Admin login', '/verify': 'Certificate verification' };
const friendlyPage = (path: string) => pageLabels[path] || 'Other page';
function DetailTable({ title, headers, rows }: { title: string; headers: string[]; rows: string[][] }) { return <section className="report-detail-card"><h3>{title}</h3>{rows.length ? <div className="report-table-scroll"><table><thead><tr>{headers.map(h => <th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map((row, i) => <tr key={i}>{row.map((cell, j) => <td key={j}>{cell}</td>)}</tr>)}</tbody></table></div> : <p>No records in this period.</p>}</section>; }

export default function Reports() {
  const [params, setParams] = useSearchParams();
  const selectedId = params.get('report');
  const [month, setMonth] = useState(currentReportMonth);
  const [history, setHistory] = useState<ReportMetadata[]>([]);
  const [pending, setPending] = useState(0);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState('');
  const [report, setReport] = useState<ReportSnapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [generating, setGenerating] = useState(false);
  const [actionError, setActionError] = useState('');
  const [downloading, setDownloading] = useState('');
  const loadHistory = useCallback(async () => {
    setHistoryLoading(true); setHistoryError('');
    try { const r = await api.get<{ reports: ReportMetadata[]; pendingMonths: number }>('/reports'); setHistory(r.data.reports); setPending(r.data.pendingMonths); }
    catch (err) { setHistoryError(reportError(err, 'Could not load saved reports.')); }
    finally { setHistoryLoading(false); }
  }, []);
  useEffect(() => { void loadHistory(); }, [loadHistory]);
  useInvalidation(['reports', 'all', '*'], () => { void loadHistory(); });
  useEffect(() => { const update = () => { void loadHistory(); }; window.addEventListener('sow:reports-updated', update); return () => window.removeEventListener('sow:reports-updated', update); }, [loadHistory]);
  useEffect(() => {
    setReport(null); setError(''); setActionError('');
    if (!selectedId) { setLoading(false); return; }
    const controller = new AbortController();
    setLoading(true);
    api.get<ReportSnapshot>(`/reports/${encodeURIComponent(selectedId)}`, { signal: controller.signal })
      .then(r => { if (!controller.signal.aborted) setReport(r.data); })
      .catch(err => { if (!controller.signal.aborted) setError(reportError(err, 'Could not load this report. It may no longer be available.')); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [selectedId, retry]);
  const generate = async () => {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || month > currentReportMonth()) { setActionError('Choose a valid month up to the current month.'); return; }
    setGenerating(true); setActionError('');
    try {
      const r = await api.post<ReportSnapshot>('/reports/generate', { month });
      setParams({ report: r.data.id });
      setReport(r.data);
      window.dispatchEvent(new Event('sow:reports-updated'));
    } catch (err) { setActionError(reportError(err, 'Could not generate the report. Please try again.')); }
    finally { setGenerating(false); }
  };
  const download = async (format: 'csv' | 'json') => {
    if (!report) return;
    setDownloading(format); setActionError('');
    try {
      const r = await api.get(`/reports/${encodeURIComponent(report.id)}/download`, { params: { format }, responseType: 'blob' });
      const url = URL.createObjectURL(r.data);
      const link = document.createElement('a');
      link.href = url; link.download = `science-on-wheel-${report.month}-${report.id.replace(/[^a-zA-Z0-9_-]/g, '')}.${format}`;
      document.body.appendChild(link);
      try { link.click(); } finally { link.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 1000); }
    } catch { setActionError(`Could not download ${format.toUpperCase()}. Please try again.`); }
    finally { setDownloading(''); }
  };
   const data = report?.data;
   const evidence = data?.evidence || { accounts: [], games: [], quizzes: [], feedback: [], visits: [], attendance: [], sessions: [] };
   const education = data?.education || { rosteredStudents: 0, rosteredTeachers: 0, participatingStudents: 0, participatingTeachers: 0, attendance: { total: 0, present: 0, absent: 0, excused: 0 }, sessionCount: 0, sessionParticipantCount: 0, averageSessionDuration: null, averageEffectiveness: null };
   const cover = data?.cover || { reportNumber: report ? `SOW-${report.month}-${report.id.slice(0, 8).toUpperCase()}` : 'SOW-REPORT', reportingPeriod: '', generatedBy: 'Science on Wheel administration', schools: [], districts: [], eventTitles: [], generatedAt: data?.generatedAt || '' };
  return <div className="admin-workspace report-ui report-page">
    <div className="report-no-print"><PageHero eyebrow="Administration / evidence room" title="See the programme clearly." description="Turn recorded participation into a saved, traceable snapshot. Explore school activity, understand coverage and plan the next step." accent="cyan" /></div>
    <div className="report-no-print"><MetricStrip items={[{label:'Saved snapshots',value:historyLoading ? '—' : historyError ? 'Unavailable' : history.length},{label:'Catch-up months',value:historyLoading ? '—' : historyError ? 'Unavailable' : pending},{label:'Selected period',value:report?.month || 'Not selected'},{label:'Reporting timezone',value:'IST',detail:'Asia/Kolkata'}]}/></div>
    <div className="admin-report-controls report-no-print">
    <section className="report-panel report-no-print" aria-labelledby="report-create-title">
      <h2 id="report-create-title">Generate a saved snapshot</h2>
      <div className="report-actions"><label htmlFor="report-month">Reporting month (IST)<input id="report-month" type="month" value={month} max={currentReportMonth()} onChange={e => setMonth(e.target.value)} /></label>
        <button className="primary" disabled={generating || !month} onClick={generate}>{generating ? 'Generating…' : month === currentReportMonth() ? 'Generate month-to-date' : 'Generate selected month'}</button></div>
      <p className="report-note">Current-month reports stop at generation time. Closed months cover the full month. Each saved snapshot keeps its original data; all times use Asia/Kolkata (IST).</p>
    </section>
    <section className="report-panel report-no-print" aria-labelledby="report-history-title">
      <div className="report-toolbar"><h2 id="report-history-title">Saved snapshot history</h2><button disabled={historyLoading} onClick={loadHistory}>Refresh history</button></div>
      {historyLoading && <p role="status">Loading report history…</p>}
      {historyError && <p role="alert" className="report-error">{historyError} <button onClick={loadHistory}>Retry history</button></p>}
      {!historyLoading && !historyError && !history.length && <p>No saved reports yet. Generate a snapshot for a month above.</p>}
      {pending > 0 && <p className="report-note">{pending} closed {pending === 1 ? 'month awaits' : 'months await'} automatic catch-up. Refresh history after processing.</p>}
      {history.length > 0 && <label htmlFor="report-history">Select a saved report<select id="report-history" value={selectedId ?? ''} onChange={e => setParams(e.target.value ? { report: e.target.value } : {})}>
        <option value="">Choose a report…</option>
        {selectedId && !history.some(r => r.id === selectedId) && <option value={selectedId}>Selected report</option>}
        {history.map(r => <option key={r.id} value={r.id}>{r.month} · {r.kind === 'MONTHLY' ? 'Monthly' : 'On demand'} · {reportDate(r.generatedAt)} IST</option>)}
      </select></label>}
    </section>
    </div>
    {actionError && <p role="alert" className="report-error report-no-print">{actionError}</p>}
    {loading && <p role="status">Loading saved snapshot…</p>}
    {error && <p role="alert" className="report-error">{error} <button onClick={() => setRetry(n => n + 1)}>Retry report</button></p>}
    {!selectedId && <EmptyState title="Choose a snapshot to begin" description="Select a saved report from history or generate a snapshot for the selected month. Its original data stays preserved." />}
    {report && data && <article className="report-document">
       <header className="report-panel report-cover"><div className="report-toolbar"><div><div className="eyebrow">{report.kind === 'MONTHLY' ? 'MONTHLY SNAPSHOT' : 'ON-DEMAND SNAPSHOT'}</div><h2>{data.title}</h2></div>
        <div className="report-actions report-no-print"><button onClick={() => window.print()}>Print / Save PDF</button><button disabled={!!downloading} onClick={() => download('csv')}>{downloading === 'csv' ? 'Downloading…' : 'Download CSV'}</button><button disabled={!!downloading} onClick={() => download('json')}>{downloading === 'json' ? 'Downloading…' : 'Download JSON'}</button></div></div>
        <p><strong>{data.period.month} · {data.period.isPartial ? 'Partial month / month-to-date' : 'Full month'}</strong></p>
        <p>Period: {reportDate(data.period.start)} to {reportDate(data.period.end)} IST (end exclusive).<br />Generated: {reportDate(data.generatedAt)} IST · Time zone: {data.timezone}</p>
         <p className="report-note">Report number: <strong>{cover.reportNumber}</strong> · Snapshot ID: {report.id} · Schema version {data.schemaVersion}. These are saved period measures, not live presence.</p><div className="report-cover-grid"><div><span>Prepared by</span><strong>{cover.generatedBy}</strong></div><div><span>Schools covered</span><strong>{cover.schools.length ? cover.schools.join(', ') : 'All recorded schools'}</strong></div><div><span>Events covered</span><strong>{cover.eventTitles.length || data.metrics.visitsTotal}</strong></div><div><span>Districts</span><strong>{cover.districts.length ? cover.districts.join(', ') : 'All recorded districts'}</strong></div></div>
      </header>
       <nav className="admin-report-index report-no-print" aria-label="Report sections"><a href="#report-coverage">01 · Coverage</a><a href="#report-summary">02 · Measures</a><a href="#report-evidence">03 · Source records</a><a href="#report-schools">04 · Schools</a><a href="#report-pages">05 · Page activity</a><a href="#report-services">06 · Feedback</a><a href="#report-next">07 · Next steps</a></nav>
      <section className="report-panel" id="report-coverage"><span className="admin-kicker">01 / Understand the evidence</span><h2>Tracking coverage & interpretation</h2>
        <p>{data.trackingStartedAt ? `Activity tracking started ${reportDate(data.trackingStartedAt)} IST. Earlier activity may not have been recorded; a zero is not proof of no engagement.` : 'Activity tracking start is unavailable. Historical online, login and page-view coverage cannot be assumed.'}</p>
        <p>Accounts are not individual learners. Learner metrics exclude administrators; registered accounts include inactive accounts created before the period ends. School measures group linked accounts. Active users are accounts with recorded login, page, game, quiz or feedback activity in the period, including accounts that remained signed in. Login events count sign-ins; unique logged-in users deduplicate those accounts. Active rate is active accounts divided by registered accounts, not school enrolment or attendance. Page views also include anonymous and administrator traffic. Inventory and visit-status measures follow the snapshot definitions below.</p>
        <p>No data means no usable observations for an average, not a score of zero. Small samples are indicative only; school status describes available participation evidence, not teaching quality or a ranking.</p>
        {data.limitations.length ? <ul>{data.limitations.map((text, i) => <li key={i}>{text}</li>)}</ul> : <p>No additional limitations were supplied with this snapshot.</p>}
      </section>
       <section className="report-panel" id="report-summary"><span className="admin-kicker">02 / Recorded period measures</span><h2>Summary measures</h2><div className="report-metrics">{metricLabels.map(([key, label, suffix]) => <div key={key}><span>{label}</span><strong>{reportNumber(data.metrics[key], suffix)}</strong></div>)}</div></section>
       <section className="report-panel"><span className="admin-kicker">02A / Education delivery</span><h2>Attendance and learning participation</h2><div className="report-metrics"><div><span>Rostered students</span><strong>{education.rosteredStudents}</strong></div><div><span>Rostered teachers</span><strong>{education.rosteredTeachers}</strong></div><div><span>Present attendance</span><strong>{education.attendance.present}</strong></div><div><span>Absent / excused</span><strong>{education.attendance.absent + education.attendance.excused}</strong></div><div><span>Experiment sessions</span><strong>{education.sessionCount}</strong></div><div><span>Session participants</span><strong>{education.sessionParticipantCount}</strong></div><div><span>Observed effectiveness</span><strong>{reportNumber(education.averageEffectiveness, ' / 5')}</strong></div></div></section>
       <section className="report-panel" id="report-evidence"><span className="admin-kicker">03 / Source records</span><h2>Count reconciliation and detail</h2><p className="report-note">Every count below is backed by the period records listed here. This is a saved evidence snapshot, not a live feed.</p><div className="report-detail-grid"><DetailTable title={`Accounts (${evidence.accounts.length})`} headers={['Name','School','District','Status','Created']} rows={evidence.accounts.map(r => [r.name || 'Unnamed account', r.school, r.district, r.status, reportDate(r.createdAt)])}/><DetailTable title={`Attendance (${evidence.attendance?.length || 0})`} headers={['Event','Participant','Type','Status','Recorded']} rows={(evidence.attendance || []).map(r => [r.eventTitle, r.participantName, r.kind, r.status, reportDate(r.recordedAt)])}/><DetailTable title={`Experiment sessions (${evidence.sessions?.length || 0})`} headers={['Event','Experiment','Subject','Participants','Effectiveness','Recorded']} rows={(evidence.sessions || []).map(r => [r.eventTitle, r.experimentName, r.subject, String(r.participantCount), r.effectiveness == null ? 'No rating' : `${r.effectiveness}/5`, reportDate(r.createdAt)])}/><DetailTable title={`Verified games (${evidence.games.length})`} headers={['Game','Score','XP','Time','Recorded']} rows={evidence.games.map(r => [r.game, `${r.score}/100`, `+${r.xpEarned}`, `${r.timeSpentSec}s`, reportDate(r.createdAt)])}/><DetailTable title={`Quiz attempts (${evidence.quizzes.length})`} headers={['Subject','Result','Percent','Recorded']} rows={evidence.quizzes.map(r => [r.subject, `${r.score}/${r.total}`, r.percent === null ? 'Invalid total' : `${r.percent}%`, reportDate(r.createdAt)])}/><DetailTable title={`Feedback (${evidence.feedback.length})`} headers={['Role','Rating','Comment','Recorded']} rows={evidence.feedback.map(r => [r.role, `${r.overallRating}/5`, r.comments || 'No written comment', reportDate(r.createdAt)])}/><DetailTable title={`Visits (${evidence.visits.length})`} headers={['Visit','School','Status','Requested','Scheduled']} rows={evidence.visits.map(r => [r.title, r.school, r.status, reportDate(r.requestedAt), r.scheduledDate ? reportDate(r.scheduledDate) : 'Not scheduled'])}/></div></section>
       <section className="report-panel" id="report-schools"><span className="admin-kicker">04 / School-level evidence</span><h2>School participation</h2><p className="report-note">Read sample counts and the evidence alongside each support indicator.</p>
        {!data.schools.length ? <p>No school observations are available for this snapshot.</p> : <div className="report-table-scroll"><table className="report-school-table"><caption>School account cohorts and recorded activity</caption><thead><tr><th scope="col">School / district</th><th scope="col">Accounts / active</th><th scope="col">Games</th><th scope="col">Quizzes</th><th scope="col">Feedback</th><th scope="col">Active rate</th><th scope="col">Support indicator</th></tr></thead><tbody>{data.schools.map(s => <tr key={s.key}>
          <th scope="row">{s.name}<small>{s.district || 'District not recorded'}</small></th><td>{s.accounts} accounts<small>{s.activeUsers} active users</small></td><td>{s.gamePlayers} players<small>{s.gameAttempts} attempts</small><small>Avg score: {reportNumber(s.averageGameScore)}</small></td><td>{s.quizAttempts} attempts<small>Avg: {reportNumber(s.averageQuizPercent, '%')}</small></td><td>{s.feedbackCount} responses<small>Avg: {reportNumber(s.averageFeedbackRating, ' / 5')}</small></td><td>{reportNumber(s.participationPercent, '%')}</td><td><strong>{statusLabels[s.status]}</strong><small>{s.reason}</small></td>
        </tr>)}</tbody></table></div>}
      </section>
       <div className="admin-split"><section className="report-panel" id="report-pages"><span className="admin-kicker">04 / Digital touchpoints</span><h2>Page activity</h2>{!data.pages.length ? <p>No page activity was recorded for this period.</p> : <div className="report-table-scroll"><table><caption>Recorded page views and unique visitors</caption><thead><tr><th scope="col">Page</th><th scope="col">Views</th><th scope="col">Unique visitors</th></tr></thead><tbody>{data.pages.map(p => <tr key={p.path}><th scope="row">{friendlyPage(p.path)}<small><code>{p.path}</code></small></th><td>{reportNumber(p.views)}</td><td>{reportNumber(p.uniqueVisitors)}</td></tr>)}</tbody></table></div>}</section>
      <section className="report-panel" id="report-services"><span className="admin-kicker">05 / Experience signals</span><h2>Service feedback</h2>{!data.services.length ? <p>No service feedback is available for this period.</p> : <div className="report-table-scroll"><table><caption>Service ratings and response counts</caption><thead><tr><th scope="col">Service</th><th scope="col">Average rating</th><th scope="col">Responses</th></tr></thead><tbody>{data.services.map((s, i) => <tr key={`${s.name}-${i}`}><th scope="row">{s.name}</th><td>{reportNumber(s.rating, ' / 5')}</td><td>{reportNumber(s.responses)}</td></tr>)}</tbody></table></div>}</section></div>
      <section className="report-panel" id="report-next"><span className="admin-kicker">06 / Put evidence to work</span><h2>Practical next steps</h2><p>Free, rule-based suggestions derived from this snapshot. These are not AI-generated assessments; review the evidence and local context before acting.</p>{!data.recommendations.length ? <p>No suggestions were produced from the available evidence.</p> : <ol className="report-recommendations">{data.recommendations.map((r, i) => <li key={i}><span className="report-priority">{r.priority} priority</span><h3>{r.title}</h3><p><strong>Evidence:</strong> {r.evidence}</p><p><strong>Action:</strong> {r.action}</p></li>)}</ol>}</section>
       <section className="report-panel report-signatures"><span className="admin-kicker">08 / Approval record</span><h2>Review and approval</h2><p className="report-note">This signature area is intentionally blank for the responsible administrator to complete after reviewing the evidence.</p><div className="report-signature-grid"><div><strong>Prepared by</strong><span>{cover.generatedBy}</span><i>Signature / date</i></div><div><strong>Reviewed by</strong><span>________________________________</span><i>Signature / date</i></div><div><strong>Approved by</strong><span>________________________________</span><i>Signature / date</i></div></div></section>
     </article>}
  </div>;
}
