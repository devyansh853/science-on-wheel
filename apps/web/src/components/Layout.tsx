import React, { useState, useEffect, useRef } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { MonthlyReportCatchUp } from './MonthlyReportCatchUp';
import { api } from '../lib/api';
import { isSoundEnabled, toggleSound, playSound } from '../lib/sound';

interface NavSection {
  title: string;
  items: [path: string, icon: string, label: string][];
}

export function Layout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isAdmin = user?.role === 'ADMIN';
  const isStudent = user?.accountType === 'STUDENT';
  const [search, setSearch] = useState('');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [soundOn, setSoundOn] = useState(isSoundEnabled());
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Keyboard shortcut Ctrl+K to focus search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const schoolSections: NavSection[] = [
    {
      title: 'CORE PLATFORM',
      items: [
        ['/user', '⌂', 'Dashboard'],
        ['/user/events', '◷', 'School Visits'],
        ['/user/school-registration', '▣', 'Registration']
      ]
    },
    {
      title: 'STEM DISCOVERY LABS',
      items: [
        ['/user/games', '🪐', 'Science Games'],
        ['/user/quiz', '✎', 'Science Quiz'],
        ['/user/experiments', '⚗', 'Experiments']
      ]
    },
    {
      title: 'LEARNING & COMMUNITY',
      items: [
        ['/user/engagement', '✧', 'Certificates & Resources'],
        ['/user/education', '♧', 'People & Classroom'],
        ['/user/feedback', '▤', 'Feedback'],
        ['/user/profile', '⚙', 'Account Profile']
      ]
    }
  ];

  const adminSections: NavSection[] = [
    {
      title: 'MANAGEMENT',
      items: [
        ['/admin', '⌂', 'Dashboard'],
        ['/admin/events', '◷', 'School Visits'],
        ['/admin/users', '♙', 'Schools & Users'],
        ['/admin/education', '♧', 'Educational Delivery']
      ]
    },
    {
      title: 'STEM CONTENT & LABS',
      items: [
        ['/admin/experiments', '⚗', 'Experiments'],
        ['/admin/games', '🪐', 'Games & XP'],
        ['/admin/quizzes', '✎', 'Quiz Bank'],
        ['/admin/engagement', '✧', 'Content & Comms']
      ]
    },
    {
      title: 'ANALYTICS & GOVERNANCE',
      items: [
        ['/admin/insights', '↗', 'Impact & Planning'],
        ['/admin/reports', '▥', 'Reports'],
        ['/admin/feedback', '▤', 'Feedback']
      ]
    }
  ];

  const studentSections: NavSection[] = [
    {
      title: 'MY STEM QUEST',
      items: [
        ['/student', '⌂', 'My Progress'],
        ['/student/games', '🪐', 'Science Games'],
        ['/student/quiz', '✎', 'Knowledge Quiz'],
        ['/student/experiments', '⚗', 'Experiments'],
        ['/student/feedback', '▤', 'Share Feedback']
      ]
    }
  ];

  const currentSections = isAdmin ? adminSections : isStudent ? studentSections : schoolSections;
  const flatItems = currentSections.flatMap(s => s.items);
  const matches = flatItems.filter(([, , label]) => label.toLowerCase().includes(search.trim().toLowerCase()));
  const currentPage = flatItems.find(([to]) => to === location.pathname)?.[2] || 'Portal Hub';

  const handleNavClick = () => {
    playSound('click');
    setMobileNavOpen(false);
  };

  const handleSoundToggle = () => {
    const next = toggleSound();
    setSoundOn(next);
  };

  return (
    <div className="app-shell">
      <a className="portal-skip" href="#portal-main">Skip to content</a>
      <aside className="app-sidebar">
        <button
          className="sidebar-brand"
          onClick={() => {
            playSound('click');
            navigate(isAdmin ? '/admin' : isStudent ? '/student' : '/user');
          }}
        >
          <span className="brand-mark">⚛</span>
          <span>
            <strong>Science on Wheel</strong>
            <small>Vijnan Bharati STEM Hub</small>
          </span>
        </button>

        <div className="sidebar-status-chip">
          <span className="live-dot" aria-hidden="true" />
          <span>{isAdmin ? 'ADMIN CONSOLE' : isStudent ? 'STUDENT SPACE' : 'SCHOOL PORTAL'}</span>
        </div>

        <nav
          className={`side-nav ${mobileNavOpen ? 'is-expanded' : ''}`}
          aria-label={isAdmin ? 'Admin navigation' : isStudent ? 'Student navigation' : 'School navigation'}
        >
          {currentSections.map(section => (
            <div className="nav-section" key={section.title}>
              <div className="nav-section-title">{section.title}</div>
              {section.items.map(([to, icon, label]) => (
                <NavLink
                  key={to}
                  to={to}
                  title={label}
                  aria-label={label}
                  end={to === '/admin' || to === '/user' || to === '/student'}
                  onClick={handleNavClick}
                  className={({ isActive }) => (isActive ? 'active' : '')}
                >
                  <span className="nav-icon" aria-hidden="true">{icon}</span>
                  <span>{label}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <button
          className="mobile-nav-more"
          type="button"
          aria-expanded={mobileNavOpen}
          onClick={() => setMobileNavOpen(open => !open)}
        >
          {mobileNavOpen ? 'Close menu' : 'Navigation Menu'} <span aria-hidden="true">{mobileNavOpen ? '✕' : '☰'}</span>
        </button>

        <div className="sidebar-footer-widget">
          <div className="footer-orbit-icon">🪐</div>
          <div className="footer-orbit-text">
            <b>Live STEM Network</b>
            <small>Real-time server sync active</small>
          </div>
        </div>
      </aside>

      <div className="workspace">
        <header className="app-topbar">
          <div className="portal-search-wrap">
            <form
              className="top-search"
              role="search"
              onSubmit={e => {
                e.preventDefault();
                if (search.trim() && matches[0]) {
                  playSound('click');
                  navigate(matches[0][0]);
                  setSearch('');
                }
              }}
            >
              <span aria-hidden="true" className="search-glass-icon">⌕</span>
              <input
                ref={searchInputRef}
                aria-label="Find a portal page"
                placeholder="Search games, labs, events…"
                value={search}
                onChange={e => setSearch(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Escape') setSearch('');
                }}
              />
              <span className="kbd-shortcut" title="Press Ctrl + K to search">Ctrl K</span>
              {search && (
                <button type="button" aria-label="Clear search" onClick={() => setSearch('')}>
                  ✕
                </button>
              )}
            </form>

            {search.trim() && (
              <div className="portal-search-results" aria-label="Matching pages">
                {matches.length ? (
                  matches.map(([to, icon, label]) => (
                    <NavLink
                      key={to}
                      to={to}
                      onClick={() => {
                        playSound('click');
                        setSearch('');
                      }}
                    >
                      <span aria-hidden="true" className="search-res-icon">{icon}</span>
                      <span>{label}</span>
                      <span aria-hidden="true" className="search-res-arrow">↗</span>
                    </NavLink>
                  ))
                ) : (
                  <p role="status">No pages found for “{search}”. Try “games” or “events”.</p>
                )}
              </div>
            )}
          </div>

          <div className="top-actions">
            {/* Audio FX toggle */}
            <button
              type="button"
              className="sound-toggle-btn"
              onClick={handleSoundToggle}
              title={soundOn ? 'Sound Effects Enabled (Click to Mute)' : 'Sound Effects Muted (Click to Unmute)'}
              aria-label="Toggle Sound Effects"
            >
              <span aria-hidden="true">{soundOn ? '🔊' : '🔇'}</span>
              <span className="sound-label">{soundOn ? 'FX On' : 'Muted'}</span>
            </button>

            {/* Quick Explore Labs shortcut */}
            {!isAdmin && (
              <button
                type="button"
                className="quick-lab-btn"
                onClick={() => {
                  playSound('click');
                  navigate(isStudent ? '/student/games' : '/user/games');
                }}
              >
                <span>🪐</span>
                <span>Play Lab</span>
              </button>
            )}

            <div className="user-chip">
              <span className="avatar">{(user?.name || 'U').slice(0, 1).toUpperCase()}</span>
              <span>
                <b>{user?.name || 'User'}</b>
                <small>{isAdmin ? 'Administrator' : isStudent ? 'Student' : 'School Representative'}</small>
              </span>
            </div>

            <button
              className="logout-btn"
              onClick={() => {
                playSound('click');
                void api.delete('/analytics/presence', { timeout: 1500 }).catch(() => {}).finally(logout);
              }}
            >
              Logout
            </button>
          </div>
        </header>

        <main className="page-main" id="portal-main" tabIndex={-1} key={location.pathname}>
          {isAdmin && <MonthlyReportCatchUp />}
          <div className="portal-breadcrumb">
            <span>{isAdmin ? 'Admin console' : isStudent ? 'Student space' : 'School portal'}</span>
            <span aria-hidden="true">/</span>
            <strong>{currentPage}</strong>
          </div>
          <div className="page-transition">{children}</div>
        </main>
      </div>
    </div>
  );
}
