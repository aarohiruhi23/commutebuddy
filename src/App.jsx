import { Suspense, lazy, useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { RefreshCw, WifiOff } from 'lucide-react';
import AppLayout from './components/AppLayout';
import ErrorBoundary from './components/ErrorBoundary';
import ProtectedRoute from './components/ProtectedRoute';
import SkeletonCard from './components/SkeletonCard';
import { AppProvider } from './context/AppContext';

const LandingPage = lazy(() => import('./pages/LandingPage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const CheckEmailPage = lazy(() => import('./pages/CheckEmailPage'));
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage'));
const AuthCallbackPage = lazy(() => import('./pages/AuthCallbackPage'));
const DriverPage = lazy(() => import('./pages/DriverPage'));
const DevDiagnosticsPage = lazy(() => import('./pages/DevDiagnosticsPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const JourneyInputPage = lazy(() => import('./pages/JourneyInputPage'));
const RouteResultsPage = lazy(() => import('./pages/RouteResultsPage'));
const RouteDetailsPage = lazy(() => import('./pages/RouteDetailsPage'));
const BusTrackingPage = lazy(() => import('./pages/BusTrackingPage'));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage'));
const SavedRoutesPage = lazy(() => import('./pages/SavedRoutesPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const AdminPage = lazy(() => import('./pages/AdminPage'));
const AdminHealthPage = lazy(() => import('./pages/AdminHealthPage'));
const PrivacyPolicyPage = lazy(() => import('./pages/PrivacyPolicyPage'));
const TermsPage = lazy(() => import('./pages/TermsPage'));
const ContactPage = lazy(() => import('./pages/ContactPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

function PageFallback() {
  return (
    <div className="max-w-4xl mx-auto p-6 space-y-4" aria-busy="true" aria-label="Loading page">
      <SkeletonCard rows={3} />
      <SkeletonCard rows={2} />
    </div>
  );
}

function GlobalConnectivityAndUpdateBanners() {
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [waitingRegistration, setWaitingRegistration] = useState(null);

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    const handleSwUpdate = (event) => {
      if (event?.detail) {
        setWaitingRegistration(event.detail);
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('commutebuddy:sw-update', handleSwUpdate);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('commutebuddy:sw-update', handleSwUpdate);
    };
  }, []);

  const handleApplyUpdate = () => {
    if (!waitingRegistration?.waiting) {
      window.location.reload();
      return;
    }
    navigator.serviceWorker?.addEventListener(
      'controllerchange',
      () => {
        window.location.reload();
      },
      { once: true }
    );
    waitingRegistration.waiting.postMessage({ type: 'SKIP_WAITING' });
  };

  return (
    <>
      {isOffline && (
        <div
          role="status"
          className="bg-[#231C33] border-b border-[#C084FC]/50 text-[#F5F0FF] px-4 py-2 text-xs sm:text-sm font-medium flex items-center justify-center gap-2"
        >
          <WifiOff className="w-4 h-4 text-[#C084FC] shrink-0" aria-hidden="true" />
          <span>You are offline — showing cached interface while live GPS &amp; search pause.</span>
        </div>
      )}

      {waitingRegistration && (
        <div
          role="status"
          className="fixed bottom-20 lg:bottom-5 right-4 z-50 max-w-sm bg-[#1A1527] text-[#F5F0FF] rounded-2xl shadow-[0_18px_48px_rgba(5,3,10,0.95)] border border-[#C084FC]/50 px-4 py-3 flex items-center justify-between gap-3"
        >
          <span className="text-xs sm:text-sm font-medium">New version available, refresh</span>
          <button
            type="button"
            onClick={handleApplyUpdate}
            className="min-h-[36px] px-3 py-1.5 rounded-xl bg-gradient-to-br from-[#A855F7] to-[#C084FC] text-[#0B0912] text-xs font-bold inline-flex items-center gap-1.5 hover:brightness-110 shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Refresh</span>
          </button>
        </div>
      )}
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <BrowserRouter>
          <GlobalConnectivityAndUpdateBanners />
          <Suspense fallback={<PageFallback />}>
            <Routes>
              {/* Public Routes */}
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/check-email" element={<CheckEmailPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
              <Route path="/auth/callback" element={<AuthCallbackPage />} />
              <Route path="/driver" element={<DriverPage />} />
              <Route path="/dev" element={<DevDiagnosticsPage />} />
              <Route path="/privacy" element={<PrivacyPolicyPage />} />
              <Route path="/terms" element={<TermsPage />} />
              <Route path="/contact" element={<ContactPage />} />

              {/* Protected User Routes */}
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute>
                    <AppLayout>
                      <DashboardPage />
                    </AppLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/plan"
                element={
                  <ProtectedRoute>
                    <AppLayout>
                      <JourneyInputPage />
                    </AppLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/routes"
                element={
                  <ProtectedRoute>
                    <AppLayout>
                      <RouteResultsPage />
                    </AppLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/route-details"
                element={
                  <ProtectedRoute>
                    <AppLayout>
                      <RouteDetailsPage />
                    </AppLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/track"
                element={
                  <ProtectedRoute>
                    <AppLayout>
                      <BusTrackingPage />
                    </AppLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/notifications"
                element={
                  <ProtectedRoute>
                    <AppLayout>
                      <NotificationsPage />
                    </AppLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/saved"
                element={
                  <ProtectedRoute>
                    <AppLayout>
                      <SavedRoutesPage />
                    </AppLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/profile"
                element={
                  <ProtectedRoute>
                    <AppLayout>
                      <ProfilePage />
                    </AppLayout>
                  </ProtectedRoute>
                }
              />

              {/* Admin Console (Role-Protected) */}
              <Route
                path="/admin/health"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AppLayout>
                      <AdminHealthPage />
                    </AppLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/*"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AppLayout>
                      <AdminPage />
                    </AppLayout>
                  </ProtectedRoute>
                }
              />

              {/* 404 Fallback */}
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AppProvider>
    </ErrorBoundary>
  );
}
