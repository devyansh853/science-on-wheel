import { FormEvent, useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useInvalidation } from '../lib/invalidation';
import { EmptyState, MetricStrip, PageHero, Panel } from '../components/Studio';
import '../styles/engagement.css';
import { CompletionCelebration } from '../components/CompletionCelebration';
import { celebrate } from '../components/CompletionCelebrationHost';

type Resource = { id: string; title: string; kind: string; subject: string; grade?: string; body: string; url?: string; safetyLevel: string; isPublished: boolean; version: number };
type Submission = { id: string; participantId: string; response: string; score: number | null; review: string | null; participant: { name: string } };
type Assignment = { id: string; eventId: string; resourceId?: string | null; title: string; instructions: string; phase: string; dueAt?: string; maxScore: number; isPublished: boolean; schoolName: string; event?: { title: string }; resource?: Resource; submissions: Submission[] };
type Certificate = { id: string; title: string; type: 'TOP_STUDENT' | 'TEACHER_VOLUNTEER' | 'SCHOOL_PARTICIPATION'; publicCode: string; issuedAt: string; revokedAt?: string; revocationReason?: string; participant: { name: string; schoolName: string } };
type Delivery = { id: string; readAt?: string; announcement: { title: string; body: string; kind: string; createdAt: string } };
type Overview = { isAdmin: boolean; events: { id: string; title: string; schoolName: string; status: string }[]; participants: { id: string; name: string; schoolName: string; isActive: boolean }[]; accounts: { id: string; name: string; schoolName?: string }[] };
type Sent = { id: string; title: string; deliveries: { userId: string; readAt?: string }[] };
const blankResource = { title: '', kind: 'WORKSHEET', subject: 'Physics', grade: '', body: '', url: '', safetyLevel: 'SUPERVISED', isPublished: false };
const date = (value?: string) => value ? new Date(value).toLocaleString() : 'No due date';
const errorMessage = (e: any) => e.response?.data?.message || 'Unable to complete the request. Please try again.';
function download(name: string, text: string) { const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' })); const a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
function printCard(id: string) { document.querySelectorAll('.eng-print-target').forEach(x => x.classList.remove('eng-print-target')); document.getElementById(id)?.classList.add('eng-print-target'); window.print(); }

export default function Engagement() {
  const [tab, setTab] = useState('resources');
  const [overview, setOverview] = useState<Overview | null>(null);
  const [resources, setResources] = useState<Resource[]>([]), [assignments, setAssignments] = useState<Assignment[]>([]), [certificates, setCertificates] = useState<Certificate[]>([]), [inbox, setInbox] = useState<Delivery[]>([]), [sent, setSent] = useState<Sent[]>([]);
  const [loading, setLoading] = useState(true), [busy, setBusy] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('');
  const [resource, setResource] = useState(blankResource), [editing, setEditing] = useState('');
  const blankAssignment = { title: '', instructions: '', eventId: '', resourceId: '', phase: 'PRE', dueAt: '', maxScore: 100, isPublished: false };
  const [assignment, setAssignment] = useState(blankAssignment), [assignmentEditing, setAssignmentEditing] = useState('');
  const [issue, setIssue] = useState({ participantId: '', eventId: '', title: 'Science on Wheel · Participation', type: 'SCHOOL_PARTICIPATION' as 'TOP_STUDENT' | 'TEACHER_VOLUNTEER' | 'SCHOOL_PARTICIPATION', holderName: '' });
  const [celebrateCertificate, setCelebrateCertificate] = useState(false);
  const [certTheme, setCertTheme] = useState<'gold' | 'emerald' | 'sapphire' | 'ruby'>('gold');
  const [message, setMessage] = useState({ title: '', body: '', kind: 'ANNOUNCEMENT', eventId: '', userIds: [] as string[] });
  async function load() {
    const [o, r, a, c, i] = await Promise.all([api.get('/engagement/overview'), api.get('/engagement/resources'), api.get('/engagement/assignments'), api.get('/engagement/certificates'), api.get('/engagement/inbox')]);
    setOverview(o.data); setResources(r.data); setAssignments(a.data); setCertificates(c.data); setInbox(i.data);
    if (o.data.isAdmin) setSent((await api.get('/engagement/announcements')).data);
  }
  useEffect(() => { load().catch(e => setError(errorMessage(e))).finally(() => setLoading(false)); }, []);
  useInvalidation(['engagement', 'education', 'events', 'certificates', 'announcements'], () => { void load(); });
  async function mutate(action: () => Promise<unknown>, success: string) { setBusy(true); setError(''); setNotice(''); try { await action(); await load(); setNotice(success); celebrate('Learning step complete!', success); } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); } }
  function submitResource(e: FormEvent) { e.preventDefault(); void mutate(async () => { await api[editing ? 'put' : 'post'](`/engagement/resources${editing ? `/${editing}` : ''}`, resource); setEditing(''); setResource(blankResource); }, editing ? 'New revision saved; the previous revision remains in history as an archived draft. Assign the new revision to make it available.' : 'Resource created.'); }
  const admin = overview?.isAdmin;
  return <div className="engagement studio-page">
    <PageHero eyebrow={admin ? 'Learning studio · Administration' : 'Your learning journey'} title="Beyond the visit" description="Explore practical science, share discoveries, and celebrate participation. Everything you need before and after Science on Wheel." accent="cyan" />
    <MetricStrip items={[{ label: 'Resources', value: resources.length, detail: admin ? 'Including archived revisions' : 'Published for your approved events' }, { label: 'Assignments', value: assignments.length, detail: 'Prepare • explore • reflect' }, { label: 'Certificates', value: certificates.filter(c => !c.revokedAt).length, detail: 'Verified participation' }, { label: 'Unread messages', value: inbox.filter(i => !i.readAt).length, detail: 'In-app inbox' }]} />
    <nav className="eng-tabs" aria-label="Learning sections">{['resources', 'assignments', 'certificates', 'inbox'].map(t => <button key={t} type="button" aria-current={tab === t ? 'page' : undefined} onClick={() => setTab(t)}>{t}</button>)}</nav>
    {error && <div className="eng-error" role="alert">{error}<button disabled={busy} onClick={() => { setLoading(true); setError(''); load().catch(e => setError(errorMessage(e))).finally(() => setLoading(false)); }}>Retry loading</button></div>}
    {notice && <p className="eng-notice" role="status">{notice}</p>}
    {busy && <p role="status">Saving changes…</p>}
    {loading ? <Panel><p role="status">Loading your learning studio…</p></Panel> : <>
    {tab === 'resources' && <>
      {admin && <Panel title={editing ? 'Create a new resource revision' : 'Create a learning resource'} subtitle="Content is plain text. Saving an edit preserves the old record, archives it, and creates a new version."><form onSubmit={submitResource} className="eng-form"><fieldset disabled={busy}>
        <label>Title<input required maxLength={180} value={resource.title} onChange={e => setResource({ ...resource, title: e.target.value })}/></label>
        <div className="eng-columns"><label>Format<select value={resource.kind} onChange={e => setResource({ ...resource, kind: e.target.value })}>{['WORKSHEET', 'VIDEO', 'TEXT'].map(x => <option key={x}>{x}</option>)}</select></label><label>Subject<input required maxLength={80} value={resource.subject} onChange={e => setResource({ ...resource, subject: e.target.value })}/></label><label>Grade<input maxLength={40} value={resource.grade} onChange={e => setResource({ ...resource, grade: e.target.value })}/></label></div>
        <label>Learning content / worksheet<textarea required rows={7} maxLength={30000} placeholder="Objective, materials, steps, observations, questions, and safety instructions…" value={resource.body} onChange={e => setResource({ ...resource, body: e.target.value })}/></label>
        <label>Approved HTTPS learning link<input type="url" value={resource.url} onChange={e => setResource({ ...resource, url: e.target.value })} required={resource.kind === 'VIDEO'}/></label><p className="eng-help">Supported sites: YouTube, Khan Academy, NCERT, DIKSHA, and PhET. Links open externally; video files are not downloaded by this app.</p>
        <label>Activity safety<select value={resource.safetyLevel} onChange={e => setResource({ ...resource, safetyLevel: e.target.value })}>{['LOW_RISK', 'SUPERVISED', 'DEMONSTRATION_ONLY'].map(x => <option key={x}>{x}</option>)}</select></label>
        <label className="eng-check"><input type="checkbox" checked={resource.isPublished} onChange={e => setResource({ ...resource, isPublished: e.target.checked })}/>Publish this revision</label><div className="eng-actions"><button type="submit">{editing ? 'Save new version' : 'Create resource'}</button>{editing && <button type="button" onClick={() => { setEditing(''); setResource(blankResource); }}>Cancel edit</button>}</div>
      </fieldset></form></Panel>}
      <div className="eng-grid">{resources.map(r => <Panel key={r.id} className="eng-resource"><article id={`resource-${r.id}`}><div className="eng-tags"><span>{r.kind}</span><span>{r.subject}</span><span>Version {r.version}</span>{admin && <span>{r.isPublished ? 'Published' : 'Draft / archived'}</span>}</div><h2>{r.title}</h2><p>{r.grade ? `Grade ${r.grade} · ` : ''}{r.safetyLevel.replaceAll('_', ' ')}</p><div className="eng-content">{r.body}</div>{r.url && <a href={r.url} target="_blank" rel="noopener noreferrer">Open learning link ↗</a>}<div className="eng-actions eng-no-print"><button onClick={() => download('learning-resource.txt', `${r.title}\n${r.subject} · ${r.safetyLevel}\n\n${r.body}\n\n${r.url || ''}`)}>Download text</button><button onClick={() => printCard(`resource-${r.id}`)}>Print / Save PDF</button>{admin && <><button disabled={busy} onClick={() => { setEditing(r.id); setResource({ title: r.title, kind: r.kind, subject: r.subject, grade: r.grade || '', body: r.body, url: r.url || '', safetyLevel: r.safetyLevel, isPublished: false }); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Edit as new version</button><button disabled={busy} onClick={() => void mutate(() => api.post(`/engagement/resources/${r.id}/publication`, { isPublished: !r.isPublished }), r.isPublished ? 'Resource archived; its content is retained.' : 'Resource published.')}>{r.isPublished ? 'Archive' : 'Publish'}</button></>}</div></article></Panel>)}</div>
      {!resources.length && <EmptyState title="A little curiosity goes a long way" description={admin ? 'Create your first worksheet, video guide, or text resource.' : 'Published resources appear when assigned to an event for which your registration is approved.'}/>}
      <p className="eng-help">Download creates an actual .txt file of the learning content. Print opens your browser dialog; choose “Save as PDF” to create a PDF.</p>
    </>}
    {tab === 'assignments' && <>
      {admin && <Panel title={assignmentEditing ? 'Edit assignment' : 'Plan an assignment'} subtitle="School is taken from the event. Only approved event registrants can access published work."><form className="eng-form" onSubmit={e => { e.preventDefault(); void mutate(async () => { const payload = { ...assignment, resourceId: assignment.resourceId || null, dueAt: assignment.dueAt ? new Date(assignment.dueAt).toISOString() : null }; await (assignmentEditing ? api.put(`/engagement/assignments/${assignmentEditing}`, payload) : api.post('/engagement/assignments', payload)); setAssignment(blankAssignment); setAssignmentEditing(''); }, assignmentEditing ? 'Assignment updated.' : 'Assignment created.'); }}><fieldset disabled={busy}>
        <label>Title<input required maxLength={180} value={assignment.title} onChange={e => setAssignment({ ...assignment, title: e.target.value })}/></label><label>Event / school<select required value={assignment.eventId} onChange={e => setAssignment({ ...assignment, eventId: e.target.value })}><option value="">Choose an event</option>{overview?.events.map(x => <option key={x.id} value={x.id}>{x.title} · {x.schoolName}</option>)}</select></label><label>Resource revision<select value={assignment.resourceId} onChange={e => setAssignment({ ...assignment, resourceId: e.target.value })}><option value="">No linked resource</option>{resources.map(x => <option key={x.id} value={x.id}>{x.title} · v{x.version}{x.isPublished ? '' : ' (draft)'}</option>)}</select></label>
         <label>Instructions<textarea required rows={4} maxLength={10000} value={assignment.instructions} onChange={e => setAssignment({ ...assignment, instructions: e.target.value })}/></label><div className="eng-columns"><label>Phase<select value={assignment.phase} onChange={e => setAssignment({ ...assignment, phase: e.target.value })}><option value="PRE">Pre-visit</option><option value="POST">Post-visit</option><option value="FOLLOW_UP">Follow-up</option></select></label><label>Due date (your local time)<input type="datetime-local" value={assignment.dueAt} onChange={e => setAssignment({ ...assignment, dueAt: e.target.value })}/></label><label>Maximum score<input type="number" required min={1} max={1000} value={assignment.maxScore} onChange={e => setAssignment({ ...assignment, maxScore: Number(e.target.value) })}/></label></div><label className="eng-check"><input type="checkbox" checked={assignment.isPublished} onChange={e => setAssignment({ ...assignment, isPublished: e.target.checked })}/>Publish assignment</label><div className="eng-actions"><button>{assignmentEditing ? 'Save assignment' : 'Create assignment'}</button>{assignmentEditing && <button type="button" onClick={() => { setAssignment(blankAssignment); setAssignmentEditing(''); }}>Cancel edit</button>}</div>
      </fieldset></form></Panel>}
      {assignments.map(a => <Panel key={a.id} title={a.title} subtitle={`${a.phase.replaceAll('_', ' ')} · ${a.event?.title || a.schoolName} · Due: ${date(a.dueAt)}`} action={admin && <div className="eng-actions"><button disabled={busy} onClick={() => { setAssignmentEditing(a.id); setAssignment({ title: a.title, instructions: a.instructions, eventId: a.eventId, resourceId: a.resourceId || '', phase: a.phase, dueAt: a.dueAt ? new Date(a.dueAt).toISOString().slice(0, 16) : '', maxScore: a.maxScore, isPublished: a.isPublished }); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Edit</button><button disabled={busy} onClick={() => void mutate(() => api.post(`/engagement/assignments/${a.id}/publication`, { isPublished: !a.isPublished }), 'Assignment visibility updated.')}>{a.isPublished ? 'Unpublish' : 'Publish'}</button><button className="danger" disabled={busy} onClick={() => { if (window.confirm('Delete this assignment? Submitted work must be preserved, so assignments with submissions can only be unpublished.')) void mutate(() => api.delete(`/engagement/assignments/${a.id}`), 'Assignment deleted.'); }}>Delete</button></div>}><p className="eng-content">{a.instructions}</p>{a.resource && <details><summary>Resource: {a.resource.title} · v{a.resource.version}</summary><p className="eng-content">{a.resource.body}</p>{a.resource.url && <a href={a.resource.url} target="_blank" rel="noopener noreferrer">Open resource link ↗</a>}</details>}
        <div className="eng-submissions">{a.submissions.map(s => <article key={s.id}><h3>{s.participant.name} <span className="eng-badge">{s.score === null ? 'Submitted · awaiting review' : `Reviewed · ${s.score}/${a.maxScore}`}</span></h3><p className="eng-content">{s.response}</p>{s.review && <p className="eng-feedback">Feedback: {s.review}</p>}{admin && <ReviewForm submission={s} maximum={a.maxScore} busy={busy} save={(data) => mutate(() => api.post(`/engagement/submissions/${s.id}/review`, data), 'Review saved and an inbox notification sent.')}/>}</article>)}</div>
        {!admin && <SubmissionForm assignment={a} participants={overview?.participants.filter(p => p.isActive) || []} busy={busy} save={data => mutate(() => api.post(`/engagement/assignments/${a.id}/submissions`, data), 'Response submitted. Your coordinator can update it; a new submission clears the prior review.')}/>}
        {!a.submissions.length && <p className="eng-help">Not started — no submissions yet.</p>}
      </Panel>)}{!assignments.length && <EmptyState title="Your next discovery awaits" description={admin ? 'Create an event-linked assignment to get started.' : 'Your published pre-visit, post-visit, and follow-up work will appear here.'}/>}
    </>}
     {tab === 'certificates' && <>
       {celebrateCertificate && <CompletionCelebration title="Certificate issued!" detail="A new achievement is ready to share and verify." />}
      {admin && <Panel title="Issue a participation certificate" subtitle="Requires PRESENT attendance at a COMPLETED event. Issuing again returns the existing certificate."><form className="eng-form" onSubmit={e => { e.preventDefault(); void mutate(async () => { await api.post('/engagement/certificates', issue); setCelebrateCertificate(true); }, 'Certificate ready. The participant’s coordinator receives an inbox notification on first issue.'); }}><fieldset disabled={busy}>
        <div className="eng-columns">
          <label>Certificate type
            <select required value={issue.type} onChange={e => {
              const type = e.target.value as typeof issue.type;
              const title = type === 'TOP_STUDENT' ? 'Science on Wheel · Top Student' : type === 'TEACHER_VOLUNTEER' ? 'Science on Wheel · Teacher Volunteer' : 'Science on Wheel · School Participation';
              setIssue({ ...issue, type, title });
            }}>
              <option value="TOP_STUDENT">Top student</option>
              <option value="TEACHER_VOLUNTEER">Teacher volunteer</option>
              <option value="SCHOOL_PARTICIPATION">School participation</option>
            </select>
          </label>
          <label>Certificate title
            <input required maxLength={180} value={issue.title} onChange={e => setIssue({ ...issue, title: e.target.value })}/>
          </label>
          <label>Completed event
            <select required value={issue.eventId} onChange={e => setIssue({ ...issue, eventId: e.target.value })}>
              <option value="">Choose completed event</option>
              {overview?.events.filter(e => e.status === 'COMPLETED').map(e => <option key={e.id} value={e.id}>{e.title} · {e.schoolName}</option>)}
            </select>
          </label>
        </div>
        <div className="eng-columns">
          <label>Participant
            <select required value={issue.participantId} onChange={e => {
              const pId = e.target.value;
              const p = overview?.participants.find(x => x.id === pId);
              setIssue({ ...issue, participantId: pId, holderName: p ? p.name : issue.holderName });
            }}>
              <option value="">Choose participant</option>
              {overview?.participants.map(p => <option key={p.id} value={p.id}>{p.name} · {p.schoolName}</option>)}
            </select>
          </label>
          <label>Name of Certificate Holder
            <input
              required
              maxLength={180}
              value={issue.holderName}
              onChange={e => setIssue({ ...issue, holderName: e.target.value })}
              placeholder="e.g. Kunal Paliwal"
            />
          </label>
        </div>
        <button type="submit">Issue certificate</button>
      </fieldset></form></Panel>}
      {certificates.length > 0 && <Panel title="Issued certificates" subtitle="Overview of all issued and verified certificates">
        <div className="eng-table-wrap">
          <table className="eng-table">
            <thead>
              <tr>
                <th>Certificate Title</th>
                <th>Name of Certificate Holder</th>
                <th>School</th>
                <th>Type</th>
                <th>Issued Date</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {certificates.map(c => (
                <tr key={c.id}>
                  <td><strong>{c.title}</strong></td>
                  <td><strong style={{ color: '#146b77' }}>{c.participant.name}</strong></td>
                  <td>{c.participant.schoolName}</td>
                  <td><span className="eng-badge">{c.type.replaceAll('_', ' ')}</span></td>
                  <td>{date(c.issuedAt)}</td>
                  <td>
                    <span className="eng-badge" style={{ background: c.revokedAt ? '#fff0ef' : '#edf8f1', color: c.revokedAt ? '#943b33' : '#276146' }}>
                      {c.revokedAt ? 'Revoked' : 'Valid'}
                    </span>
                  </td>
                  <td>
                    <div className="eng-actions-cell">
                      <button type="button" onClick={() => printCard(`certificate-${c.id}`)}>Print / PDF</button>
                      <button type="button" onClick={() => download('participation-certificate.txt', `${c.title}\n\nName of Certificate Holder: ${c.participant.name}\nSchool: ${c.participant.schoolName}\nIssued: ${date(c.issuedAt)}\nStatus: ${c.revokedAt ? 'REVOKED' : 'VALID'}\nVerify: ${location.origin}/verify/${c.publicCode}`)}>Text</button>
                      <a href={`/verify/${c.publicCode}`} target="_blank" rel="noopener noreferrer" style={{ fontSize: '0.8rem', padding: '6px 10px', textDecoration: 'none', color: '#146b77', fontWeight: 650 }}>Verify ↗</a>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>}
      {certificates.length > 0 && (
        <div className="eng-theme-picker">
          <span className="eng-theme-label">Certificate Color Palette:</span>
          <button type="button" className={`eng-theme-chip ${certTheme === 'gold' ? 'active' : ''}`} onClick={() => setCertTheme('gold')}>
            <span className="eng-color-dot" style={{ background: '#d4af37' }} /> Royal Gold & Navy
          </button>
          <button type="button" className={`eng-theme-chip ${certTheme === 'emerald' ? 'active' : ''}`} onClick={() => setCertTheme('emerald')}>
            <span className="eng-color-dot" style={{ background: '#10b981' }} /> Emerald Science
          </button>
          <button type="button" className={`eng-theme-chip ${certTheme === 'sapphire' ? 'active' : ''}`} onClick={() => setCertTheme('sapphire')}>
            <span className="eng-color-dot" style={{ background: '#3b82f6' }} /> Cobalt Discovery
          </button>
          <button type="button" className={`eng-theme-chip ${certTheme === 'ruby' ? 'active' : ''}`} onClick={() => setCertTheme('ruby')}>
            <span className="eng-color-dot" style={{ background: '#e11d48' }} /> Crimson Prestige
          </button>
        </div>
      )}
      {certificates.map(c => (
        <Panel key={c.id}>
          <article id={`certificate-${c.id}`} className={`eng-certificate eng-theme-${certTheme}`}>
            <div className="eng-cert-corner tl" />
            <div className="eng-cert-corner tr" />
            <div className="eng-cert-corner bl" />
            <div className="eng-cert-corner br" />

            <div className="eng-cert-inner-frame">
              <div className="eng-cert-watermark" aria-hidden="true">
                <svg viewBox="0 0 200 200" fill="currentColor">
                  <circle cx="100" cy="100" r="85" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 3"/>
                  <ellipse cx="100" cy="100" rx="75" ry="32" fill="none" stroke="currentColor" strokeWidth="1.5" transform="rotate(30 100 100)"/>
                  <ellipse cx="100" cy="100" rx="75" ry="32" fill="none" stroke="currentColor" strokeWidth="1.5" transform="rotate(-30 100 100)"/>
                  <ellipse cx="100" cy="100" rx="75" ry="32" fill="none" stroke="currentColor" strokeWidth="1.5" transform="rotate(90 100 100)"/>
                  <circle cx="100" cy="100" r="9" fill="currentColor"/>
                </svg>
              </div>

              <header className="eng-cert-header">
                <div className="eng-cert-emblem">
                  <svg viewBox="0 0 24 24" width="34" height="34" fill="currentColor">
                    <path d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z" />
                  </svg>
                </div>
                <p className="eng-cert-eyebrow">VIJNAN BHARATI · SCIENCE ON WHEEL INITIATIVE</p>
                <h2 className="eng-cert-title">{c.title}</h2>
                <p className="eng-cert-present">PROUDLY PRESENTED TO</p>
              </header>

              <div className="eng-cert-holder-wrap">
                <div className="eng-cert-flourish-left">❧</div>
                <h3 className="eng-cert-holder-name">{c.participant.name}</h3>
                <div className="eng-cert-flourish-right">☙</div>
              </div>
              <div className="eng-cert-line" />

              <p className="eng-cert-desc">
                For active participation, scientific curiosity, and hands-on laboratory demonstrations representing
              </p>
              <p className="eng-cert-school-name">{c.participant.schoolName}</p>

              <div className="eng-cert-badge-row">
                <span className={c.revokedAt ? 'eng-cert-status revoked' : 'eng-cert-status valid'}>
                  {c.revokedAt ? `Revoked ${date(c.revokedAt)} · ${c.revocationReason}` : '✔ OFFICIALLY VERIFIED PARTICIPATION'}
                </span>
              </div>

              <footer className="eng-cert-footer">
                <div className="eng-cert-sig">
                  <div className="eng-cert-sig-script">Dr. A. Sharma</div>
                  <div className="eng-cert-sig-line" />
                  <span className="eng-cert-sig-title">Program Director</span>
                  <span className="eng-cert-sig-org">Science on Wheel</span>
                </div>

                <div className="eng-cert-seal-wrap">
                  <div className="eng-cert-seal">
                    <div className="eng-cert-seal-inner">
                      <svg viewBox="0 0 100 100" className="eng-seal-svg">
                        <circle cx="50" cy="50" r="46" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="2,2"/>
                        <circle cx="50" cy="50" r="42" fill="none" stroke="currentColor" strokeWidth="1.5"/>
                        <path id={`seal-curve-${c.id}`} d="M 18,50 A 32,32 0 1,1 82,50" fill="none" />
                        <text fontSize="7" fontWeight="800" letterSpacing="0.8" fill="currentColor">
                          <textPath href={`#seal-curve-${c.id}`} startOffset="50%" textAnchor="middle">
                            SCIENCE ON WHEEL
                          </textPath>
                        </text>
                        <polygon points="50,33 54,43 64,43 56,50 59,60 50,54 41,60 44,50 36,43 46,43" fill="currentColor" />
                        <text x="50" y="73" fontSize="6.5" fontWeight="800" textAnchor="middle" fill="currentColor">
                          OFFICIAL SEED
                        </text>
                      </svg>
                    </div>
                    <div className="eng-cert-ribbon left" />
                    <div className="eng-cert-ribbon right" />
                  </div>
                </div>

                <div className="eng-cert-sig">
                  <div className="eng-cert-sig-script">Prof. V. Raman</div>
                  <div className="eng-cert-sig-line" />
                  <span className="eng-cert-sig-title">Lead Facilitator</span>
                  <span className="eng-cert-sig-org">Issued {date(c.issuedAt)}</span>
                </div>
              </footer>

              <div className="eng-cert-verify-link">
                <span>Digital Verification:</span>
                <a href={`/verify/${c.publicCode}`} target="_blank" rel="noopener noreferrer">
                  {`${location.origin}/verify/${c.publicCode}`}
                </a>
              </div>
            </div>

            <div className="eng-actions eng-no-print">
              <button type="button" onClick={() => printCard(`certificate-${c.id}`)}>🖨️ Print / Save PDF</button>
              <button type="button" onClick={() => download('participation-certificate.txt', `${c.title}\n\nName of Certificate Holder: ${c.participant.name}\nSchool: ${c.participant.schoolName}\nIssued: ${date(c.issuedAt)}\nStatus: ${c.revokedAt ? 'REVOKED' : 'VALID'}\nVerify current validity: ${location.origin}/verify/${c.publicCode}`)}>📄 Download certificate text</button>
            </div>
            {admin && !c.revokedAt && <RevokeForm busy={busy} save={reason => mutate(() => api.post(`/engagement/certificates/${c.id}/revoke`, { reason }), 'Certificate revoked. Public verification now reports it as invalid.')}/>}
          </article>
        </Panel>
      ))}
       {!certificates.length && <EmptyState title="No certificates are ready yet" description={admin ? (overview?.events.some(e => e.status === 'COMPLETED') && overview?.participants.length ? 'Choose a participant with PRESENT attendance at a completed event, then issue a certificate above.' : 'Certificates require a completed event and recorded PRESENT attendance. Create participants in Education and complete a visit in Events first.') : 'Certificates appear after an administrator confirms eligibility and issues them.'}/>} {admin && import.meta.env.DEV && !certificates.length && <Panel title="Development demo setup" subtitle="For local development only"><p>Need selectable completed events and certificate-ready dummy records? On an empty development database, run the documented demo seed:</p><pre className="eng-code">$env:NODE_ENV='development'; $env:DEMO_SEED='true'; npm run db:seed:demo</pre><p className="eng-help">The seed refuses production and non-empty databases. See <code>DEMO-SEED.md</code> in the project for the full setup.</p></Panel>}<p className="eng-help">Download saves a .txt certificate. Print / Save PDF opens the browser print dialog. The public verification page shows validity, title, and dates only; participant identity stays private.</p>
    </>}
    {tab === 'inbox' && <>
      {admin && <Panel title="Send an announcement or reminder" subtitle="Delivery is to the in-app inbox only. Select accounts, approved event registrants, or both."><form className="eng-form" onSubmit={e => { e.preventDefault(); void mutate(async () => { await api.post('/engagement/announcements', { ...message, eventId: message.eventId || undefined }); setMessage({ ...message, title: '', body: '' }); }, 'Message delivered to the selected in-app inboxes.'); }}><fieldset disabled={busy}><label>Title<input required maxLength={180} value={message.title} onChange={e => setMessage({ ...message, title: e.target.value })}/></label><label>Message<textarea required rows={4} maxLength={10000} value={message.body} onChange={e => setMessage({ ...message, body: e.target.value })}/></label><label>Type<select value={message.kind} onChange={e => setMessage({ ...message, kind: e.target.value })}><option>ANNOUNCEMENT</option><option>REMINDER</option></select></label><label>Approved event registrants<select value={message.eventId} onChange={e => setMessage({ ...message, eventId: e.target.value })}><option value="">No event recipients</option>{overview?.events.map(e => <option key={e.id} value={e.id}>{e.title} · {e.schoolName}</option>)}</select></label><fieldset className="eng-recipient-list"><legend>Individual accounts</legend>{overview?.accounts.map(a => <label className="eng-check" key={a.id}><input type="checkbox" checked={message.userIds.includes(a.id)} onChange={e => setMessage({ ...message, userIds: e.target.checked ? [...message.userIds, a.id] : message.userIds.filter(id => id !== a.id) })}/>{a.name} {a.schoolName && `· ${a.schoolName}`}</label>)}</fieldset><button disabled={!message.eventId && !message.userIds.length}>Send to inbox</button></fieldset></form></Panel>}
      {inbox.map(d => <Panel key={d.id} title={d.announcement.title} subtitle={`${d.announcement.kind} · ${date(d.announcement.createdAt)}`} action={<span className="eng-badge">{d.readAt ? 'Read' : 'Unread'}</span>}><p className="eng-content">{d.announcement.body}</p>{d.readAt ? <p className="eng-help">Read {date(d.readAt)}</p> : <button disabled={busy} onClick={() => void mutate(() => api.post(`/engagement/inbox/${d.id}/read`), 'Message marked as read.')}>Mark as read</button>}</Panel>)}{!inbox.length && <EmptyState title="All quiet for now" description="Announcements, reminders, review updates, and certificate notices will appear here."/>}
      {admin && <Panel title="Sent messages & read receipts">{sent.length ? sent.map(s => <div className="eng-sent" key={s.id}><strong>{s.title}</strong><span>{s.deliveries.filter(d => d.readAt).length} / {s.deliveries.length} read</span><details><summary>Recipient receipts</summary>{s.deliveries.map(d => <p key={d.userId}>{overview?.accounts.find(a => a.id === d.userId)?.name || 'Unavailable account'} · {d.readAt ? date(d.readAt) : 'Unread'}</p>)}</details></div>) : <p>No messages sent yet.</p>}</Panel>}
    </>}
    </>}
  </div>;
}

function SubmissionForm({ assignment, participants, busy, save }: { assignment: Assignment; participants: Overview['participants']; busy: boolean; save: (data: { participantId: string; response: string }) => Promise<void> }) {
  const [participantId, setParticipantId] = useState(''), [response, setResponse] = useState('');
  const existing = assignment.submissions.find(s => s.participantId === participantId);
  return <form className="eng-form" onSubmit={e => { e.preventDefault(); void save({ participantId, response }); }}><fieldset disabled={busy}><legend>Submit for a participant you coordinate</legend><label>Participant<select required value={participantId} onChange={e => { setParticipantId(e.target.value); setResponse(assignment.submissions.find(s => s.participantId === e.target.value)?.response || ''); }}><option value="">Choose participant</option>{participants.map(p => <option key={p.id} value={p.id}>{p.name} · {p.schoolName}</option>)}</select></label>{participantId && <p className="eng-help">{existing ? (existing.score === null ? 'Awaiting review' : 'Reviewed; updating will clear the previous score and review.') : assignment.dueAt && new Date(assignment.dueAt) < new Date() ? 'Overdue · late submissions are accepted' : 'Not started'}</p>}<label>Response<textarea required maxLength={20000} rows={4} value={response} onChange={e => setResponse(e.target.value)}/></label><button disabled={!participants.length}>{existing ? 'Update submission' : 'Submit response'}</button>{!participants.length && <p>Create a participant in Education before submitting.</p>}</fieldset></form>;
}
function ReviewForm({ submission, maximum, busy, save }: { submission: Submission; maximum: number; busy: boolean; save: (data: { score: number; review: string }) => Promise<void> }) {
  const [score, setScore] = useState(submission.score ?? 0), [review, setReview] = useState(submission.review || '');
  return <form className="eng-form" onSubmit={e => { e.preventDefault(); void save({ score, review }); }}><fieldset disabled={busy}><label>Score (out of {maximum})<input type="number" required min={0} max={maximum} value={score} onChange={e => setScore(Number(e.target.value))}/></label><label>Feedback<textarea required maxLength={10000} value={review} onChange={e => setReview(e.target.value)}/></label><button>Save review & notify</button></fieldset></form>;
}
function RevokeForm({ busy, save }: { busy: boolean; save: (reason: string) => Promise<void> }) { const [reason, setReason] = useState(''); return <form className="eng-form eng-no-print" onSubmit={e => { e.preventDefault(); void save(reason); }}><fieldset disabled={busy}><label>Revocation reason<input required maxLength={1000} value={reason} onChange={e => setReason(e.target.value)}/></label><button>Revoke certificate</button></fieldset></form>; }
