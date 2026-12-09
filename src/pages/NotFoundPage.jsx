import { Link } from 'react-router-dom';
import { ArrowLeft, Bus, Compass } from 'lucide-react';
import { PublicNavbar } from '../components/Navbar';
import { useApp } from '../context/AppContext';

export default function NotFoundPage() {
  const { isAuthenticated } = useApp();

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <PublicNavbar />

      <main className="flex-1 flex items-center justify-center px-4 py-14">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-5 shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto">
            <Bus className="w-6 h-6" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-mono-tabular font-semibold text-blue-600 dark:text-blue-400">
              404 · Page Not Found
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white">
              Wrong stop!
            </h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              The page you are looking for does not exist or may have moved. Head back to plan your
              route or view live bus arrivals.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              to={isAuthenticated ? '/dashboard' : '/'}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>{isAuthenticated ? 'Back to Dashboard' : 'Back to Home'}</span>
            </Link>
            <Link
              to="/plan"
              className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Compass className="w-4 h-4" aria-hidden="true" />
              <span>Plan a Route</span>
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
