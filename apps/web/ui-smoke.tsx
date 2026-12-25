/** Render-only checks: no API calls, browser impersonation or real user records. */
import React from 'react';
import assert from 'node:assert/strict';
import { renderToString } from 'react-dom/server';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider, useAuth } from './src/lib/auth';
import { Protected } from './src/components/Protected';
import { loginDestination } from './src/lib/loginDestination';
import { Layout } from './src/components/Layout';
import { Modal } from './src/components/Modal';
import UserDashboard from './src/pages/user/UserDashboard';
import Coordinators from './src/pages/user/Coordinators';
import Info from './src/pages/user/Info';
import UserEvents from './src/pages/user/Events';
import VisitHistory from './src/pages/user/VisitHistory';
import Status from './src/pages/user/Status';
import Experiments from './src/pages/user/Experiments';
import Games from './src/pages/user/Games';
import Quiz from './src/pages/user/Quiz';
import Feedback from './src/pages/user/Feedback';
import Profile from './src/pages/user/Profile';
import Dashboard from './src/pages/admin/Dashboard';
import Users from './src/pages/admin/Users';
import AdminExperiments from './src/pages/admin/Experiments';
import AdminGames from './src/pages/admin/Games';
import AdminEvents from './src/pages/admin/Events';
import Quizzes from './src/pages/admin/Quizzes';
import AdminFeedback from './src/pages/admin/Feedback';
import Reports from './src/pages/admin/Reports';
import Landing from './src/pages/Landing';
import Login from './src/pages/Login';
import LoginSelection from './src/pages/LoginSelection';
import Registration from './src/pages/SchoolRegistration';
import Education from './src/pages/Education';
import Engagement from './src/pages/Engagement';
import Insights from './src/pages/admin/Insights';
import VerifyCertificate from './src/pages/VerifyCertificate';
import StudentRegistration from './src/pages/StudentRegistration';
import StudentPortal from './src/pages/StudentPortal';
import StudentFeedback from './src/pages/student/Feedback';

