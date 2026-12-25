import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { useInvalidation } from '../../lib/invalidation';
import { PageHero, MetricStrip, Panel, EmptyState } from '../../components/Studio';
import '../../styles/admin-workspace.css';
export default function Feedback() {
  const [items,setItems] = useState<any[]>([]), [loading,setLoading] = useState(true), [error,setError] = useState('');
  const [search,setSearch] = useState(''), [rating,setRating] = useState('ALL');
  const [template,setTemplate] = useState<Record<string,{key:string;label:string}[]>>({});
  const load = async () => { setLoading(true); setError(''); try { const [r,t] = await Promise.all([api.get('/feedback'),api.get('/feedback/template')]); setItems(r.data.map((f:any)=>({...f,rating:f.overallRating})));setTemplate(t.data.fields); } catch(e:any) { setError(e.response?.data?.message || 'Could not load school feedback.'); } finally { setLoading(false); } };
  useEffect(() => { void load(); },[]);
  useInvalidation('feedback', () => { void load(); });
  const shown = items.filter(f => (rating === 'ALL' || String(f.rating) === rating) && `${f.user?.name} ${f.user?.schoolName} ${f.comments} ${f.event?.title || ''}`.toLowerCase().includes(search.toLowerCase()));
  const average = items.length ? (items.reduce((sum,f) => sum + Number(f.rating),0) / items.length).toFixed(1) : '—';
  return <div className="admin-workspace"><PageHero eyebrow="Administration / listening desk" title="Listen. Learn. Improve." description="Read the school experience in their own words, with the visit and contact details needed to follow up." accent="rose"/>
    <MetricStrip items={[{label:'Responses',value:loading ? '—' : items.length},{label:'Average rating',value:loading ? '—' : average,detail:'Out of 5 · submitted responses only'},{label:'Visit-linked feedback',value:loading ? '—' : items.filter(f => f.event).length},{label:'Ratings of 1–2',value:loading ? '—' : items.filter(f => f.rating <= 2).length,detail:'Responses to review'}]}/>
    {error && <div className="error" role="alert">{error} <button onClick={load}>Retry</button></div>}
    <Panel title="School voices" subtitle="Filter the full feedback collection."><div className="admin-toolbar"><label>Search feedback<input value={search} onChange={e => setSearch(e.target.value)} placeholder="School, contact, event or comment"/></label><label>Rating<select value={rating} onChange={e => setRating(e.target.value)}><option value="ALL">All ratings</option>{[5,4,3,2,1].map(n => <option key={n} value={n}>{n} / 5</option>)}</select></label></div>
    {loading ? <p role="status">Loading school feedback…</p> : !shown.length ? <EmptyState title={items.length ? 'No matching responses' : 'Your listening desk is ready'} description={items.length ? 'Try a different search or rating.' : 'Feedback submitted through the school portal will appear here.'}/> : <div className="card-grid">{shown.map(f => <article className="admin-feedback-card" key={f.id}><div className="admin-feedback-head"><span className="pill">{f.rating} / 5</span><small>{new Date(f.createdAt).toLocaleDateString()}</small></div><h3>{f.user?.schoolName || f.user?.name || 'School feedback'}</h3><blockquote>{f.comments || 'No written comment supplied.'}</blockquote><div className="admin-feedback-meta"><strong>{f.user?.name}</strong><span>{f.user?.email}</span><span>{f.event?.title || 'General Science on Wheel experience'}</span><time>{new Date(f.createdAt).toLocaleString()}</time></div></article>)}</div>}</Panel>
    <Panel title="Structured questionnaire details" subtitle="Respondent roles are self-described. Only answered fields are shown.">{shown.map(f=><details key={f.id}><summary>{f.user?.schoolName || 'School'} · {f.respondentRole} · {new Date(f.createdAt).toLocaleDateString()}</summary><dl>{(template[f.respondentRole] || []).filter(field=>f[field.key]!==null && f[field.key]!==undefined && f[field.key]!=='').map(field=><div key={field.key}><dt>{field.label}</dt><dd>{String(f[field.key])}</dd></div>)}</dl></details>)}</Panel>
  </div>;
}
