import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './auth/ProtectedRoute.jsx';
import { AppShell } from './components/AppShell.jsx';
import { PageLoader } from './components/States.jsx';

// Pages load on demand so the 3D landing and the dashboards ship separately.
const Landing = lazy(() => import('./pages/Landing.jsx'));
const Login = lazy(() => import('./pages/Login.jsx'));
const Register = lazy(() => import('./pages/Register.jsx'));
const Museums = lazy(() => import('./pages/Museums.jsx'));
const MuseumDetail = lazy(() => import('./pages/MuseumDetail.jsx'));
const PlayHome = lazy(() => import('./pages/play/PlayHome.jsx'));
const Scan = lazy(() => import('./pages/play/Scan.jsx'));
const QuestView = lazy(() => import('./pages/play/QuestView.jsx'));
const Challenge = lazy(() => import('./pages/play/Challenge.jsx'));
const DashboardHome = lazy(() => import('./pages/dashboard/DashboardHome.jsx'));
const Activity = lazy(() => import('./pages/dashboard/Activity.jsx'));
const Artifacts = lazy(() => import('./pages/dashboard/Artifacts.jsx'));
const Quests = lazy(() => import('./pages/dashboard/Quests.jsx'));
const Reports = lazy(() => import('./pages/dashboard/Reports.jsx'));
const AdminHome = lazy(() => import('./pages/admin/AdminHome.jsx'));
const AdminUsers = lazy(() => import('./pages/admin/AdminUsers.jsx'));
const AdminMuseums = lazy(() => import('./pages/admin/AdminMuseums.jsx'));
const NotFound = lazy(() => import('./pages/NotFound.jsx'));

const STAFF = ['curator', 'super_admin'];

export default function App() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route element={<AppShell />}>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/museums" element={<Museums />} />
          <Route path="/museums/:slug" element={<MuseumDetail />} />

          {/* Any signed-in role can play */}
          <Route element={<ProtectedRoute />}>
            <Route path="/play" element={<PlayHome />} />
            <Route path="/play/scan" element={<Scan />} />
            <Route path="/play/quests/:id" element={<QuestView />} />
            <Route path="/play/challenges/:id" element={<Challenge />} />
          </Route>

          {/* Curators and super admins */}
          <Route element={<ProtectedRoute roles={STAFF} />}>
            <Route path="/dashboard" element={<DashboardHome />} />
            <Route path="/dashboard/activity" element={<Activity />} />
            <Route path="/dashboard/artifacts" element={<Artifacts />} />
            <Route path="/dashboard/quests" element={<Quests />} />
            <Route path="/dashboard/reports" element={<Reports />} />
          </Route>

          {/* Super admins only */}
          <Route element={<ProtectedRoute roles={['super_admin']} />}>
            <Route path="/admin" element={<AdminHome />} />
            <Route path="/admin/users" element={<AdminUsers />} />
            <Route path="/admin/museums" element={<AdminMuseums />} />
          </Route>

          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
