import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../../lib/api';
import { useInvalidation } from '../../lib/invalidation';
import { Modal } from '../../components/Modal';
import { PageHero, MetricStrip, Panel, EmptyState } from '../../components/Studio';
import '../../styles/admin-workspace.css';
import { Link } from 'react-router-dom';
const blank = {title:'',schoolName:'',district:'',state:'',scheduledDate:'',expectedArrival:'',status:'REQUESTED',description:'',experimentsFinalized:false,learningMaterialsReady:false};
const statuses = ['REQUESTED','CONFIRMED','SCHEDULED','IN_PROGRESS','COMPLETED','CANCELLED'];
export default function Events() {
  const [items,setItems] = useState<any[]>([]), [regs,setRegs] = useState<any[]>([]);
  const [editing,setEditing] = useState<any>(null), [form,setForm] = useState<any>(blank);
  const [loading,setLoading] = useState(true), [saving,setSaving] = useState(false), [busy,setBusy] = useState('');
  const [error,setError] = useState(''), [formError,setFormError] = useState('');
  const [query,setQuery] = useState(''), [status,setStatus] = useState('ALL');
  const load = async () => { setLoading(true); setError(''); try { const [a,b] = await Promise.all([api.get('/events'),api.get('/events/registrations/all')]); setItems(a.data); setRegs(b.data); } catch(e:any) { setError(e.response?.data?.message || 'Could not load visits and registrations.'); } finally { setLoading(false); } };
  useEffect(() => { void load(); },[]);
  useInvalidation(['events','registrations'], () => { void load(); });
  const save = async (e:FormEvent) => { e.preventDefault(); setSaving(true); setFormError(''); try { const payload = {...form,scheduledDate:form.scheduledDate ? new Date(form.scheduledDate).toISOString() : null}; await (editing.id === 'new' ? api.post('/events',payload) : api.put(`/events/${editing.id}`,payload)); setEditing(null); void load(); } catch(e:any) { setFormError(e.response?.data?.message || 'Could not save this event.'); } finally { setSaving(false); } };
  const regStatus = async (id:string,status:string) => { setBusy(id); setError(''); try { await api.put(`/events/registrations/${id}`,{status}); await load(); } catch(e:any) { setError(e.response?.data?.message || 'Could not update registration.'); } finally { setBusy(''); } };
  const cancelEvent = async (event:any) => { if (!window.confirm(`Cancel ${event.title}? Its registrations and history will be preserved.`)) return; setBusy(event.id); setError(''); try { await api.put(`/events/${event.id}`,{status:'CANCELLED'}); await load(); } catch(e:any) { setError(e.response?.data?.message || 'Could not cancel this event.'); } finally { setBusy(''); } };
  const open = (event:any) => { setFormError(''); setEditing(event); const date = event.scheduledDate ? new Date(event.scheduledDate) : null; const localDate = date ? new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0,16) : ''; setForm(event.id === 'new' ? blank : {...event,scheduledDate:localDate}); };
  const shown = items.filter(e => (status === 'ALL' || e.status === status) && `${e.title} ${e.schoolName} ${e.district}`.toLowerCase().includes(query.toLowerCase()));
  return <div className="admin-workspace">
    <PageHero eyebrow="Administration / field operations" title="From request to discovery." description="Plan laboratory visits and coordinate the schools joining each event." actions={<button className="primary" onClick={() => open({id:'new'})}>+ Add event</button>} />
    <MetricStrip items={[{label:'School visits',value:loading ? '—' : items.length},{label:'Completed visits',value:loading ? '—' : items.filter(e => e.status === 'COMPLETED').length},{label:'Awaiting confirmation',value:loading ? '—' : items.filter(e => e.status === 'REQUESTED').length},{label:'In progress',value:loading ? '—' : items.filter(e => e.status === 'IN_PROGRESS').length},{label:'Pending registrations',value:loading ? '—' : regs.filter(r => r.status === 'PENDING').length}]} />
    {error && <div className="error" role="alert">{error} <button onClick={load}>Retry</button></div>}
     <Panel title="Visit schedule" subtitle="Review destinations, dates and current status.">
      <div className="admin-toolbar"><label>Search visits<input value={query} onChange={e => setQuery(e.target.value)} placeholder="Event, school or district" /></label><label>Visit status<select value={status} onChange={e => setStatus(e.target.value)}><option value="ALL">All statuses</option>{statuses.map(s => <option key={s}>{s}</option>)}</select></label></div>
       {loading ? <p role="status">Loading visits…</p> : !shown.length ? <EmptyState title="No visits found" description="Adjust your filters or create a school visit."/> : <div className="table-card"><table><thead><tr><th>Visit / destination</th><th>Scheduled date</th><th>Status</th><th>Registrations</th><th>Manage</th></tr></thead><tbody>{shown.map(e => <tr key={e.id}><td><strong>{e.title}</strong><small>{e.schoolName} · {e.district || 'District not recorded'}</small></td><td>{e.scheduledDate ? new Date(e.scheduledDate).toLocaleString() : 'Not scheduled'}{e.expectedArrival && <small>Arrival: {e.expectedArrival}</small>}</td><td><span className={`pill ${e.status === 'COMPLETED' ? 'pill-success' : ''}`}>{e.status}</span>{e.completionRequests?.some((r:any) => r.status === 'REQUESTED') && <small>School completion requested</small>}</td><td>{e._count?.registrations || 0}</td><td><div className="actions"><button onClick={() => open(e)}>Edit visit</button><Link to={`/admin/education?event=${encodeURIComponent(e.id)}`}>Readiness & delivery</Link>{!['COMPLETED','CANCELLED','IN_PROGRESS'].includes(e.status) && <button className="danger" disabled={busy === e.id} onClick={() => void cancelEvent(e)}>Cancel</button>}</div></td></tr>)}</tbody></table></div>}
    </Panel>
    <Panel title="Registration desk" subtitle="Approve or reject participation requests for each visit.">
      {loading ? <p role="status">Loading registrations…</p> : !regs.length ? <EmptyState title="No registrations yet" description="School registration requests will appear here."/> : <div className="table-card"><table><thead><tr><th>School contact</th><th>Event</th><th>Status</th><th>Decision</th></tr></thead><tbody>{regs.map(r => <tr key={r.id}><td><strong>{r.user?.name}</strong><small>{r.user?.schoolName || r.event?.schoolName || '—'}</small></td><td>{r.event?.title}</td><td><span className="pill">{r.status}</span></td><td><div className="actions"><button disabled={!!busy} onClick={() => regStatus(r.id,'APPROVED')}>{busy === r.id ? 'Updating…' : 'Approve'}</button><button disabled={!!busy} className="danger" onClick={() => regStatus(r.id,'REJECTED')}>Reject</button></div></td></tr>)}</tbody></table></div>}
    </Panel>
    {editing && <Modal title={editing.id === 'new' ? 'Create school visit' : 'Edit school visit'} onClose={() => { if (!saving) setEditing(null); }}>
      <form className="admin-form" onSubmit={save}>
        {formError && <div className="error admin-full" role="alert">{formError}</div>}
        <h3 className="admin-full">Visit destination</h3>
        {[['title','Event title'],['schoolName','School name'],['district','District'],['state','State']].map(([key,label]) => <label key={key}>{label}<input required={key === 'title' || key === 'schoolName'} minLength={key === 'title' || key === 'schoolName' ? 2 : undefined} value={form[key] || ''} onChange={e => setForm({...form,[key]:e.target.value})}/></label>)}
        <h3 className="admin-full">Scheduling & status</h3>
        <label>Scheduled date (local time)<input type="datetime-local" value={form.scheduledDate || ''} onChange={e => setForm({...form,scheduledDate:e.target.value})}/></label>
        <label>Expected arrival<input value={form.expectedArrival || ''} onChange={e => setForm({...form,expectedArrival:e.target.value})}/></label>
        <label>Status<select value={form.status} onChange={e => setForm({...form,status:e.target.value})}>{statuses.map(s => <option key={s} disabled={['IN_PROGRESS'].includes(s) && form.status!==s}>{s}</option>)}</select></label>
        <h3 className="admin-full">Visit readiness</h3>
        <p className="admin-full">Starting and completing visits is handled in the safe delivery workflow: assign an active experiment, record safety and materials evidence, then use Start event followed by Complete event. <Link to={editing.id === 'new' ? '/admin/education' : `/admin/education?event=${encodeURIComponent(editing.id)}`}>Open Educational delivery →</Link></p>
        <label className="admin-full">Description<textarea rows={4} value={form.description || ''} onChange={e => setForm({...form,description:e.target.value})}/></label>
        <div className="admin-form-actions admin-full"><button type="button" disabled={saving} onClick={() => setEditing(null)}>Cancel</button><button className="primary" disabled={saving}>{saving ? 'Saving…' : 'Save event'}</button></div>
      </form>
    </Modal>}
  </div>;
}
