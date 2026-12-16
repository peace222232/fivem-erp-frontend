import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';

/** Logged in, and (unless needBranch is false, as on Select Branch itself) working in a branch. */
export default function ProtectedRoute({ needBranch = true }) {
  const { user, branch, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center text-sm text-muted-foreground">Loading…</div>
    );
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  if (needBranch && !branch) return <Navigate to="/select-branch" replace state={{ from: location }} />;
  return <Outlet />;
}
