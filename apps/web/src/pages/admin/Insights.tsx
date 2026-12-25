import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { useInvalidation } from '../../lib/invalidation';
import { EmptyState, MetricStrip, PageHero, Panel } from '../../components/Studio';
import { currentReportMonth, reportDate, reportError, reportNumber, type ReportData } from './reportHelpers';
import '../../styles/admin-workspace.css';
import '../../styles/insights.css';

type Outcome = { pairs: number; validReviews: number; unmatchedParticipantEvents: number; prePercent: number | null; postPercent: number | null; changePoints: number | null; method: string };
type School = { school: string; participants: number; present: number; attendanceRecords: number; completedEvents: number; requestedEvents: number; score: number; evidenceCoverage: number; priority: string; actions: string[]; outcome: Outcome };
type Education = { metrics: Record<string, number | null>; outcome: Outcome; schools: School[]; trends: { month: string; events: number; present: number; outcome: Outcome }[]; formula: string; limitations: string[] };
type Plan = { eventId: string; title: string; school: string; scheduledDate: string | null; durationMins: number; subjects: string[]; steps: string[]; activities: { name: string; subject: string; targetGrade: string | null; durationMins: number; objectives: string }[]; catalogueOptions: { id: string; name: string; subject: string; classRange: string | null }[]; candidateGroups: { school: string; subject: string | null; count: number; sameSchool: boolean; subjectMatch: boolean; score: number }[]; materials: { experiment: string; text: string; safety: string | null; quantity: null }[] };
type Insight = { generatedAt: string; period: { month: string; isPartial: boolean }; education: Education; forecast: { targetMonth: string; estimate: number | null; status: string; knownMonths: number; requiredMonths: number; meanAbsoluteError: number | null; backtestWindows: number; method: string; history: { month: string; requests: number | null }[] }; plans: Plan[]; planningNotes: string[] };
type Metadata = { id: string; month: string; kind: string; generatedAt: string };
type Snapshot = Metadata & { data: ReportData & { education: Education; period: ReportData['period'] & { label?: string } } };
const metricName = (key: string) => key.replace(/([A-Z])/g, ' $1').replace(/^./, s => s.toUpperCase());

function EducationEvidence({ data }: { data: Education }) {
  return <>
    <MetricStrip items={[{ label: 'Actual participants', value: reportNumber(data.metrics.uniquePresentParticipants), detail: 'Distinct profiles marked PRESENT' }, { label: 'Present visit records', value: reportNumber(data.metrics.presentVisits), detail: 'A person may attend multiple visits' }, { label: 'Session effectiveness', value: reportNumber(data.metrics.averageEffectiveness, ' / 5'), detail: `${data.metrics.ratedSessions} valid recorded staff ratings` }, { label: 'Paired learning change', value: reportNumber(data.outcome.changePoints, ' pp'), detail: `${data.outcome.pairs} matched participant–event pairs` }]} />
    <Panel title="Learning evidence, paired carefully" subtitle="Reviewed PRE_VISIT and POST_VISIT work linked to the same participant and event.">
      <div className="insights-pair"><div><span>Before visit</span><strong>{reportNumber(data.outcome.prePercent, '%')}</strong></div><span aria-hidden="true">→</span><div><span>After visit</span><strong>{reportNumber(data.outcome.postPercent, '%')}</strong></div><div><span>Reviewed scores</span><strong>{data.outcome.validReviews}</strong></div><div><span>Unpaired records¹</span><strong>{data.outcome.unmatchedParticipantEvents}</strong></div></div>
      <p>{data.outcome.method}</p><small>¹ Participant–event groups missing one reviewed phase. A missing outcome is not zero. These results do not establish programme impact.</small>
    </Panel>
    <Panel title="School support priorities" subtitle="Evidence-led review order, with missing data made visible.">
      <p>{data.metrics.schoolsWithPresentAttendance} of {data.metrics.schoolsObserved} observed schools have present-attendance records; {data.metrics.schoolsWithoutRecordedService} have no completed visit or present record in this period. These are service-coverage review opportunities, not geographic route recommendations.</p>
      <p className="insights-formula">{data.formula}</p>
      {!data.schools.length ? <EmptyState title="No school evidence yet" description="Create participant profiles and record visit attendance to start building service coverage." /> : <div className="insights-scroll"><table><caption>Support review ranking for the selected service period</caption><thead><tr><th>Rank / school</th><th>Score / coverage</th><th>Attendance evidence</th><th>Service / learning evidence</th><th>Suggested support</th></tr></thead><tbody>{data.schools.map((school, index) => <tr key={school.school}><th scope="row"><span className="insights-badge">{index + 1} · {school.priority}</span><strong>{school.school}</strong><small>{school.participants} active profiles recorded by period end</small></th><td><strong>{school.score}/100</strong><small>{school.evidenceCoverage}% components supported</small></td><td>{school.present} present / {school.attendanceRecords} recorded<small>Participant–visit records, not enrolment</small></td><td>{school.completedEvents} completed · {school.requestedEvents} requested<small>{school.outcome.pairs} paired outcomes · post {reportNumber(school.outcome.postPercent, '%')}</small></td><td><ul>{school.actions.map(action => <li key={action}>{action}</li>)}</ul></td></tr>)}</tbody></table></div>}
    </Panel>
    <Panel title="Service and learning trends" subtitle="Recorded service months only. Annual snapshots show the within-year comparison.">
      {!data.trends.length ? <p>No visit observations in this period.</p> : <div className="insights-scroll"><table><thead><tr><th>Month</th><th>Visits</th><th>Present records</th><th>Pairs</th><th>Before → after</th><th>Change</th></tr></thead><tbody>{data.trends.map(row => <tr key={row.month}><th>{row.month}</th><td>{row.events}</td><td>{row.present}</td><td>{row.outcome.pairs}</td><td>{reportNumber(row.outcome.prePercent, '%')} → {reportNumber(row.outcome.postPercent, '%')}</td><td>{reportNumber(row.outcome.changePoints, ' pp')}</td></tr>)}</tbody></table></div>}
      <details><summary>Coverage, cohort and interpretation notes</summary><ul>{data.limitations.map(text => <li key={text}>{text}</li>)}</ul><div className="insights-detail-grid">{Object.entries(data.metrics).map(([key, value]) => <div key={key}><span>{metricName(key)}</span><strong>{reportNumber(value)}</strong></div>)}</div></details>
    </Panel>
  </>;
}