let role: 'USER' | 'ADMIN' = 'USER';
let accountType: 'SCHOOL' | 'STUDENT' = 'SCHOOL';
let authenticated = true;
let hasToken = true;
Object.defineProperty(globalThis, 'localStorage', { value: { getItem: (key: string) => authenticated && key === 'sow_user' ? JSON.stringify({ id: 'render-test', username: 'test-school', name: 'Test School', email: 'test@example.invalid', role, accountType }) : authenticated && hasToken && key === 'sow_token' ? 'render-only-session' : null } });
const pages = [
  ['/user/education',Education],['/admin/education',Education],['/user/engagement',Engagement],['/admin/engagement',Engagement],['/admin/insights',Insights],
  ['/user', UserDashboard], ['/user/coordinators', Coordinators], ['/user/info', Info],
  ['/user/events', UserEvents], ['/user/visits', VisitHistory], ['/user/status', Status],
  ['/user/experiments', Experiments], ['/user/games', Games], ['/user/quiz', Quiz],
  ['/user/feedback', Feedback], ['/user/profile', Profile], ['/admin', Dashboard],
  ['/user/school-registration', Registration],
  ['/admin/users', Users], ['/admin/experiments', AdminExperiments], ['/admin/games', AdminGames],
  ['/admin/events', AdminEvents], ['/admin/quizzes', Quizzes], ['/admin/feedback', AdminFeedback], ['/admin/reports', Reports],
  ['/student', StudentPortal], ['/student/games', Games], ['/student/quiz', Quiz], ['/student/experiments', Experiments], ['/student/feedback', StudentFeedback]
] as const;
for (const [path, Page] of pages) {
  role = path.startsWith('/admin') ? 'ADMIN' : 'USER';
  accountType = path.startsWith('/student') ? 'STUDENT' : 'SCHOOL';
  const content = <Layout><Page /></Layout>;
  const html = renderToString(<MemoryRouter initialEntries={[path]}><AuthProvider><Routes><Route path={path} element={accountType === 'STUDENT' ? <Protected role="USER" accountType="STUDENT">{content}</Protected> : content} /></Routes></AuthProvider></MemoryRouter>);
  assert.ok(html.includes('id="portal-main"'), `${path}: main landmark`);
  assert.ok(html.includes('aria-label="Find a portal page"'), `${path}: searchable navigation`);
  assert.ok(html.includes('Logout'), `${path}: logout accessible`);
  assert.ok(html.includes('aria-current="page"'), `${path}: active navigation`);
  assert.ok(!html.includes('<i>3</i>'), `${path}: no fabricated notification badge`);
   if (accountType === 'STUDENT') {
    assert.ok(html.includes('aria-label="Student navigation"'), `${path}: student navigation landmark`);
    assert.ok(!/href="\/(?:user|admin)(?:\/|"|\?)/.test(html), `${path}: no school/admin links`);
    assert.equal((html.match(/aria-current="page"/g) || []).length, 1, `${path}: only selected learning page is active`);
     const expected = path === '/student' ? 'Welcome, Test School.' : path.endsWith('/games') ? 'Your next breakthrough starts here.' : path.endsWith('/quiz') ? 'How curious is your mind?' : path.endsWith('/feedback') ? 'Share your science experience.' : 'Big ideas. Hands-on discoveries.';
    assert.ok(html.slice(html.indexOf('class="page-transition"')).replace(/<!-- -->/g, '').includes(expected), `${path}: learning content rendered`);
   }
   if (path === '/user/info') assert.ok(html.includes('Back to dashboard') && html.includes('Explore the event calendar'), `${path}: connected dashboard actions`);
   if (path === '/user/education') assert.ok(html.includes('request administrator completion'), `${path}: school completion handoff is visible`);
   if (path === '/admin/education') assert.ok(html.includes('finalize safe visits'), `${path}: admin completion control is visible`);
   if (accountType === 'SCHOOL' && path === '/user') assert.ok(html.includes('More menu') && html.includes('aria-label="School navigation"'), 'school: compact navigation affordance');
   if (accountType === 'STUDENT' && path === '/student') assert.ok(html.includes('More menu') && html.includes('aria-label="Student navigation"'), 'student: compact navigation affordance');
  console.log(`PASS ${path}`);
}
const dialog = renderToString(<Modal title="Test dialog" onClose={() => {}}>Dialog content</Modal>);
assert.ok(dialog.includes('role="dialog"') && dialog.includes('aria-modal="true"') && dialog.includes('aria-label="Close dialog"'));
console.log('PASS accessible dialog markup');
authenticated = false;
for (const [path, Page, expected] of [['/', Landing, 'A world of wonder.'], ['/login', LoginSelection, 'Find your portal.'], ['/register', Registration, 'School details'], ['/register/student', StudentRegistration, 'Create your account.']] as const) {
  const html = renderToString(<MemoryRouter initialEntries={[path]}><AuthProvider><Page /></AuthProvider></MemoryRouter>);
  assert.ok(html.includes(expected), `${path}: public content rendered`);
   if (path === '/') {
      assert.ok(html.includes('href="/login/student"') && html.includes('Student Login'), 'landing: student login');
      assert.ok(html.includes('href="/login/user"') && html.includes('School Login'), 'landing: school login');
      assert.ok(html.includes('href="/login/admin"') && html.includes('Admin Login'), 'landing: admin login');
    assert.ok(html.includes('href="/register/student"') && html.includes('Create student account'), 'landing: student signup');
  }
   if (path === '/register') {
     assert.ok(/id="registration-schoolName"[^>]*list="suggest-schoolName"/.test(html), 'registration: school name is a free-text datalist input');
     assert.ok(html.includes('Ramdeobaba High School') && html.includes('Discovery School'), 'registration: fallback school suggestions');
    assert.ok(/id="registration-state"[^>]*list="suggest-state"/.test(html), 'registration: free-text state with suggestions');
    assert.ok(/id="registration-cityVillage"[^>]*list="suggest-cityVillage"/.test(html), 'registration: free-text city with suggestions');
    assert.ok(!html.includes('__OTHER__'), 'registration: no location sentinels');
  }
  console.log(`PASS ${path}`);
}
for (const type of ['user', 'student', 'admin']) {
  const html = renderToString(<MemoryRouter initialEntries={[`/login/${type}`]}><AuthProvider><Routes><Route path="/login/:type" element={<Login />} /></Routes></AuthProvider></MemoryRouter>);
   assert.ok(html.includes('type="password"') && /autocomplete="current-password"/i.test(html));
   if (type === 'user') assert.ok(html.includes('Register your school'), 'school login: registration call to action');
   if (type === 'admin') assert.ok(html.includes('Admin Login') && html.includes('Sign in as Admin'), 'admin login: clear context');
  console.log(`PASS /login/${type}`);
}
const verification=renderToString(<MemoryRouter initialEntries={['/verify/00000000-0000-4000-8000-000000000000']}><Routes><Route path="/verify/:code" element={<VerifyCertificate/>}/></Routes></MemoryRouter>);
assert.ok(verification.length>100);
console.log('PASS public certificate verification initial state');
authenticated = true; role = 'USER'; accountType = 'STUDENT';
const studentRegistration = renderToString(<MemoryRouter initialEntries={['/register']}><AuthProvider><Registration /></AuthProvider></MemoryRouter>);
assert.ok(!studentRegistration.includes('registration-schoolName'), 'student cannot edit a school via public registration');
const schoolAccess = renderToString(<MemoryRouter initialEntries={['/user']}><AuthProvider><Protected role="USER" accountType="SCHOOL"><div>School management</div></Protected></AuthProvider></MemoryRouter>);
assert.ok(!schoolAccess.includes('School management'), 'student blocked from school routes');
console.log('PASS student registration and school-route guards');
hasToken = false;
function SessionStatus() { const { user } = useAuth(); return <span>{user ? 'signed in' : 'signed out'}</span>; }
const staleSession = renderToString(<AuthProvider><SessionStatus /></AuthProvider>);
assert.ok(staleSession.includes('signed out'), 'cached user without token must not authenticate');
console.log('PASS stale cached session without token');
for (const portal of ['student', 'user', 'admin'] as const) {
  for (const next of ['https://example.invalid', '//example.invalid', '/\\example.invalid', '/student/../user', '/student/unknown', '/user/unknown', '/admin/unknown', '/login/student', '/studentish']) {
    assert.equal(loginDestination(portal, next), `/${portal}`, `${portal}: rejects unsupported next ${next}`);
  }
  for (const other of ['student', 'user', 'admin'].filter(value => value !== portal)) assert.equal(loginDestination(portal, `/${other}`), `/${portal}`);
}
assert.equal(loginDestination('student', '/student/games?level=1#play'), '/student/games?level=1#play');
assert.equal(loginDestination('student', '/student/feedback'), '/student/feedback');
assert.equal(loginDestination('user', '/user/school-registration'), '/user/school-registration');
assert.equal(loginDestination('admin', '/admin/reports'), '/admin/reports');
console.log('PASS portal-scoped login destinations');
console.log(`${pages.length + 12} render smoke scenarios passed, plus login destination assertions. API calls, visual layout and browser interactions are not covered.`);
