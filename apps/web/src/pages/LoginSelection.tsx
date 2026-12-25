import { Link } from 'react-router-dom';
import '../auth-design.css';

export default function LoginSelection() {
  return (
    <main className="sow-auth sow-auth-page">
      <div className="sow-auth-shell">
        <section className="sow-auth-story" aria-labelledby="welcome-title">
          <Link className="sow-auth-brand" to="/"><img src="/vijnan-bharati-logo.png" alt="Vijnan Bharati" /><span>SCIENCE ON WHEEL<small>A Vijnan Bharati initiative</small></span></Link>
          <div className="sow-auth-story-copy"><span className="sow-auth-kicker">A LABORATORY. A JOURNEY. A POSSIBILITY.</span><h1 id="welcome-title">Science beyond<br /><em>the classroom.</em></h1><p>Interactive experiments. Hands-on discoveries. A mobile science laboratory that brings a universe of possibilities to your school.</p></div>
          <div className="sow-auth-orbit" aria-hidden="true"><span className="sow-auth-orbit-ring" /><span className="sow-auth-orbit-ring" /><span className="sow-auth-orbit-core">✦</span><span className="sow-auth-orbit-label">SMALL QUESTIONS. BIG DISCOVERIES.</span></div>
          <div className="sow-auth-subjects"><span>Physics</span><span>Chemistry</span><span>Biology</span><span>Mathematics</span></div>
        </section>
        <section className="sow-auth-panel" aria-labelledby="portal-title">
          <span className="sow-auth-kicker">YOUR JOURNEY STARTS HERE</span><h2 id="portal-title">Find your portal.</h2><p className="sow-auth-muted">Choose your space to connect, plan, and discover with Science on Wheel.</p>
           <div className="sow-auth-portals">
             <Link className="sow-auth-portal" to="/login/user"><span className="sow-auth-portal-icon" aria-hidden="true">⌂</span><span><strong>School Login</strong><small>For schools & coordinators</small><span>Manage your school and explore science visits.</span></span><b aria-hidden="true">↗</b></Link>
             <Link className="sow-auth-portal sow-auth-portal-student" to="/login/student"><span className="sow-auth-portal-icon" aria-hidden="true">✦</span><span><strong>Student Login</strong><small>For learners</small><span>Play science games, take quizzes and explore experiments.</span></span><b aria-hidden="true">↗</b></Link>
             <Link className="sow-auth-portal sow-auth-portal-admin" to="/login/admin"><span className="sow-auth-portal-icon" aria-hidden="true">▦</span><span><strong>Admin Portal</strong><small>For the Science on Wheel team</small><span>Coordinate visits, registrations, and resources.</span></span><b aria-hidden="true">↗</b></Link>
          </div>
          <div className="sow-auth-register-callout"><span className="sow-auth-badge">NEW SCHOOL?</span><h3>Bring discovery to your doorstep.</h3><p>Create your school profile to get started.</p><Link className="sow-auth-primary" to="/register">Register your school <span aria-hidden="true">→</span></Link></div>
          <p className="sow-auth-fine">An initiative by Vijnan Bharati to inspire scientific thinking.</p>
        </section>
      </div>
    </main>
  );
}
