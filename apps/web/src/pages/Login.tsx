import { FormEvent, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { api } from '../lib/api';
import { loginDestination } from '../lib/loginDestination';
import '../auth-design.css';

export default function Login() {
  const { type } = useParams();
  const isAdmin = type === 'admin';
  const isStudent = type === 'student';
  const { refresh } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (loading) return;
    setError('');
    if (!username.trim()) { setError('Enter your username or email address.'); return; }
    setLoading(true);
    try {
      // Check the selected role before committing the session to the browser.
      const { data } = await api.post('/auth/login', { username: username.trim(), password });
      const expected = isAdmin ? data.user.role === 'ADMIN' : data.user.role === 'USER' && (isStudent ? data.user.accountType === 'STUDENT' : data.user.accountType !== 'STUDENT');
      if (!expected) {
        throw new Error(`This account belongs to another portal. Choose the correct portal to sign in.`);
      }
      localStorage.setItem('sow_token', data.token);
      localStorage.setItem('sow_user', JSON.stringify(data.user));
      await refresh();
      setPassword('');
       navigate(loginDestination(isAdmin ? 'admin' : isStudent ? 'student' : 'user', searchParams.get('next')), { replace: true });
    } catch (e: any) {
      setError(e.response?.data?.message || e.message || 'Unable to sign in. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="sow-auth sow-auth-page">
      <div className="sow-auth-shell">
        <section className="sow-auth-story" aria-labelledby="login-story-title">
          <Link className="sow-auth-brand" to="/"><img src="/vijnan-bharati-logo.png" alt="Vijnan Bharati" /><span>SCIENCE ON WHEEL<small>A Vijnan Bharati initiative</small></span></Link>
          <div className="sow-auth-story-copy"><span className="sow-auth-kicker">CURIOSITY HAS NO LIMITS</span><h1 id="login-story-title">Big discoveries.<br /><em>Brighter futures.</em></h1><p>A world of hands-on science, brought right to your school. Your next learning adventure starts here.</p></div>
          <div className="sow-auth-orbit" aria-hidden="true"><span className="sow-auth-orbit-ring" /><span className="sow-auth-orbit-ring" /><span className="sow-auth-orbit-core">✦</span><span className="sow-auth-orbit-label">EXPLORE · EXPERIMENT · DISCOVER</span></div>
          <p className="sow-auth-story-foot">From classroom questions to real-world discoveries.</p>
        </section>
        <section className="sow-auth-panel" aria-labelledby="login-title">
          <Link className="sow-auth-back" to="/login">← Portal selection</Link>
           <span className="sow-auth-badge">{isAdmin ? 'ADMIN PORTAL' : isStudent ? 'STUDENT LOGIN' : 'SCHOOL PORTAL'}</span>
           <h2 id="login-title">{isAdmin ? 'Admin Login' : isStudent ? 'Student Login' : 'School Login'}</h2>
           <p className="sow-auth-muted">{isAdmin ? 'Sign in to review registrations, coordinate visits, and support the next generation of scientists.' : isStudent ? 'Sign in to play science games, take quizzes and explore experiments.' : 'Sign in to manage your school profile, explore visits, and keep the curiosity going.'}</p>
          <form onSubmit={submit} className="sow-auth-form" aria-busy={loading}>
            <label htmlFor="login-username">Username or email<input id="login-username" name="username" value={username} onChange={e => setUsername(e.target.value)} required autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder="Enter your username or email" disabled={loading} /></label>
            <div className="sow-auth-field"><label htmlFor="login-password">Password</label><div className="sow-auth-password"><input id="login-password" name="password" type={showPassword ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} required autoComplete="current-password" placeholder="Enter your password" disabled={loading} /><button type="button" onClick={() => setShowPassword(v => !v)} aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword}>{showPassword ? 'Hide' : 'Show'}</button></div></div>
            {error && <div className="sow-auth-message sow-auth-error" role="alert">{error}</div>}
             <button className="sow-auth-primary" type="submit" disabled={loading}>{loading ? 'Signing in…' : isAdmin ? 'Sign in as Admin →' : isStudent ? 'Sign in as Student →' : 'Sign in to School Portal →'}</button>
          </form>
            {!isAdmin && <p className="sow-auth-panel-foot">{isStudent ? <>New learner?<br /><Link className="sow-auth-register-link" to="/register/student">Create a student account →</Link></> : <>New to Science on Wheel?<br /><Link className="sow-auth-register-link" to="/register">Create school account / Register your school →</Link></>}</p>}
           <p className="sow-auth-fine">{isAdmin ? 'Admin Login · For authorized Science on Wheel administrators.' : isStudent ? 'Students cannot manage school profiles, rosters or attendance.' : 'For registered schools and school coordinators.'}</p>
        </section>
      </div>
    </main>
  );
}