export default function Insights() {
  const [month, setMonth] = useState(currentReportMonth), [data, setData] = useState<Insight | null>(null), [loading, setLoading] = useState(false), [error, setError] = useState(''), [retry, setRetry] = useState(0);
  const [period, setPeriod] = useState<'DAILY' | 'ANNUAL'>('DAILY');
  const [date, setDate] = useState(() => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10));
  const [year, setYear] = useState(() => currentReportMonth().slice(0, 4));
  const [history, setHistory] = useState<Metadata[]>([]), [historyError, setHistoryError] = useState('');
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null), [selected, setSelected] = useState('');
  const [busy, setBusy] = useState(''), [reportLoading, setReportLoading] = useState(false), [actionError, setActionError] = useState(''), [historyRevision, setHistoryRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError(''); setData(null);
    api.get<Insight>('/insights', { params: { month }, signal: controller.signal }).then(r => { if (!controller.signal.aborted) setData(r.data); }).catch(err => { if (!controller.signal.aborted) setError(reportError(err, 'Could not load insights.')); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [month, retry]);
  useInvalidation('*', () => setRetry(r => r + 1));
  useEffect(() => {
    const controller = new AbortController(); setHistoryError('');
    api.get<{ reports: Metadata[] }>('/insights/reports', { signal: controller.signal }).then(r => { if (!controller.signal.aborted) setHistory(r.data.reports); }).catch(err => { if (!controller.signal.aborted) setHistoryError(reportError(err, 'Could not load period history.')); });
    return () => controller.abort();
  }, [historyRevision]);
  useEffect(() => {
    const controller = new AbortController(); setSnapshot(null); setActionError('');
    if (!selected) { setReportLoading(false); return; }
    setReportLoading(true);
    api.get<Snapshot>(`/insights/reports/${encodeURIComponent(selected)}`, { signal: controller.signal }).then(r => { if (!controller.signal.aborted) setSnapshot(r.data); }).catch(err => { if (!controller.signal.aborted) setActionError(reportError(err, 'Could not read this snapshot.')); }).finally(() => { if (!controller.signal.aborted) setReportLoading(false); });
    return () => controller.abort();
  }, [selected]);
  const generate = async () => {
    setBusy('generate'); setActionError('');
    try { const r = await api.post<Snapshot>('/insights/reports', { period, date, year }); setSelected(r.data.id); setHistoryRevision(n => n + 1); }
    catch (err) { setActionError(reportError(err, 'Could not generate a snapshot.')); }
    finally { setBusy(''); }
  };
  const download = async (format: 'csv' | 'json') => {
    if (!snapshot) return; setBusy(format); setActionError('');
    try {
      const r = await api.get(`/insights/reports/${encodeURIComponent(snapshot.id)}/download`, { params: { format }, responseType: 'blob' });
      const url = URL.createObjectURL(r.data), link = document.createElement('a'); link.href = url; link.download = `science-evidence-${snapshot.month}.${format}`; document.body.appendChild(link);
      try { link.click(); } finally { link.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 1000); }
    } catch (err) { setActionError(reportError(err, 'Could not export the snapshot.')); }
    finally { setBusy(''); }
  };
  return <div className="admin-workspace insights-page">
    <PageHero eyebrow="Administration / evidence & planning" title="From evidence to the next visit." description="Understand actual participation, review school support needs and prepare a practical next step. Every recommendation is a transparent preview for administrator review." accent="green" actions={<><Link className="btn" to="/admin/reports">Monthly reports</Link><a className="btn" href="#insights-period-reports">Daily & annual snapshots</a></>} />
    <div className="insights-toolbar"><label>Service evidence month (IST)<input type="month" value={month} max={currentReportMonth()} onChange={e => { if (e.target.value) setMonth(e.target.value); }} /></label><button disabled={loading} onClick={() => setRetry(n => n + 1)}>Refresh evidence</button><span>Planning and forecasts use current records. Historical evidence uses the selected service period.</span></div>
    {loading && <p role="status">Loading recorded evidence…</p>}{error && <p role="alert">{error} <button onClick={() => setRetry(n => n + 1)}>Retry</button></p>}
    {data && <>
      <p className="insights-meta">Evidence: {data.period.month}{data.period.isPartial ? ' · period to date' : ''} · Generated {reportDate(data.generatedAt)} IST</p>
      <EducationEvidence data={data.education} />
      <Panel title="Next-month demand baseline" subtitle="Local moving average of recorded visit requests. No trained model or paid API.">
        <MetricStrip items={[{ label: `Requests · ${data.forecast.targetMonth}`, value: reportNumber(data.forecast.estimate), detail: data.forecast.status === 'BASELINE_READY' ? 'Three-completed-month arithmetic mean' : 'Missing history — latest 3 complete buckets required' }, { label: 'Source coverage', value: `${data.forecast.knownMonths}/12`, detail: 'Completed months with observed records' }, { label: 'Rolling forecast error', value: reportNumber(data.forecast.meanAbsoluteError), detail: `${data.forecast.backtestWindows} valid two-month-horizon windows · MAE in requests` }]} />
        <p>{data.forecast.method}</p><p>Months without requests are treated as missing collection evidence, not zero demand. A mean is a planning baseline, not a capacity commitment. No error estimate appears until comparable historical windows exist.</p>
        <div className="insights-months" aria-label="Completed monthly request history">{data.forecast.history.map(bucket => <div key={bucket.month}><span>{bucket.month}</span><strong>{bucket.requests ?? '—'}</strong><small>{bucket.requests === null ? 'Missing evidence' : 'Recorded requests'}</small></div>)}</div>
      </Panel>
      <Panel title="Educational event plan previews" subtitle="Programme-led activities, teacher candidate groups and materials preparation. Review and apply manually." action={<Link to="/admin/education">Open educational operations →</Link>}>
        {!data.plans.length ? <EmptyState title="No open event plans to review" description="Upcoming or undated requested, confirmed and scheduled events will appear here once recorded." /> : <div className="insights-plans">{data.plans.map(plan => <details key={plan.eventId} className="insights-plan"><summary><strong>{plan.title}</strong><span>{plan.school} · {plan.scheduledDate ? reportDate(plan.scheduledDate) : 'Date to confirm'} · Preview</span></summary><div className="insights-plan-body"><ol>{plan.steps.map(step => <li key={step}>{step}</li>)}</ol><h3>Activity plan</h3>{plan.activities.length ? <><p>{plan.durationMins} planned minutes · {plan.subjects.join(', ')}</p><ul>{plan.activities.map((activity, i) => <li key={i}><strong>{activity.name}</strong> · {activity.subject} · {activity.durationMins} min · Grade {activity.targetGrade || 'to confirm'}<p>{activity.objectives}</p></li>)}</ul></> : <><p>No programme is saved. Catalogue options below are alphabetically ordered, not pedagogical matches; confirm grade and learning objectives first.</p><ul>{plan.catalogueOptions.map(option => <li key={option.id}>{option.name} · {option.subject} · {option.classRange || 'Grade not recorded'}</li>)}</ul></>}
          <h3>Teacher allocation candidates</h3><p>Active TEACHER profile groups only. Match score: 60 subject + 40 school. Confirm individual availability and consent manually.</p>{!plan.candidateGroups.length ? <p>No matching teacher profiles. Register subject and school information before allocating.</p> : <ul>{plan.candidateGroups.map((group, i) => <li key={i}><strong>{group.school}</strong> · {group.subject || 'Subject missing'} · {group.count} profiles · {group.score}/100 match ({[group.subjectMatch && 'subject', group.sameSchool && 'school'].filter(Boolean).join(' + ')})</li>)}</ul>}
          <h3>Material-demand preparation</h3><p>Text checklist from saved programme experiments. Quantities and inventory are unavailable; this is not a chemical inventory or procurement estimate.</p>{!plan.materials.length ? <p>Add a programme to identify material references.</p> : plan.materials.map((material, i) => <div className="insights-material" key={i}><strong>{material.experiment}</strong><p>{material.text || 'Materials not recorded.'}</p><small>Quantity: unavailable{material.safety ? ` · Safety: ${material.safety}` : ''}</small></div>)}</div></details>)}</div>}
        <details><summary>Planning method and limits</summary><ul>{data.planningNotes.map(text => <li key={text}>{text}</li>)}</ul></details>
      </Panel>
    </>}
    <section id="insights-period-reports"><Panel title="Daily & annual saved reports" subtitle="Saved Asia/Kolkata snapshots with exportable account activity, service participation and reviewed outcomes. Latest 100 snapshots are listed; monthly reports remain in Reports.">
      <div className="insights-toolbar"><label>Period<select value={period} onChange={e => setPeriod(e.target.value as 'DAILY' | 'ANNUAL')}><option value="DAILY">Daily</option><option value="ANNUAL">Annual</option></select></label>{period === 'DAILY' ? <label>Date (IST)<input type="date" value={date} onChange={e => setDate(e.target.value)} /></label> : <label>Year<input type="number" min="1900" max={currentReportMonth().slice(0, 4)} value={year} onChange={e => setYear(e.target.value)} /></label>}<button disabled={!!busy} onClick={generate}>{busy === 'generate' ? 'Saving snapshot…' : 'Generate saved report'}</button></div>
      <label>Saved daily / annual snapshot<select value={selected} disabled={!!busy} onChange={e => setSelected(e.target.value)}><option value="">Choose a saved snapshot…</option>{selected && !history.some(h => h.id === selected) && <option value={selected}>New snapshot</option>}{history.map(h => <option key={h.id} value={h.id}>{h.month} · {h.kind.replace('ON_DEMAND_', '')} · {reportDate(h.generatedAt)}</option>)}</select></label>
      {historyError && <p role="alert">{historyError} <button onClick={() => setHistoryRevision(n => n + 1)}>Retry history</button></p>}{actionError && <p role="alert">{actionError}</p>}{reportLoading && <p role="status">Reading saved snapshot…</p>}
      {snapshot && <div className="insights-snapshot"><h3>{snapshot.data.title}</h3><p>{snapshot.data.period.label} · {snapshot.data.period.isPartial ? 'Partial period' : 'Complete period'} · {reportDate(snapshot.data.period.start)} — {reportDate(snapshot.data.period.end)} IST (end exclusive)</p><p>Saved {reportDate(snapshot.generatedAt)} IST · Snapshot {snapshot.id}</p><div className="insights-toolbar"><button disabled={!!busy} onClick={() => download('csv')}>Export CSV</button><button disabled={!!busy} onClick={() => download('json')}>Export JSON</button></div><div className="insights-detail-grid">{Object.entries(snapshot.data.metrics).map(([key, value]) => <div key={key}><span>{metricName(key)}</span><strong>{reportNumber(value)}</strong></div>)}</div><details><summary>Account report definitions</summary><ul>{snapshot.data.limitations.map(text => <li key={text}>{text}</li>)}</ul><p>Full account-school, page, rating and recommendation breakdowns are included in CSV and JSON exports.</p></details><EducationEvidence data={snapshot.data.education} /></div>}
    </Panel></section>
  </div>;
}
