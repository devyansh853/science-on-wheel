import React, { lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './lib/auth';
import { Protected } from './components/Protected';
import { Layout } from './components/Layout';
import Landing from './pages/Landing';
import Login from './pages/Login';
import SchoolRegistration from './pages/SchoolRegistration';
import StudentRegistration from './pages/StudentRegistration';
import StudentPortal from './pages/StudentPortal';

const UserDashboard = lazy(() => import('./pages/user/UserDashboard'));
const Coordinators = lazy(() => import('./pages/user/Coordinators'));
const Info = lazy(() => import('./pages/user/Info'));
const UserEvents = lazy(() => import('./pages/user/Events'));
const VisitHistory = lazy(() => import('./pages/user/VisitHistory'));
const Status = lazy(() => import('./pages/user/Status'));
const UserExperiments = lazy(() => import('./pages/user/Experiments'));
const UserGames = lazy(() => import('./pages/user/Games'));
const Quiz = lazy(() => import('./pages/user/Quiz'));
const UserFeedback = lazy(() => import('./pages/user/Feedback'));
const StudentFeedback = lazy(() => import('./pages/student/Feedback'));
const Profile = lazy(() => import('./pages/user/Profile'));

const AdminDashboard = lazy(() => import('./pages/admin/Dashboard'));
const Users = lazy(() => import('./pages/admin/Users'));
const AdminExperiments = lazy(() => import('./pages/admin/Experiments'));
const AdminGames = lazy(() => import('./pages/admin/Games'));
const AdminEvents = lazy(() => import('./pages/admin/Events'));
const AdminQuizzes = lazy(() => import('./pages/admin/Quizzes'));
const AdminFeedback = lazy(() => import('./pages/admin/Feedback'));
const Reports = lazy(() => import('./pages/admin/Reports'));
import './styles.css';
import './portal.css';
import './studio.css';
const Education = lazy(() => import('./pages/Education'));
const Engagement = lazy(() => import('./pages/Engagement'));
const VerifyCertificate = lazy(() => import('./pages/VerifyCertificate'));
const Insights = lazy(() => import('./pages/admin/Insights'));
import LoginSelection from './pages/LoginSelection';
import { ActivityTracker } from './components/ActivityTracker';
import { CompletionCelebrationHost } from './components/CompletionCelebrationHost';

function UserArea({ children }: { children: React.ReactNode }) {
  return <Protected role="USER" accountType="SCHOOL"><Layout>{children}</Layout></Protected>;
}

function StudentArea({ children }: { children: React.ReactNode }) {
  return <Protected role="USER" accountType="STUDENT"><Layout>{children}</Layout></Protected>;
}

function AdminArea({ children }: { children: React.ReactNode }) {
  return <Protected role="ADMIN"><Layout>{children}</Layout></Protected>;
}

class RouteErrorBoundary extends React.Component<React.PropsWithChildren, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (this.state.failed) return <main className="portal-route-error"><h1>We could not load this page</h1><p>Check your connection and try again. Your saved data is not affected.</p><button type="button" onClick={() => window.location.reload()}>Reload page</button></main>;
    return this.props.children;
  }
}

function PageLoading() { return <main className="portal-route-loading" aria-live="polite"><p>Loading page…</p></main>; }

function App() {
  return (
    <AuthProvider>
      <ActivityTracker />
      <CompletionCelebrationHost />
      <RouteErrorBoundary><Suspense fallback={<PageLoading />}><Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<LoginSelection />} />
        <Route path="/login/:type" element={<Login />} />
         <Route path="/register" element={<SchoolRegistration />} />
         <Route path="/register/student" element={<StudentRegistration />} />
        <Route path="/verify/:code" element={<VerifyCertificate />} />
        <Route path="/user/education" element={<UserArea><Education /></UserArea>} />
        <Route path="/user/engagement" element={<UserArea><Engagement /></UserArea>} />
        <Route path="/admin/education" element={<AdminArea><Education /></AdminArea>} />
        <Route path="/admin/engagement" element={<AdminArea><Engagement /></AdminArea>} />
        <Route path="/admin/insights" element={<AdminArea><Insights /></AdminArea>} />
        
        {/* User Routes */}
        <Route path="/user" element={<UserArea><UserDashboard /></UserArea>} />
        <Route path="/user/school-registration" element={<UserArea><SchoolRegistration /></UserArea>} />
        <Route path="/user/coordinators" element={<UserArea><Coordinators /></UserArea>} />
        <Route path="/user/info" element={<UserArea><Info /></UserArea>} />
        <Route path="/user/events" element={<UserArea><UserEvents /></UserArea>} />
        <Route path="/user/visits" element={<UserArea><VisitHistory /></UserArea>} />
        <Route path="/user/status" element={<UserArea><Status /></UserArea>} />
        <Route path="/user/experiments" element={<UserArea><UserExperiments /></UserArea>} />
        <Route path="/user/games" element={<UserArea><UserGames /></UserArea>} />
        <Route path="/user/quiz" element={<UserArea><Quiz /></UserArea>} />
        <Route path="/user/feedback" element={<UserArea><UserFeedback /></UserArea>} />
         <Route path="/user/profile" element={<UserArea><Profile /></UserArea>} />
         <Route path="/student" element={<StudentArea><StudentPortal /></StudentArea>} />
         <Route path="/student/games" element={<StudentArea><UserGames /></StudentArea>} />
         <Route path="/student/quiz" element={<StudentArea><Quiz /></StudentArea>} />
          <Route path="/student/experiments" element={<StudentArea><UserExperiments /></StudentArea>} />
          <Route path="/student/feedback" element={<StudentArea><StudentFeedback /></StudentArea>} />

        {/* Admin Routes */}
        <Route path="/admin" element={<AdminArea><AdminDashboard /></AdminArea>} />
        <Route path="/admin/users" element={<AdminArea><Users /></AdminArea>} />
        <Route path="/admin/experiments" element={<AdminArea><AdminExperiments /></AdminArea>} />
        <Route path="/admin/games" element={<AdminArea><AdminGames /></AdminArea>} />
        <Route path="/admin/events" element={<AdminArea><AdminEvents /></AdminArea>} />
        <Route path="/admin/quizzes" element={<AdminArea><AdminQuizzes /></AdminArea>} />
        <Route path="/admin/feedback" element={<AdminArea><AdminFeedback /></AdminArea>} />
        <Route path="/admin/reports" element={<AdminArea><Reports /></AdminArea>} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes></Suspense></RouteErrorBoundary>
    </AuthProvider>
  );
}

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>
);
