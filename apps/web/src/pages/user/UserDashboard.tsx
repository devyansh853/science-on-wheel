import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useInvalidation } from '../../lib/invalidation';
import { SUBJECTS } from './Experiments';
import { PageHero, MetricStrip, Panel, EmptyState } from '../../components/Studio';
import '../../styles/operations.css';

export default function UserDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState<{ events: any[]; experiments: any[]; registrations: any[]; staff: any[]; gamification: any } | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  function load(silent = false) {
    if (!silent) setLoading(true);
    setError('');
    Promise.all([api.get('/events'), api.get('/experiments'), api.get('/events/my-registrations'), api.get('/users/school-coordinators'), api.get('/games/user-profile')])
      .then(([a,b,c,d,g]) => setData({ events: a.data, experiments: b.data, registrations: c.data, staff: d.data, gamification: g.data }))
      .catch(() => { if (!silent) setError('Your school overview could not be loaded. Please try again.'); })
      .finally(() => setLoading(false));
  }
  useInvalidation(['events','registrations','education','experiments','quizzes','games','users'], () => load(true));
  useEffect(() => { load(); }, []);
  const metric = (value: number | undefined) => loading ? '…' : error ? '—' : value ?? 0;
  const upcoming = data?.events.filter(e => e.status !== 'CANCELLED' && e.scheduledDate && new Date(e.scheduledDate).getTime() >= new Date().setHours(0,0,0,0)).sort((a,b) => new Date(a.scheduledDate).getTime() - new Date(b.scheduledDate).getTime()) || [];
  const SCIENCE_FACTS = [
    { topic: 'Astrophysics', fact: 'Sunlight reaching your eyes right now took 8 minutes and 20 seconds to travel 149.6 million kilometres through vacuum at 299,792 km/s!', icon: '☀️' },
    { topic: 'Quantum Chemistry', fact: 'If an atom were enlarged to the size of a football stadium, the nucleus would be the size of a marble at center field, and electrons would buzz around the outer stands!', icon: '⚛️' },
    { topic: 'Molecular Genetics', fact: 'If you unraveled all the DNA molecules in a single human body and laid them end-to-end, it would stretch approximately 10 billion miles—from Earth to Pluto and back!', icon: '🧬' },
    { topic: 'Geology & Gas Laws', fact: 'The Mariana Trench at 11,034 m depth exerts a crushing hydrostatic pressure of 1,086 bar—over 1,000 times atmospheric pressure at sea level!', icon: '🌋' },
    { topic: 'Classical Mechanics', fact: 'A roller coaster loop must be teardrop-shaped (clothoid loop) rather than circular to keep centripetal acceleration smooth and prevent riders from blacking out!', icon: '🎢' }
  ];
  const [factIndex, setFactIndex] = useState(0);

  return <div className="ops-page">
    <PageHero eyebrow="YOUR SCHOOL · SCIENCE ON WHEEL" title={`A new day of discovery, ${user?.name || 'explorer'}.`} description="Bring practical science closer. Plan your next visit, find a classroom experiment, and keep your school connected." actions={<><Link className="primary ops-link" to="/user/events">Explore events ↗</Link><Link className="ops-link" to="/user/school-registration">School details</Link></>} />
    {error && <div className="ops-alert" role="alert">{error} <button onClick={() => load()}>Try again</button></div>}
    {loading && <p className="ops-muted" role="status">Loading your school overview…</p>}
    <MetricStrip items={[{label:'Upcoming events',value:metric(upcoming.length),detail:'Dated, non-cancelled events'}, {label:'Your visit requests',value:metric(data?.registrations.length),detail:'Registrations on your account'}, {label:'School accounts',value:metric(data?.staff.length),detail:'Accounts returned for your school'}, {label:'Experiments',value:metric(data?.experiments.length),detail:'Available in the learning library'}]} />

    {/* Daily Science Discovery Widget */}
    <div style={{ margin: '20px 0', padding: '18px 22px', borderRadius: '16px', background: 'linear-gradient(110deg, rgba(30, 41, 59, 0.7), rgba(15, 23, 42, 0.85))', border: '1px solid rgba(56, 189, 248, 0.25)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', flexWrap: 'wrap' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flex: '1 1 300px' }}>
        <span style={{ fontSize: '32px', filter: 'drop-shadow(0 0 10px rgba(56, 189, 248, 0.4))' }}>{SCIENCE_FACTS[factIndex].icon}</span>
        <div>
          <span style={{ fontSize: '10px', fontWeight: '800', letterSpacing: '0.12em', color: '#38bdf8', textTransform: 'uppercase' }}>TODAY'S STEM DISCOVERY · {SCIENCE_FACTS[factIndex].topic}</span>
          <p style={{ margin: '4px 0 0', fontSize: '13.5px', color: '#e2e8f0', lineHeight: 1.6 }}>{SCIENCE_FACTS[factIndex].fact}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={() => setFactIndex((factIndex + 1) % SCIENCE_FACTS.length)}
        style={{ padding: '8px 16px', borderRadius: '10px', background: 'rgba(56, 189, 248, 0.12)', border: '1px solid rgba(56, 189, 248, 0.3)', color: '#7dd3fc', fontSize: '12px', fontWeight: '700', cursor: 'pointer', whiteSpace: 'nowrap' }}
      >
        Inspire Me ✦
      </button>
    </div>

     <div className="ops-main-grid">
       <Panel title="Your science journey" subtitle="Verified progress from completed virtual science challenges." action={<Link to="/user/games">Open game centre →</Link>}>
         <div className="ops-details"><div><dt>Level</dt><dd>{data?.gamification?.level ?? '—'}</dd></div><div><dt>Verified XP</dt><dd>{data?.gamification?.totalXp ?? '—'}</dd></div><div><dt>Badges</dt><dd>{data?.gamification?.badges?.filter((b: any) => b.unlocked).length ?? 0}</dd></div><div><dt>Streak</dt><dd>{data?.gamification?.streakDays ?? 0} days</dd></div></div><div className="ops-progress"><progress max={100} value={(data?.gamification?.totalXp || 0) % 100} aria-label="Progress to next science level"/><small>{100 - ((data?.gamification?.totalXp || 0) % 100)} XP to the next level</small></div>
         {!data?.gamification?.recentScores?.length && <p className="ops-muted">Complete a verified challenge to earn XP, unlock badges and appear on the leaderboard.</p>}
       </Panel>
       <Panel title="Your visit desk" subtitle="Requests and event schedules, in one place." action={<Link to="/user/events">View events →</Link>}>
        {!loading && !error && (data?.registrations.length ? <div className="ops-records">{data.registrations.slice(0,4).map(r => <article className="ops-record" key={r.id}><div className="ops-date-tile" aria-hidden="true">↗</div><div><span className="ops-kicker">{r.event?.scheduledDate ? new Date(r.event.scheduledDate).toLocaleDateString() : 'Date to be confirmed'}</span><h3>{r.event?.title || 'Event registration'}</h3><p>{r.event?.schoolName || 'School not specified'}</p></div><span className="ops-badge">{r.status}</span></article>)}</div> : <EmptyState title="Your next visit starts here" description="Browse the event calendar and submit a registration. Your requests will appear here." action={<Link to="/user/events">Find an event →</Link>} />)}
        {!loading && !error && upcoming.length > 0 && <div className="ops-next"><span className="ops-kicker">NEXT ON THE EVENT CALENDAR</span><h3>{upcoming[0].title}</h3><p>{new Date(upcoming[0].scheduledDate).toLocaleDateString()} · {upcoming[0].schoolName || 'School not specified'}</p><small>Calendar listing; participation depends on your registration status.</small></div>}
      </Panel>
      <Panel title="School identity" subtitle="Your account's school details.">
        <div className="ops-school-mark" aria-hidden="true">S/W</div><h3>{user?.schoolName || 'Add your school name'}</h3>
        <dl className="ops-details"><div><dt>UDISE code</dt><dd>{user?.udiseCode || 'Not provided'}</dd></div><div><dt>District</dt><dd>{user?.district || 'Not provided'}</dd></div><div><dt>Board / medium</dt><dd>{[user?.board,user?.medium].filter(Boolean).join(' · ') || 'Not provided'}</dd></div></dl>
        <Link className="ops-link" to="/user/education">Manage school classroom & accounts →</Link>
      </Panel>
    </div>
    <Panel title="Follow your curiosity" subtitle="Discover practical learning by subject." action={<Link to="/user/experiments">Full experiment library →</Link>}><div className="ops-subjects">{SUBJECTS.map(s => <Link className="ops-subject" to="/user/experiments" key={s.id}><span aria-hidden="true">{s.icon}</span><h3>{s.name}</h3><p>{loading ? 'Loading…' : error ? 'Library unavailable' : `${data?.experiments.filter(e => e.subject === s.name).length || 0} experiments`}</p><b aria-hidden="true">↗</b></Link>)}</div></Panel>
    <div className="ops-quick-links"><Link to="/user/games"><span>PLAY & DISCOVER</span><strong>Interactive science games ↗</strong></Link><Link to="/user/engagement"><span>CERTIFICATES & MEDIA</span><strong>Generate luxury certificates ↗</strong></Link></div>
  </div>;
}
