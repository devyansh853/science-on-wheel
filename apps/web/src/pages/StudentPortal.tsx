import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useInvalidation } from '../lib/invalidation';
import './student-portal.css';

export default function StudentPortal() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<any>(null);
  const [profileError, setProfileError] = useState('');
  const load = () => { api.get('/games/user-profile').then(response => { setProfile(response.data); setProfileError(''); }).catch(() => setProfileError('Progress is temporarily unavailable. Your activities are still ready to explore.')); };
  useEffect(() => { load(); }, []);
  useInvalidation(['games','quizzes','experiments'], load);
  const xp = profile?.totalXp || 0;
  const recentScores = profile?.recentScores || [];
  return <div className="student-portal"><header className="student-hero"><span className="studio-eyebrow">STUDENT SPACE · YOUR PROGRESS</span><h1>Welcome, {user?.name || 'learner'}.</h1><p>Keep exploring with quick science activities designed for curiosity, practice and progress.</p><span className="student-hero-note">EXPLORE · PRACTISE · DISCOVER</span></header>
    <section className="student-progress" aria-label="Your learning progress"><article><strong>{xp}</strong><span>XP earned</span></article><article><strong>{profile?.level || 1}</strong><span>Current level</span></article><article><strong>{profile?.gamesPlayed || 0}</strong><span>Games played</span></article><article><strong>{profile?.streakDays || 0}</strong><span>Day streak</span></article></section>
    {profileError && <p className="student-inline-alert" role="status">{profileError}</p>}
    <section className="student-activities" aria-label="Choose a learning activity"><article className="student-card"><span className="student-card-icon" aria-hidden="true">◇</span><h2>Science games</h2><p>Try interactive challenges and earn verified XP as you learn.</p><Link to="/student/games">Play games <span aria-hidden="true">→</span></Link></article><article className="student-card"><span className="student-card-icon" aria-hidden="true">✎</span><h2>Science quiz</h2><p>Test your understanding and review explanations after each attempt.</p><Link to="/student/quiz">Take a quiz <span aria-hidden="true">→</span></Link></article><article className="student-card"><span className="student-card-icon" aria-hidden="true">⚗</span><h2>Experiments</h2><p>Explore experiment objectives, procedures, materials and safety notes.</p><Link to="/student/experiments">Explore experiments <span aria-hidden="true">→</span></Link></article><article className="student-card student-feedback-card"><span className="student-card-icon" aria-hidden="true">♡</span><h2>Share feedback</h2><p>Tell us what helped you learn and help shape the next visit.</p><Link to="/student/feedback">Share your experience <span aria-hidden="true">→</span></Link></article></section>
    <section className="student-recent"><div><h2>Recent scores</h2><p>Verified results from your latest science challenges.</p></div>{recentScores.length ? <ul>{recentScores.slice(0, 3).map((score: any) => <li key={score.id}><span>{score.game?.icon || '◇'} {score.game?.title || 'Science challenge'}</span><strong>{score.score}/100</strong></li>)}</ul> : <p className="student-muted">Complete a game to see your scores here.</p>}</section>
    <aside className="student-account"><h2>Your learner account</h2><p>Your progress is personal to you. School profiles, rosters and attendance are managed by school accounts.</p></aside></div>;
}
