import type { FormEvent } from 'react';
import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { useInvalidation } from '../../lib/invalidation';
import { PageHero, Panel } from '../../components/Studio';
import '../../styles/learning.css';

type Field = { key: string; label: string; type: string; options?: string[] };

export default function StudentFeedback() {
  const [events, setEvents] = useState<any[]>([]);
  const [fields, setFields] = useState<Field[]>([]);
  const [eventId, setEventId] = useState('');
  const [rating, setRating] = useState(5);
  const [comments, setComments] = useState('');
  const [details, setDetails] = useState<Record<string, string | number>>({});
  const [loading, setLoading] = useState(true), [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(''), [success, setSuccess] = useState('');
  const load = () => {
    Promise.all([api.get('/events/my-registrations'), api.get('/feedback/template')]).then(([eventResponse, templateResponse]) => {
      setEvents(eventResponse.data.filter((x: any) => x.status === 'APPROVED').map((x: any) => x.event));
      setFields(templateResponse.data.fields?.STUDENT || []);
    }).catch(() => setError('Some questionnaire options could not load. You can still share your experience.')).finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);
  useInvalidation(['events', 'registrations'], load);
  async function submit(e: FormEvent) {
    e.preventDefault(); if (submitting) return;
    setSubmitting(true); setError(''); setSuccess('');
    try { await api.post('/feedback', { eventId: eventId || null, rating, comments, respondentRole: 'STUDENT', ...details }); setSuccess('Thanks — your feedback has been shared with the Science on Wheel team.'); setComments(''); setDetails({}); }
    catch (err: any) { setError(err.response?.data?.message || 'Feedback could not be sent. Please try again.'); }
    finally { setSubmitting(false); }
  }
  return <div className="learning-page feedback-workspace">
    <PageHero eyebrow="YOUR VOICE MATTERS" title="Share your science experience." description="Tell us what you enjoyed, what helped you learn and what we could make even better. Your response is for the Science on Wheel team." accent="rose" />
    <form onSubmit={submit} className="feedback-form">
      {error && <p role="alert" className="learning-alert">{error}</p>}
      <Panel title="Your visit" subtitle="Choose a visit if you want to connect your feedback to a particular event."><label className="learning-field">Related event<select value={eventId} onChange={e => setEventId(e.target.value)} disabled={loading || submitting}><option value="">General Science on Wheel experience</option>{events.map(event => <option key={event.id} value={event.id}>{event.title}</option>)}</select></label>{loading && <p role="status">Loading event choices…</p>}</Panel>
      <Panel title="How did it feel?" subtitle="Choose a rating from 1 (not great) to 5 (excellent)."><div className="feedback-rating">{[1, 2, 3, 4, 5].map(n => <label key={n} className={rating === n ? 'selected' : ''}><input type="radio" name="rating" value={n} checked={rating === n} onChange={() => setRating(n)} /><span aria-hidden="true">★</span><strong>{n}</strong><small>{['Not great', 'Fair', 'Good', 'Very good', 'Excellent'][n - 1]}</small></label>)}</div></Panel>
      {fields.length > 0 && <Panel title="Your learning" subtitle="These optional questions help us understand what made the activity meaningful."><div className="studio-field-grid">{fields.map(field => <label key={field.key}>{field.label}{field.type === 'rating' || field.type === 'choice' ? <select value={details[field.key] ?? ''} onChange={e => setDetails(prev => ({ ...prev, [field.key]: field.type === 'rating' ? Number(e.target.value) : e.target.value }))}><option value="">Not answered</option>{(field.type === 'rating' ? [1, 2, 3, 4, 5] : field.options || []).map(value => <option key={value} value={value}>{field.type === 'rating' ? `${value} / 5` : value}</option>)}</select> : <textarea rows={2} maxLength={3000} value={details[field.key] ?? ''} onChange={e => setDetails(prev => ({ ...prev, [field.key]: e.target.value }))} />}</label>)}</div></Panel>}
      <Panel title="In your own words"><label className="learning-field">Your feedback <small>Required · at least 3 characters</small><textarea required minLength={3} rows={7} value={comments} onChange={e => setComments(e.target.value)} placeholder="What did you enjoy or learn? What should we try next?" /></label><div className="feedback-submit"><p className="learning-muted">Please do not include names, phone numbers or health details.</p><button className="primary" disabled={submitting}>{submitting ? 'Sending…' : 'Send feedback ↗'}</button></div></Panel>
      {success && <div className="learning-success" role="status"><strong>Feedback received</strong><p>{success}</p></div>}
    </form>
  </div>;
}
