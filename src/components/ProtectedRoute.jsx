import { Loader2, ShieldAlert } from 'lucide-react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { Card } from './ui';

export default function ProtectedRoute({ children, allowedRoles = null }) {
  const { isAuthenticated, authLoading, userRole } = useApp();
  const location = useLocation();

  if (authLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#0B0912] text-[#F5F0FF]/75 gap-3">
        <Loader2 className="w-6 h-6 animate-spin text-[#C084FC]" aria-hidden="true" />
        <p className="text-sm font-medium">Checking session...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(userRole)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0B0912] px-4">
        <Card
          variant="elevated"
          padding="p-6 sm:p-7"
          className="max-w-md w-full text-center space-y-4"
        >
          <div className="w-12 h-12 rounded-2xl bg-[#231C33] border border-[rgba(192,132,252,0.4)] text-[#C084FC] flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" aria-hidden="true" />
          </div>
          <h1 className="font-display text-xl font-bold text-[#F5F0FF]">Access Restricted</h1>
          <p className="text-sm text-[#F5F0FF]/70">
            Your account role ({userRole}) does not have permission to open this page.
          </p>
          <Link
            to="/dashboard"
            className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-xl bg-gradient-to-br from-[#A855F7] to-[#C084FC] text-[#0B0912] text-sm font-bold"
          >
            Return to Dashboard
          </Link>
        </Card>
      </div>
    );
  }

  return children;
}
