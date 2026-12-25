import type { FormEvent } from 'react';
import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { useInvalidation } from '../../lib/invalidation';
import { PageHero, Panel } from '../../components/Studio';
import '../../styles/learning.css';

export default function Feedback() {
  const [events, setEvents] = useState<any[]>([]);
  const [eventId, setEventId] = useState('');
  const [rating, setRating] = useState(5);
  const [comments, setComments] = useState('');
  const [loading, setLoading] = useState(true);
  const [eventError, setEventError] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [role,setRole] = useState('STUDENT');
  const [fields,setFields] = useState<Record<string,{key:string;label:string;type:string;options?:string[]}[]>>({});
  const [details,setDetails] = useState<Record<string,string|number>>({});
  const [templateError,setTemplateError] = useState('');
  const [myFeedback, setMyFeedback] = useState<any[]>([]);
  const loadTemplate = async () => { try { const r=await api.get('/feedback/template');setFields(r.data.fields);setTemplateError(''); } catch { setTemplateError('Detailed questionnaire could not load. Retry before submitting.'); } };
  const loadMyFeedback = async () => { try { const r = await api.get('/feedback/my-feedback'); setMyFeedback(r.data); } catch {} };
  const loadEvents = async () => {
    setLoading(true); setEventError('');
    try { const r = await api.get('/events/my-registrations'); setEvents(r.data.filter((x:any)=>x.status==='APPROVED').map((x:any)=>x.event)); }
    catch { setEventError('Event choices could not be loaded. You can retry or share general feedback.'); }
    finally { setLoading(false); }
  };
  useEffect(() => { void loadEvents(); void loadTemplate(); void loadMyFeedback(); }, []);
  useInvalidation(['events', 'registrations'], () => { void loadEvents(); });
  useInvalidation(['feedback'], () => { void loadMyFeedback(); });
  async function submit(e: FormEvent) {
    e.preventDefault(); if (submitting) return;
    setSubmitting(true); setError(''); setSuccess('');
    try {
      await api.post('/feedback', { eventId: eventId || null, rating, comments, respondentRole:role, ...details });
      setSuccess('Thank you. Your structured feedback is now available to the Admin.');
      setComments('');
      setDetails({});
      void loadMyFeedback();
    }
    catch (e: any) { setError(e.response?.data?.message || 'Unable to submit feedback. Your responses are still here; please try again.'); }
    finally { setSubmitting(false); }
  }
  return <div className="learning-page feedback-workspace">
    <PageHero eyebrow="YOUR EXPERIENCE · OUR NEXT CHAPTER" title="Help shape the next discovery." description="Tell us what sparked your curiosity and what could be better. Your feedback goes to the Science on Wheel team for review." accent="rose" />
    <div className="feedback-layout"><aside><Panel title="A few thoughtful words" subtitle="A better science experience starts with your perspective."><ol className="feedback-outline"><li><span>01</span><div><strong>Set the context</strong><p>Choose an event or your overall experience.</p></div></li><li><span>02</span><div><strong>Rate the experience</strong><p>Let us know how the experience felt.</p></div></li><li><span>03</span><div><strong>Share your thoughts</strong><p>What worked? What would you change?</p></div></li></ol><div className="learning-note"><h3>Ideas worth sharing</h3><p>Think about the explanations, practical activities, equipment or a moment that made science click.</p></div></Panel></aside>
      <form onSubmit={submit} className="feedback-form">
        <Panel title="Your perspective" subtitle="Separate questionnaires help the team understand the classroom experience. Leave unobserved ratings unanswered."><label className="learning-field">Questionnaire<select value={role} disabled={submitting} onChange={e=>{setRole(e.target.value);setDetails({});}}><option value="STUDENT">Student</option><option value="TEACHER">Teacher</option><option value="STAFF">Staff / science communicator</option></select></label><p className="learning-muted">Do not include student names, phone numbers or health details. Questionnaire type is self-described, not identity verification.</p></Panel>
        <Panel title={`${role === 'STAFF' ? 'Delivery' : 'Learning'} details`} subtitle="All fields in this section are optional. Unanswered ratings stay missing, not zero.">{templateError && <p role="alert">{templateError} <button type="button" onClick={loadTemplate}>Retry</button></p>}<fieldset disabled={submitting}><legend>{role.toLowerCase()} questionnaire</legend><div className="studio-field-grid">{(fields[role] || []).map(f=><label key={f.key}>{f.label}{f.type === 'rating' || f.type === 'choice' ? <select value={details[f.key] ?? ''} onChange={e=>setDetails(prev=>{const next={...prev};if(!e.target.value)delete next[f.key];else next[f.key]=f.type==='rating'?Number(e.target.value):e.target.value;return next;})}><option value="">Not answered / not observed</option>{(f.type==='rating'?[1,2,3,4,5]:f.options || []).map(v=><option key={v} value={v}>{f.type==='rating'?`${v} / 5`:v}</option>)}</select> : f.type === 'count' ? <input type="number" min={0} max={10000} value={details[f.key] ?? ''} onChange={e=>setDetails(prev=>{const next={...prev};if(e.target.value==='')delete next[f.key];else next[f.key]=Number(e.target.value);return next;})}/> : <textarea maxLength={3000} rows={2} value={details[f.key] ?? ''} onChange={e=>setDetails({...details,[f.key]:e.target.value})}/>}</label>)}</div></fieldset></Panel>
        {success && <div className="learning-success" role="status"><strong>Feedback received</strong><p>{success}</p></div>}
        <Panel><fieldset disabled={submitting}><legend><span>01</span> Your visit</legend><p className="learning-muted">Connect your comments to a particular event, if relevant.</p><label className="learning-field">Related event<select value={eventId} onChange={e => setEventId(e.target.value)} disabled={loading}><option value="">General Science on Wheel experience</option>{events.map(e => <option key={e.id} value={e.id}>{e.title}</option>)}</select></label>{loading && <p role="status">Loading event choices…</p>}{eventError && <div className="learning-alert" role="alert">{eventError} <button type="button" className="secondary-button" onClick={loadEvents}>Retry events</button></div>}</fieldset></Panel>
        <Panel><fieldset disabled={submitting}><legend><span>02</span> Overall experience</legend><p className="learning-muted">Choose a rating from 1 (poor) to 5 (excellent).</p><div className="feedback-rating">{[1, 2, 3, 4, 5].map(n => <label key={n} className={rating === n ? 'selected' : ''}><input type="radio" name="rating" value={n} checked={rating === n} onChange={() => setRating(n)}/><span aria-hidden="true">★</span><strong>{n}</strong><small>{['Poor', 'Fair', 'Good', 'Very good', 'Excellent'][n - 1]}</small></label>)}</div></fieldset></Panel>
        <Panel><fieldset disabled={submitting}><legend><span>03</span> In your own words</legend><label className="learning-field">Your feedback <small>Required · at least 3 characters</small><textarea required minLength={3} rows={7} value={comments} onChange={e => setComments(e.target.value)} placeholder="What did you enjoy or learn? How could we improve the experience?"/></label></fieldset><div className="feedback-submit"><p className="learning-muted">Your response is stored for Admin review.</p><button className="primary" disabled={submitting}>{submitting ? 'Sending your feedback…' : 'Send feedback ↗'}</button></div>{error && <p role="alert" className="learning-alert">{error}</p>}</Panel>
        {myFeedback.length > 0 && (
          <Panel title="Your Previous Feedback" subtitle="Responses submitted from your account">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {myFeedback.map((fb) => (
                <div key={fb.id} style={{ padding: '1rem', borderRadius: '8px', border: '1px solid var(--border-color, rgba(255,255,255,0.1))', background: 'rgba(255,255,255,0.02)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                    <strong>{fb.event?.title || 'General Experience'}</strong>
                    <span style={{ color: '#f59e0b', fontSize: '0.9rem' }}>{'★'.repeat(fb.overallRating || 5)} ({fb.overallRating || 5}/5)</span>
                  </div>
                  <p style={{ margin: '0 0 0.5rem 0', fontSize: '0.95rem', color: 'var(--text-color, #e2e8f0)' }}>{fb.comments}</p>
                  <small style={{ color: 'var(--text-muted, #94a3b8)' }}>{new Date(fb.createdAt).toLocaleDateString()} · Role: {fb.respondentRole || 'General'}</small>
                </div>
              ))}
            </div>
          </Panel>
        )}
      </form>
    </div>
  </div>;
}
