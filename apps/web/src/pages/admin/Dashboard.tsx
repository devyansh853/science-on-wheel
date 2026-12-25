import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../lib/api';
import { useInvalidation, useRealtimeStatus } from '../../lib/invalidation';
import { Modal } from '../../components/Modal';
import { PageHero, MetricStrip, Panel } from '../../components/Studio';
import ReportDashboardWidget from './ReportDashboardWidget';
import '../../styles/admin-workspace.css';

const blank = { username: '', name: '', email: '', password: '', role: 'USER', schoolName: '', udiseCode: '', district: '', phone: '' };
export default function Dashboard() {
  const navigate = useNavigate();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const connected = useRealtimeStatus();
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState(blank);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [message, setMessage] = useState('');
  const load = () => { setLoading(true); setError(''); api.get('/dashboard/admin').then(r => setData(r.data)).catch(e => setError(e.response?.data?.message || 'Dashboard could not be loaded.')).finally(() => setLoading(false)); };
  useEffect(() => { load(); }, []);
  useInvalidation('*', load);
  const save = async (e: FormEvent) => {
    e.preventDefault(); setSaving(true); setFormError('');
    try { await api.post('/users', form); setAdding(false); setForm(blank); setMessage('User account created successfully.'); load(); }
    catch (e: any) { setFormError(e.response?.data?.message || 'Could not create this account.'); }
    finally { setSaving(false); }
  };
  const count = (status: string) => data ? (data.eventStatus?.find((s: any) => s.status === status)?._count?._all ?? 0) : '—';
  return <div className="admin-workspace">
    <PageHero eyebrow="Administration / overview" title="Make the next visit count." description="Your operational command center for school access, mobile laboratory visits and learning evidence." actions={<><button className="primary" onClick={() => { setFormError(''); setAdding(true); }}>+ Add user / coordinator</button><button onClick={() => navigate('/admin/events')}>Manage visits →</button><span className="pill" role="status">{connected ? '● Live sync connected' : '○ Live sync disconnected'}</span></>} />
    {message && <div className="success" role="status">{message}</div>}
    {error && <div className="error" role="alert">{error} <button onClick={load}>Retry</button></div>}
    {loading && <p role="status" className="admin-status">Refreshing operational totals…</p>}
     <MetricStrip items={[{label:'Registered accounts',value:data?.users ?? '—',detail:'All user accounts'},{label:'Student accounts',value:data?.accountTypes?.students ?? '—',detail:`${data?.accountTypes?.activity?.students?.games ?? 0} games · ${data?.accountTypes?.activity?.students?.quizzes ?? 0} quizzes`},{label:'School accounts',value:data?.accountTypes?.schools ?? '—',detail:`${data?.accountTypes?.activity?.schools?.games ?? 0} games · ${data?.accountTypes?.activity?.schools?.quizzes ?? 0} quizzes`},{label:'Visits',value:data?.events ?? '—',detail:'Across all statuses'}]} />
    <div className="admin-split">
      <Panel title="Visit operations" subtitle="Move requests through the visit lifecycle." action={<button onClick={() => navigate('/admin/events')}>Open schedule</button>}>
        <div className="admin-priorities">{[['REQUESTED','Review incoming requests','Confirm school needs and availability.'],['CONFIRMED','Prepare confirmed visits','Coordinate the next scheduling step.'],['SCHEDULED','Scheduled laboratory tours','Review itinerary and arrival details.'],['IN_PROGRESS','Visits in progress','Keep the visit status up to date.'],['COMPLETED','Completed visits','Review feedback and participation.']].map(([status,title,detail]) => <button className="admin-priority" key={status} onClick={() => navigate('/admin/events')}><span><strong>{title}</strong><small>{detail}</small></span><b>{count(status)}</b><span aria-hidden="true">↗</span></button>)}</div>
      </Panel>
      <ReportDashboardWidget />
    </div>
    <Panel title="Learning & access workbench" subtitle="Keep the programme ready for the next school.">
      <div className="admin-launch-grid">{[['users','School directory','Review registration profiles and account access',data?.users],['experiments','Experiment library','Maintain practical activities and safety notes',data?.experiments],['quizzes','Question bank','Connect assessments to the learning catalogue',data?.quizzes],['feedback','School feedback','Read the experience behind the numbers',data?.feedback]].map(([route,title,description,value]) => <button key={route} className="admin-launch" onClick={() => navigate(`/admin/${route}`)}><span className="admin-kicker">{value ?? '—'} records</span><strong>{title}</strong><small>{description}</small><span aria-hidden="true">Open workspace →</span></button>)}</div>
    </Panel>
    {adding && <Modal title="Create user / school coordinator" onClose={() => { if (!saving) setAdding(false); }}><form className="admin-form" onSubmit={save}>{formError && <div className="error admin-full" role="alert">{formError}</div>}<h3 className="admin-full">Account credentials</h3>{([['name','Full name','text'],['email','Email address','email'],['username','Username','text'],['password','Password','password']] as const).map(([key,label,type]) => <label key={key}>{label}<input required type={type} minLength={key === 'password' ? 6 : undefined} value={form[key]} onChange={e => setForm({...form,[key]:e.target.value})}/></label>)}<h3 className="admin-full">School & contact</h3>{([['schoolName','School name'],['udiseCode','UDISE code'],['district','District'],['phone','Phone']] as const).map(([key,label]) => <label key={key}>{label}<input value={form[key]} onChange={e => setForm({...form,[key]:e.target.value})}/></label>)}<div className="admin-form-actions admin-full"><button type="button" disabled={saving} onClick={() => setAdding(false)}>Cancel</button><button className="primary" disabled={saving}>{saving ? 'Creating account…' : 'Create account'}</button></div></form></Modal>}
  </div>;
}
