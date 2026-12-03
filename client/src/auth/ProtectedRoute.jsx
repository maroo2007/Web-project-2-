import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { homeFor, useAuth } from './AuthContext.jsx';
import { PageLoader } from '../components/States.jsx';

// Route guard: sends anonymous visitors to sign in (remembering where they
// were going) and people without the right role to their own home.
// This only shapes navigation; the API enforces every permission again.
export function ProtectedRoute({ roles, children }) {
  const { user, status } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <PageLoader label="Checking your session" />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (roles && !roles.includes(user.role)) return <Navigate to={homeFor(user)} replace />;
  return children ?? <Outlet />;
}
