import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useInvalidation } from '../../lib/invalidation';
import { Modal } from '../../components/Modal';
import { PageHero, MetricStrip, Panel, EmptyState } from '../../components/Studio';
import '../../styles/learning.css';

export const SUBJECTS = [
  { id: 'Physics', name: 'Physics', icon: '⚛️', color: '#67e8f9', bg: '#12334a' },
  { id: 'Chemistry', name: 'Chemistry', icon: '🧪', color: '#c4b5fd', bg: '#2b2148' },
  { id: 'Zoology', name: 'Zoology', icon: '🦁', color: '#fcd34d', bg: '#3b2b16' },
  { id: 'Botany', name: 'Botany', icon: '🌿', color: '#6ee7b7', bg: '#12382e' },
  { id: 'Mathematics', name: 'Mathematics', icon: '📐', color: '#f9a8d4', bg: '#3b2038' }
];

export default function Experiments() {
  const { user } = useAuth();
  const portal = user?.accountType === 'STUDENT' ? '/student' : '/user';
  const navigate = useNavigate();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeSubject, setActiveSubject] = useState('ALL');
  const [selectedClass, setSelectedClass] = useState('ALL');
  const [selected, setSelected] = useState<any>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [detailError, setDetailError] = useState('');
  const [detailBusy, setDetailBusy] = useState(false);
  const [detailRetry, setDetailRetry] = useState(0);
  const load = async (silent = false) => {
    if (!silent) setLoading(true); setError('');
    try { const r = await api.get('/experiments'); setItems(r.data); }
    catch { if (!silent) setError('We could not load the experiment catalogue. Please try again.'); }
    finally { setLoading(false); }
  };
  useInvalidation('experiments', () => { void load(true); });
  useEffect(() => { void load(); }, []);
  useEffect(() => {
    if (!detailId) return;
    let active = true;
    setDetailBusy(true); setDetailError(''); setSelected(null);
    api.get(`/experiments/${detailId}`).then(r => { if (active) setSelected(r.data); })
      .catch(() => { if (active) setDetailError('The experiment details could not be loaded.'); })
      .finally(() => { if (active) setDetailBusy(false); });
    return () => { active = false; };
  }, [detailId, detailRetry]);
  const filtered = useMemo(() => items.filter(e => (activeSubject === 'ALL' || e.subject === activeSubject) && (selectedClass === 'ALL' || e.classRange?.toLowerCase().includes(selectedClass.toLowerCase()))), [items, activeSubject, selectedClass]);
  const metaFor = (subject: string) => SUBJECTS.find(s => s.name === subject) || { name: subject || 'Science', icon: '🔬', color: '#67e8f9', bg: '#12334a' };
  const subjects = [...new Set(filtered.map(e => e.subject || 'Science'))];
  return <div className="learning-page">
    <PageHero eyebrow="THE DISCOVERY LAB · EXPERIMENTS" title="Big ideas. Hands-on discoveries." description="Explore the official Vigyan Bharati catalogue. Choose a subject, gather your materials and follow the science from question to explanation." accent="cyan" actions={<button className="secondary-button" onClick={() => navigate(`${portal}/quiz`)}>Test your knowledge →</button>} />
    <MetricStrip items={[{ label: 'Experiment library', value: loading || error ? '—' : items.length, detail: 'Hands-on practicals' }, { label: 'Subject pathways', value: loading || error ? '—' : new Set(items.map(e => e.subject)).size, detail: 'Find your next curiosity' }, { label: 'Your selection', value: loading || error ? '—' : filtered.length, detail: selectedClass === 'ALL' ? 'Across all class levels' : selectedClass }]} />
    <div className="learning-browser">
      <aside className="learning-sidebar">
        <Panel title="Choose your subject" subtitle="One question leads to another.">
          <nav className="learning-subjects" aria-label="Experiment subjects">
            <button aria-pressed={activeSubject === 'ALL'} onClick={() => setActiveSubject('ALL')}><span className="subject-symbol">✧</span><span>All discoveries<small>The complete catalogue</small></span><b>{loading || error ? '—' : items.length}</b></button>
            {SUBJECTS.map(s => <button key={s.id} aria-pressed={activeSubject === s.id} onClick={() => setActiveSubject(s.id)}><span className="subject-symbol" style={{ color: s.color, background: s.bg }}>{s.icon}</span><span>{s.name}<small>Explore the principles</small></span><b>{loading || error ? '—' : items.filter(e => e.subject === s.id).length}</b></button>)}
          </nav>
          <label className="learning-field">Class level<select value={selectedClass} onChange={e => setSelectedClass(e.target.value)}><option value="ALL">All Classes (V to XI)</option><option value="V to VII">Class V to VII / VIII</option><option value="VIII to XI">Class VIII / IX to XI</option></select></label>
        </Panel>
        <div className="learning-note"><span aria-hidden="true">◈</span><h3>Observe. Question. Discover.</h3><p>Read the procedure and safety guidance before starting. Then use the experiment quiz to reflect on what you learned.</p></div>
      </aside>
      <div className="learning-catalog" aria-busy={loading}>
        {loading ? <Panel><p role="status">Preparing your experiment library…</p></Panel> : error ? <Panel><div className="learning-alert" role="alert">{error}</div><button className="primary" onClick={() => void load()}>Retry catalogue</button></Panel> : !filtered.length ? <Panel><EmptyState title="No experiments in this selection" description="Choose another subject or class level to explore more of the catalogue." action={<button className="secondary-button" onClick={() => { setActiveSubject('ALL'); setSelectedClass('ALL'); }}>Reset filters</button>} /></Panel> : subjects.map(subject => { const meta = metaFor(subject); const list = filtered.filter(e => (e.subject || 'Science') === subject); return <Panel key={subject} title={`${meta.icon} ${subject}`} subtitle={`${list.length} practical${list.length === 1 ? '' : 's'} to explore`}><div className="learning-card-grid">{list.map(e => <button className="discovery-card" key={e.id} onClick={() => { setSelected(null); setDetailBusy(true); setDetailError(''); setDetailId(e.id); }}>
          <div className="discovery-art" style={{ '--subject-color': meta.color, '--subject-bg': meta.bg } as React.CSSProperties}><span aria-hidden="true">{meta.icon}</span><small>{e.classRange || 'Hands-on science'}</small><i aria-hidden="true" /></div>
          <div className="discovery-body"><span className="learning-kicker">{e.topic || subject}</span><h3>{e.name}</h3><p>{e.description}</p><strong>Explore experiment <span aria-hidden="true">↗</span></strong></div>
        </button>)}</div></Panel>; })}
      </div>
    </div>
    {detailId && <Modal title={selected ? `${metaFor(selected.subject).icon} ${selected.name}` : 'Experiment guide'} onClose={() => { setDetailId(null); setSelected(null); }}><div className="learning-detail">
      {detailBusy ? <p role="status">Loading the practical guide…</p> : detailError ? <><p role="alert" className="learning-alert">{detailError}</p><button className="primary" onClick={() => setDetailRetry(n => n + 1)}>Retry details</button></> : selected && <>
        <div className="learning-tags"><span>{selected.subject || 'Physics'}</span>{selected.classRange && <span>{selected.classRange}</span>}<span>{selected.topic}</span></div>
        {selected.description && <p className="learning-intro">{selected.description}</p>}
        <div className="experiment-guide-grid"><Panel title="01 · The objective"><p>{selected.objective}</p></Panel><Panel title="02 · Gather your materials"><p>{selected.materials}</p></Panel></div>
        <Panel title="03 · Follow the procedure" subtitle="Take time to observe what changes at each stage."><p className="learning-preserve">{selected.procedure}</p></Panel>
        <Panel title="04 · Understand the science"><p className="learning-preserve">{selected.learningInfo}</p></Panel>
        {selected.safety && <section className="learning-safety"><h3>Safety first</h3><p className="learning-preserve">{selected.safety}</p></section>}
        <Panel title="See it in action" subtitle="Search YouTube for a visual explanation in your preferred language."><div className="learning-actions">{([['English', 'English'], ['हिन्दी', 'Hindi'], ['मराठी', 'Marathi']] as const).map(([label, language]) => <a className="secondary-button" key={language} target="_blank" rel="noreferrer" href={`https://www.youtube.com/results?search_query=${encodeURIComponent(`${selected.name} ${selected.topic || ''} science experiment ${language}`)}`}>▶ {label}</a>)}</div></Panel>
        <div className="learning-callout"><div><h3>Turn observation into understanding.</h3><p>Take the knowledge check linked to this experiment.</p></div><button className="primary" onClick={() => navigate(`${portal}/quiz?experimentId=${encodeURIComponent(selected.id)}`)}>Start experiment quiz →</button></div>
      </>}
    </div></Modal>}
  </div>;
}
