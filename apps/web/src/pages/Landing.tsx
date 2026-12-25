import { Link } from 'react-router-dom';
import '../landing.css';

function ScienceIcon({ kind, className = '' }: { kind: 'atom' | 'flask' | 'leaf' | 'grid' | 'arrow' | 'school'; className?: string }) {
  return <svg className={className} width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {kind === 'atom' && <><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(-45 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(45 12 12)"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/></>}
    {kind === 'flask' && <><path d="M9 3h6M10 3v7L4.5 19a1.3 1.3 0 0 0 1.1 2h12.8a1.3 1.3 0 0 0 1.1-2L14 10V3M7 15h10"/><path d="M10 18h.01M14 17h.01"/></>}
    {kind === 'leaf' && <><path d="M20 3C8 2 2 8 5 16c8 6 17-2 15-13ZM4 21 16 8M8 17v-6M8 17h6"/></>}
    {kind === 'grid' && <><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></>}
    {kind === 'arrow' && <path d="M5 12h14m-6-6 6 6-6 6"/>}
    {kind === 'school' && <><path d="m3 10 9-7 9 7v11H3ZM9 21v-7h6v7M7 11h.01M17 11h.01"/><path d="M12 7v3"/></>}
  </svg>;
}

const discoveries = [
  { name: 'Physics', label: 'QUESTION THE EVERYDAY', description: 'From light and motion to the invisible forces that shape our world.', kind: 'atom' as const, theme: 'violet', formula: 'E = mc²' },
  { name: 'Chemistry', label: 'A LITTLE REACTION. A BIG IDEA.', description: 'Explore matter, mixtures and the fascinating science of change.', kind: 'flask' as const, theme: 'coral', formula: 'H₂O' },
  { name: 'Life sciences', label: 'LOOK CLOSER. FIND WONDER.', description: 'Discover the patterns and possibilities in the living world around us.', kind: 'leaf' as const, theme: 'teal', formula: 'DNA' },
];

export default function Landing() {
  return (
    <div className="home-page" id="home-top">
      <a className="home-skip" href="#home-main">Skip to content</a>
      <aside className="home-rail" aria-label="Quick navigation">
        <a href="#home-top" className="home-rail-mark" aria-label="Science on Wheel home"><ScienceIcon kind="atom"/></a>
        <nav><a href="#home-top" className="home-rail-link" aria-label="Home" title="Home"><ScienceIcon kind="grid"/></a><a href="#home-discover" className="home-rail-link" aria-label="Discover science" title="Discover science"><ScienceIcon kind="flask"/></a><Link to="/register" className="home-rail-link" aria-label="Register your school" title="Register your school"><ScienceIcon kind="school"/></Link></nav>
        <span className="home-rail-caption">CURIOSITY IN MOTION</span><span className="home-rail-dot"/>
      </aside>
      <div className="home-shell">
        <header className="home-header">
          <Link to="/" className="home-brand" aria-label="Science on Wheel, Vijnan Bharati home"><img src="/vijnan-bharati-logo.png" alt=""/><span>Science on Wheel<small>AN INITIATIVE OF VIJNAN BHARATI</small></span></Link>
           <nav className="home-top-nav" aria-label="Main navigation"><a href="#home-about">The initiative</a><a href="#home-discover">Discover</a><Link className="home-top-login home-top-school" to="/login/user">School Login <span aria-hidden="true">↗</span></Link><Link className="home-top-login home-top-student" to="/login/student">Student Login <span aria-hidden="true">↗</span></Link><Link className="home-top-login home-top-admin" to="/login/admin">Admin Login <span aria-hidden="true">↗</span></Link><Link className="home-top-login home-top-compact" to="/login">Login options <span aria-hidden="true">↗</span></Link></nav>
          <Link to="/register" className="home-button home-button-small">Register your school <ScienceIcon kind="arrow"/></Link>
        </header>
        <main id="home-main">
          <section className="home-hero" aria-labelledby="home-hero-title">
            <div className="home-hero-copy">
              <div className="home-eyebrow"><span className="home-status-light"/> THE MOBILE SCIENCE EXPERIENCE</div>
              <h1 id="home-hero-title">A world of wonder.<br/>Now on <em>wheels.</em></h1>
              <p className="home-hero-description">Big discoveries begin with a little curiosity. We bring hands-on science to your school, turning everyday questions into extraordinary learning experiences.</p>
              <div className="home-hero-actions"><Link to="/register" className="home-button">Bring science to your school <ScienceIcon kind="arrow"/></Link><a href="#home-discover" className="home-text-link">Explore the possibilities <span aria-hidden="true">↗</span></a></div>
              <nav className="home-account-links" aria-label="School and student accounts"><div><strong>For schools</strong><Link className="home-login-link" to="/login/user">School Login →</Link><Link to="/register">Register your school →</Link></div><div><strong>For curious learners</strong><Link className="home-login-link" to="/login/student">Student Login →</Link><Link to="/register/student">Create student account →</Link></div></nav>
              <div className="home-hero-note"><span className="home-note-symbol"><ScienceIcon kind="atom"/></span><span>A mobile laboratory. A world of possibilities.<small>Hands-on learning with Vijnan Bharati.</small></span></div>
            </div>
            <div className="home-hero-art">
              <div className="home-art-orbit"/>
              <img className="home-portal" src="/science-portal.svg" alt="An illuminated cyan and violet science portal with an atom, laboratory flask and orbiting planets above a futuristic laboratory platform." fetchPriority="high"/>
              <div className="home-art-label"><span className="home-status-light"/> CURIOSITY, UNLOCKED</div>
              <div className="home-floating-card"><span className="home-floating-icon"><ScienceIcon kind="flask"/></span><div>Less memorising.<br/><strong>More discovering.</strong></div><span className="home-floating-spark" aria-hidden="true">✦</span></div>
              <span className="home-art-coordinate">SCIENCE BEYOND THE TEXTBOOK / 01</span>
            </div>
          </section>
          <section className="home-feature-strip" aria-label="Our approach">
            <div className="home-strip-intro">A new way to <strong>experience science.</strong></div>
            <div><ScienceIcon kind="flask"/><span>Hands-on experiments<small>Learn by doing</small></span></div>
            <div><ScienceIcon kind="school"/><span>A lab at your doorstep<small>Learning that travels</small></span></div>
            <div><ScienceIcon kind="atom"/><span>Curiosity without limits<small>Ask. Explore. Discover.</small></span></div>
          </section>
          <section className="home-discover" id="home-discover" aria-labelledby="home-discover-title">
            <div className="home-section-heading"><div><span className="home-eyebrow">FOLLOW YOUR CURIOSITY</span><h2 id="home-discover-title">Small experiments. <em>Big possibilities.</em></h2></div><Link to="/login/user" className="home-text-link">Explore the school portal <ScienceIcon kind="arrow"/></Link></div>
            <div className="home-discovery-grid">{discoveries.map(item => <article key={item.name} className={`home-discovery-card home-card-${item.theme}`}>
              <div className="home-card-art" aria-hidden="true"><div className="home-card-orbit"/><span className="home-card-formula">{item.formula}</span><ScienceIcon kind={item.kind} className="home-card-science-icon"/><span className="home-card-star">✦</span><span className="home-card-star home-card-star-small">+</span></div>
              <div className="home-card-content"><span className="home-card-label">{item.label}</span><h3>{item.name}</h3><p>{item.description}</p><Link to="/login/user" className="home-card-link" aria-label={`Explore ${item.name.toLowerCase()} in the school portal`}>Explore in school portal <span><ScienceIcon kind="arrow"/></span></Link></div>
            </article>)}</div>
          </section>
          <section className="home-about" id="home-about" aria-labelledby="home-about-title">
            <div className="home-about-intro"><span className="home-eyebrow">THE SCIENCE ON WHEEL INITIATIVE</span><h2 id="home-about-title">Taking the lab further.<br/><em>Bringing learning closer.</em></h2><p>A specially equipped mobile laboratory connects classrooms with practical STEM learning. An initiative of Vijnan Bharati, Science on Wheel makes space for students to experiment, ask questions and see science in action.</p><Link to="/register" className="home-text-link">Be part of the journey <ScienceIcon kind="arrow"/></Link></div>
            <div className="home-steps"><article><span>01</span><div><h3>Introduce your school</h3><p>Register your school and share your details to get started.</p></div></article><article><span>02</span><div><h3>Connect through your portal</h3><p>Sign in to find school information, events and visit updates.</p></div></article><article><span>03</span><div><h3>Keep curiosity moving</h3><p>Explore experiments, science games and quizzes in the school portal.</p></div></article></div>
          </section>
          <section className="home-final-cta"><div className="home-cta-planet" aria-hidden="true"/><div><span className="home-eyebrow">THE NEXT DISCOVERY STARTS HERE</span><h2>Make room for a little <em>wonder.</em></h2><p>Bring your school into the Science on Wheel journey.</p></div><Link to="/register" className="home-button">Register your school <ScienceIcon kind="arrow"/></Link></section>
        </main>
        <footer className="home-footer"><Link to="/" className="home-footer-brand"><ScienceIcon kind="atom"/> Science on Wheel <span> / Vijnan Bharati</span></Link><span>Moving science. Inspiring minds.</span><nav aria-label="Footer navigation"><Link to="/login/user">School login</Link><Link to="/login/student">Student Login</Link><Link to="/register/student">Create student account</Link><Link to="/login/admin">Admin login <span aria-hidden="true">↗</span></Link></nav></footer>
      </div>
    </div>
  );
}
