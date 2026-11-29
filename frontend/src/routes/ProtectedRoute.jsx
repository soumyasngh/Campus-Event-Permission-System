import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { getProtectedRouteRedirect } from '../utils/roleRoutes.js';

function ProtectedRoute({ allowedRole, children }) {
  const { session } = useAuth();
  const location = useLocation();
  const redirect = getProtectedRouteRedirect({ session, allowedRole, location });

  if (redirect) return <Navigate {...redirect} />;
  return children ?? <Outlet />;
}

export default ProtectedRoute;
