import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import '../auth-design.css';

export default function StudentRegistration() {
  const navigate = useNavigate();
  const { refresh } = useAuth();
  const [form, setForm] = useState({ name: '', username: '', email: '', password: '', confirmation: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  function change(key: keyof typeof form, value: string) { setForm(prev => ({ ...prev, [key]: value })); setError(''); }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (form.password.length < 6) return setError('Use at least 6 characters for your password.');
    if (form.password !== form.confirmation) return setError('Passwords do not match.');
    setLoading(true); setError('');
    try {
      const { data } = await api.post('/auth/register-student', { username: form.username.trim(), email: form.email.trim(), name: form.name.trim(), password: form.password });
      localStorage.setItem('sow_token', data.token); localStorage.setItem('sow_user', JSON.stringify(data.user));
      await refresh();
      navigate('/student', { replace: true });
    } catch (err: any) { setError(err.response?.data?.message || 'Unable to create your student account. Please try again.'); }
    finally { setLoading(false); }
  }
  return <main className="sow-auth sow-auth-page"><div className="sow-auth-shell">
    <section className="sow-auth-story" aria-labelledby="student-registration-story"><Link className="sow-auth-brand" to="/"><img src="/vijnan-bharati-logo.png" alt="Vijnan Bharati" /><span>SCIENCE ON WHEEL<small>A Vijnan Bharati initiative</small></span></Link><div className="sow-auth-story-copy"><span className="sow-auth-kicker">YOUR NEXT DISCOVERY</span><h1 id="student-registration-story">Learn by doing.<br /><em>Make it yours.</em></h1><p>Create a learner account for science games, quizzes and guided experiments.</p></div><p className="sow-auth-story-foot">School records, rosters and attendance remain managed by school accounts.</p></section>
    <section className="sow-auth-panel" aria-labelledby="student-registration-title"><Link className="sow-auth-back" to="/login/student">← Student login</Link><span className="sow-auth-badge">STUDENT ACCOUNT</span><h2 id="student-registration-title">Create your account.</h2><p className="sow-auth-muted">Use your account to practise, play and track your own learning progress.</p><form onSubmit={submit} className="sow-auth-form" aria-busy={loading}>
      <label>Full name<input value={form.name} onChange={e => change('name', e.target.value)} required minLength={2} autoComplete="name" disabled={loading} /></label>
      <label>Username<input value={form.username} onChange={e => change('username', e.target.value)} required minLength={3} autoComplete="username" autoCapitalize="none" disabled={loading} /></label>
      <label>Email address<input type="email" value={form.email} onChange={e => change('email', e.target.value)} required autoComplete="email" disabled={loading} /></label>
      <label>Password<input type="password" value={form.password} onChange={e => change('password', e.target.value)} required minLength={6} autoComplete="new-password" disabled={loading} /></label>
      <label>Confirm password<input type="password" value={form.confirmation} onChange={e => change('confirmation', e.target.value)} required autoComplete="new-password" disabled={loading} /></label>
      {error && <div className="sow-auth-message sow-auth-error" role="alert">{error}</div>}
      <button className="sow-auth-primary" disabled={loading}>{loading ? 'Creating account…' : 'Create student account →'}</button>
    </form><p className="sow-auth-fine">Student accounts cannot manage school profiles, rosters or attendance.</p></section>
  </div></main>;
}
