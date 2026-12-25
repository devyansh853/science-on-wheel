import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { useInvalidation } from '../../lib/invalidation';
import { Modal } from '../../components/Modal';
import { PageHero, Panel, EmptyState } from '../../components/Studio';
import '../../styles/operations.css';

export default function Events() {
  const [events,setEvents] = useState<any[]>([]);
  const [registered,setRegistered] = useState<string[]>([]);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState('');
  const [submitError,setSubmitError] = useState('');
  const [message,setMessage] = useState('');
  const [query,setQuery] = useState('');
  const [status,setStatus] = useState('ALL');
  const [notes,setNotes] = useState('');
  const [selected,setSelected] = useState<any>(null);
  const [pending,setPending] = useState(false);
  function load(silent = false) {
    if (!silent) setLoading(true);
    setError('');
    const cacheBust = Date.now();
    Promise.all([api.get('/events', { params: { _refresh: cacheBust } }),api.get('/events/my-registrations', { params: { _refresh: cacheBust } })]).then(([e,r]) => {setEvents(e.data);setRegistered(r.data.map((item:any) => item.eventId || item.event?.id));})
      .catch(() => { if (!silent) setError('Events could not be loaded. Please try again.'); }).finally(() => setLoading(false));
  }
  useInvalidation(['events','registrations'], () => load(true));
  useEffect(() => { load(); const refresh = () => load(true); window.addEventListener('focus', refresh); document.addEventListener('visibilitychange', refresh); const timer = window.setInterval(() => load(true), 30000); return () => { window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', refresh); window.clearInterval(timer); }; },[]);
  async function register(event: FormEvent) {
    event.preventDefault(); if (!selected || pending) return;
    setPending(true); setSubmitError('');
    try { await api.post(`/events/${selected.id}/register`,{notes}); setRegistered(ids => [...ids,selected.id]); setMessage(`Registration for “${selected.title}” submitted. Check Event Status for updates.`); setSelected(null); setNotes(''); }
    catch(e:any) {setSubmitError(e.response?.data?.message || 'Registration failed. Please try again.');}
    finally {setPending(false);}
  }
  const filtered = events.filter(e => (status === 'ALL' || e.status === status) && `${e.title} ${e.schoolName || ''} ${e.description || ''}`.toLowerCase().includes(query.toLowerCase().trim()));
  return <div className="ops-page"><PageHero eyebrow="EXPERIENCES · EVENT CALENDAR" title="Make room for discovery." description="Explore Science on Wheel events and request participation for your school. Dates and event updates come from the event team." accent="cyan" actions={<Link className="ops-link" to="/user/status">Your registrations →</Link>} />
    {message && <div className="ops-success" role="status">{message}</div>}
    <Panel title="Find your next science session" subtitle="Search the live event listings and narrow by event status."><div className="ops-toolbar"><label>Search events<input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Event title or school…" /></label><label>Event status<select value={status} onChange={e=>setStatus(e.target.value)}><option value="ALL">All statuses</option>{Array.from(new Set(events.map(e=>e.status))).map(s=><option key={s}>{s}</option>)}</select></label><span className="ops-result-count" aria-live="polite">{loading ? 'Loading…' : error ? 'Unavailable' : `${filtered.length} events`}</span></div></Panel>
    {loading ? <p role="status" className="ops-loading">Loading event calendar…</p> : error ? <div className="ops-alert" role="alert">{error} <button onClick={() => load()}>Try again</button></div> : filtered.length ? <div className="ops-event-grid">{filtered.map(e => {
      const isRegistered = registered.includes(e.id); const closed = ['CANCELLED','COMPLETED'].includes(e.status);
      return <article className="ops-event" key={e.id}><div className="ops-event-top"><span className="ops-kicker">SCIENCE ON WHEEL</span><span className="ops-badge">{e.status}</span></div><div className="ops-event-date">{e.scheduledDate ? new Date(e.scheduledDate).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'}) : 'Date to be announced'}</div><h2>{e.title}</h2><p className="ops-event-school">{e.schoolName || 'School not specified'}</p><p className="ops-event-description">{e.description || 'View the event summary and add any notes when you register.'}</p><div className="ops-event-footer"><span>{e.expectedArrival ? `Expected arrival: ${e.expectedArrival}` : 'Arrival not provided'}</span><button className="primary" disabled={isRegistered || closed} onClick={()=>{setSelected(e);setNotes('');setSubmitError('');}}>{isRegistered ? 'Registered' : closed ? 'Closed' : 'Register ↗'}</button></div></article>;
    })}</div> : <EmptyState title={events.length ? 'No matching events' : 'The calendar is quiet'} description={events.length ? 'Try a different search or event status.' : 'New event listings will appear here when they are available.'} />}
    {selected && <Modal title="Request event participation" onClose={()=>{if(!pending)setSelected(null);}}><form className="ops-form" onSubmit={register}><div className="ops-selected-event"><span className="ops-kicker">SELECTED EVENT</span><h3>{selected.title}</h3><p>{selected.schoolName || 'School not specified'} · {selected.scheduledDate ? new Date(selected.scheduledDate).toLocaleDateString() : 'Date to be announced'}</p><span className="ops-badge">{selected.status}</span></div><p className="ops-muted">Submitting creates a registration request. It does not confirm approval or a bus arrival time.</p><label>Registration notes <span className="ops-muted">(optional)</span><textarea rows={4} value={notes} disabled={pending} onChange={e=>setNotes(e.target.value)} placeholder="Share any information for the event team…" /></label>{submitError && <div className="ops-alert" role="alert">{submitError}</div>}<div className="ops-form-actions"><button type="button" disabled={pending} onClick={()=>setSelected(null)}>Cancel</button><button className="primary" type="submit" disabled={pending}>{pending ? 'Submitting…' : 'Submit registration'}</button></div></form></Modal>}
  </div>;
}
