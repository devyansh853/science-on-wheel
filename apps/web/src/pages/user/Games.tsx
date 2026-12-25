import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useInvalidation } from '../../lib/invalidation';
import { GameItem, InteractiveGameEngine } from '../../components/InteractiveGameEngine';
import { PageHero, MetricStrip, Panel, EmptyState } from '../../components/Studio';
import '../../styles/local-games.css';
import '../../styles/learning.css';
import { CompletionCelebration } from '../../components/CompletionCelebration';

export default function UserGames() {
  const { user } = useAuth();
  const portal = user?.accountType === 'STUDENT' ? '/student' : '/user';
  const [profile, setProfile] = useState<any>(null), [leaderboard, setLeaderboard] = useState<any[]>([]), [games, setGames] = useState<GameItem[]>([]);
  const [selected, setSelected] = useState<GameItem | null>(null), [experiment, setExperiment] = useState<any>(null);
  const [loading, setLoading] = useState(true), [error, setError] = useState(''), [experimentBusy, setExperimentBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const [tab, setTab] = useState('games'), [filter, setFilter] = useState('All');
  const experimentPanel = useRef<HTMLDivElement>(null);
  useEffect(() => { if (experiment) experimentPanel.current?.focus(); }, [experiment]);
  const load = async () => {
    setError(''); setRefreshing(true);
    try { const [p,l,g] = await Promise.all([api.get('/games/user-profile'), api.get('/games/leaderboard'), api.get('/games')]); setProfile(p.data); setLeaderboard(l.data); setGames(g.data); }
    catch { setError('Could not refresh your science lab. Please retry.'); }
    finally { setLoading(false); setRefreshing(false); }
  };
  useEffect(() => { void load(); }, []);
  useInvalidation(['games', 'experiments'], () => { void load(); });
  const openExperiment = async (id: string) => {
    setExperimentBusy(true); setError('');
    try { const { data } = await api.get(`/experiments/${id}`); setExperiment(data); }
    catch { setError('Could not load this experiment. Please try its link again.'); }
    finally { setExperimentBusy(false); }
  };
  const xp = profile?.totalXp || 0, level = profile?.level || 1;
  return <div className="learning-page games-page verified-games">
    <PageHero eyebrow="SCIENCE QUEST · PLAY WITH PURPOSE" title="Your next breakthrough starts here." description="Build a circuit. Bend a beam of light. Follow a prediction through to a result in interactive, server-verified science challenges." accent="cyan" actions={<Link className="secondary-button" to={`${portal}/experiments`}>Explore the science →</Link>} />
    {error && <div role="alert" className="lab-error">{error} <button disabled={refreshing} onClick={load}>{refreshing ? 'Refreshing…' : 'Retry refresh'}</button></div>}
    {loading ? <Panel><p role="status">Loading science challenges…</p></Panel> : !profile ? null : <>
     <div className="game-progress-layout"><section className="game-progress-card"><div className="game-level-emblem"><b>{level}</b><span>LEVEL</span></div><div><span className="learning-kicker">YOUR SCIENCE JOURNEY</span><h2>Keep your curiosity moving.</h2><progress max={100} value={xp % 100} aria-label="Progress to next level"/><p>{100 - xp % 100} XP to level {level + 1}</p></div></section><MetricStrip items={[{ label: 'Verified XP', value: xp, detail: 'Earned through experiments' }, { label: 'Completed', value: profile.gamesPlayed || 0, detail: 'Verified challenge results' }, { label: 'Badges unlocked', value: (profile.badges || []).filter((b: any) => b.unlocked).length, detail: 'Milestones in your journey' }, { label: 'Science streak', value: `${profile.streakDays || 0} days`, detail: 'Verified activity days' }]} /></div>
       {celebrate && <CompletionCelebration title="Challenge complete!" detail="Your result was verified and your progress updated." />}
       {selected ? <InteractiveGameEngine key={selected.id} game={selected} onClose={() => setSelected(null)} onComplete={() => { setCelebrate(true); void load(); }}/> : <>
        <nav className="game-tabs" aria-label="Science game views">{['games','badges','leaderboard','history'].map(t => <button key={t} className={tab === t ? 'active' : ''} aria-pressed={tab === t} onClick={() => setTab(t)}>{t[0].toUpperCase() + t.slice(1)}</button>)}</nav>
        {tab === 'games' && <Panel title="Choose your next challenge" subtitle="Explore a model, adjust its controls and test your reasoning." action={<span className="learning-kicker">{games.filter(g => filter === 'All' || g.subject === filter).length} CHALLENGES</span>}><div className="game-filters" aria-label="Filter by subject">{['All', ...new Set(games.map(g => g.subject))].map(s => <button key={s} aria-pressed={filter === s} className={filter === s ? 'active' : ''} onClick={() => setFilter(s)}>{s}</button>)}</div>
          <div className="science-game-grid">{games.filter(g => filter === 'All' || g.subject === filter).map(g => <article className="science-game-card" key={g.id}><div className="game-art"><span aria-hidden="true">{g.icon}</span><em>{g.difficulty}</em></div><div className="game-body"><div className="game-meta">{g.subject} · {g.playable ? 'Interactive lab' : 'Unavailable'}</div><h3>{g.title}</h3><p>{g.modelDescription || g.description}</p><p>Best: {g.userBestScore === null ? 'Not played' : `${g.userBestScore}/100`} · {g.userPlayCount} verified plays</p><div className="game-actions"><button className="play-link" disabled={!g.playable} onClick={() => setSelected(g)}>{g.playable ? 'Enter lab →' : 'Not implemented / unavailable'}</button>{g.experiment && <button disabled={experimentBusy || !g.experiment.isActive} onClick={() => openExperiment(g.experiment!.id)}>Experiment: {g.experiment.name}</button>}</div></div></article>)}</div>
          {games.filter(g => filter === 'All' || g.subject === filter).length === 0 && <EmptyState title="More discoveries are on their way" description="No challenges are available in this selection. Check another subject or return when new labs are published." />}
        </Panel>}
        {tab === 'badges' && <Panel title="Milestones worth celebrating" subtitle="Earn badges through your verified science progress."><div className="badge-grid">{(profile?.badges || []).map((b: any) => <article className={`badge-card ${b.unlocked ? 'unlocked' : ''}`} key={b.id}><div>{b.icon}</div><h3>{b.name}</h3><p>{b.description}</p><span>{b.unlocked ? '✓ UNLOCKED' : 'LOCKED'}</span></article>)}</div>{!profile?.badges?.length && <EmptyState title="Your badge collection starts here" description="Published badges and their requirements will appear here." />}</Panel>}
        {tab === 'leaderboard' && <div className="leaderboard-card"><table><caption>Verified science progress</caption><thead><tr><th scope="col">Rank</th><th scope="col">Scientist</th><th scope="col">Level</th><th scope="col">XP</th><th scope="col">Badges</th></tr></thead><tbody>{leaderboard.map(r => <tr key={r.userId}><td>#{r.rank}</td><td>{r.name}</td><td>{r.level}</td><td>{r.totalXp}</td><td>{r.badgesCount}</td></tr>)}</tbody></table>{!leaderboard.length && <p>No verified results yet. Complete the first challenge!</p>}</div>}
        {tab === 'history' && <div className="leaderboard-card"><h2>Recent experiments</h2><p>Most recent 20 verified results. Legacy self-reported scores do not count toward this profile.</p>{!profile?.recentScores?.length ? <p>Your first experiment result will appear here.</p> : <table><thead><tr><th scope="col">Experiment</th><th scope="col">Score</th><th scope="col">XP</th><th scope="col">Completed</th></tr></thead><tbody>{profile.recentScores.map((s: any) => <tr key={s.id}><td>{s.game.icon} {s.game.title}</td><td>{s.score}/100</td><td>+{s.xpEarned}</td><td>{new Date(s.createdAt).toLocaleString()}</td></tr>)}</tbody></table>}</div>}
      </>}
      {experimentBusy && <p role="status">Loading linked experiment…</p>}
      {experiment && <div ref={experimentPanel} tabIndex={-1} role="region" className="local-lab" aria-label="Linked experiment record"><header><h2>{experiment.name}</h2><button onClick={() => setExperiment(null)}>Close experiment</button></header><p>{experiment.description}</p>{[['Objective',experiment.objective],['Procedure',experiment.procedure],['Materials',experiment.materials],['Learning',experiment.learningInfo],['Safety',experiment.safety]].map(([label,value]) => value && <div key={label}><h3>{label}</h3><p style={{ whiteSpace: 'pre-line' }}>{value}</p></div>)}<Link to={`${portal}/experiments`}>Browse experiment catalogue →</Link><p><small>Linked record: {experiment.id}</small></p></div>}
    </>}
  </div>;
}
