import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { useInvalidation } from '../../lib/invalidation';
import { PageHero, MetricStrip, Panel, EmptyState } from '../../components/Studio';
import '../../styles/operations.css';

export default function Status() {
  const [items,setItems] = useState<any[]>([]);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState('');
  function load(silent = false) {if (!silent) setLoading(true);setError('');api.get('/events/my-registrations').then(r=>setItems(r.data)).catch(()=>{if (!silent) setError('Registration status could not be loaded.');}).finally(()=>setLoading(false));}
  useInvalidation(['events','registrations'], () => load(true));
  useEffect(() => { load(); },[]);
  return <div className="ops-page"><PageHero eyebrow="YOUR VISITS · REGISTRATION STATUS" title="Know where things stand." description="Registration decisions, event schedules, and expected arrival details. Each update below reflects the information currently recorded by the team." accent="green" actions={<Link className="ops-link" to="/user/events">Explore events ↗</Link>} />
    <MetricStrip items={[{label:'Your registrations',value:loading?'…':error?'—':items.length},{label:'Events with a date',value:loading?'…':error?'—':items.filter(r=>r.event?.scheduledDate).length,detail:'A date does not imply registration approval'},{label:'Arrival details provided',value:loading?'…':error?'—':items.filter(r=>r.event?.expectedArrival).length}]} />
    {loading ? <p className="ops-loading" role="status">Loading your registrations…</p> : error ? <div className="ops-alert" role="alert">{error} <button onClick={() => load()}>Try again</button></div> : !items.length ? <EmptyState title="No registrations yet" description="Register for an event to see its status and schedule here." action={<Link to="/user/events">Find an event →</Link>} /> : items.map(r => {const e=r.event || {};return <Panel key={r.id} title={e.title || 'Event registration'} subtitle={e.schoolName || 'School not specified'} action={<span className="ops-badge">Event: {e.status || 'Not provided'}</span>}><div className="ops-status-grid"><ol className="ops-timeline"><li><span className="ops-timeline-dot"/><div><span className="ops-kicker">REGISTRATION RECORD</span><h3>{r.status || 'Status not provided'}</h3><p>{r.createdAt ? `Submitted ${new Date(r.createdAt).toLocaleDateString()}` : 'Registration recorded for your account.'}</p></div></li><li><span className={`ops-timeline-dot ${e.scheduledDate ? '' : 'is-unset'}`}/><div><span className="ops-kicker">EVENT SCHEDULE</span><h3>{e.scheduledDate ? new Date(e.scheduledDate).toLocaleDateString(undefined,{dateStyle:'long'}) : 'Date not scheduled'}</h3><p>Schedule is separate from your registration decision.</p></div></li><li><span className={`ops-timeline-dot ${e.expectedArrival ? '' : 'is-unset'}`}/><div><span className="ops-kicker">EXPECTED ARRIVAL</span><h3>{e.expectedArrival || 'Not provided'}</h3><p>{e.expectedArrival ? 'Expected time supplied with the event.' : 'Check back for details from the event team.'}</p></div></li></ol><aside className="ops-status-note"><span className="ops-kicker">EVENT BRIEF</span><p>{e.description || 'No event description has been provided.'}</p>{r.notes && <><h4>Your registration notes</h4><p>{r.notes}</p></>}<Link to="/user/events">Back to event calendar →</Link></aside></div></Panel>;})}
  </div>;
}
