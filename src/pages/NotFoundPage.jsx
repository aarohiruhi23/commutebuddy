import { Link } from 'react-router-dom';
import { ArrowLeft, Bus, Compass } from 'lucide-react';
import { PublicNavbar } from '../components/Navbar';
import { Card } from '../components/ui';
import { useApp } from '../context/AppContext';

export default function NotFoundPage() {
  const { isAuthenticated } = useApp();

  return (
    <div className="min-h-screen flex flex-col bg-[#0B0912] text-[#F5F0FF] cb-ambient-glow">
      <PublicNavbar />

      <main className="flex-1 flex items-center justify-center px-4 py-14">
        <Card variant="elevated" padding="p-8" className="max-w-md w-full text-center space-y-5">
          <div className="w-12 h-12 rounded-2xl bg-[#231C33] border border-[rgba(192,132,252,0.35)] text-[#C084FC] flex items-center justify-center mx-auto shadow-[0_0_24px_-6px_rgba(168,85,247,0.5)]">
            <Bus className="w-6 h-6" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-mono-tabular font-semibold text-[#C084FC]">
              404 · Page Not Found
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold text-[#F5F0FF]">Wrong stop!</h1>
            <p className="mt-2 text-sm text-[#F5F0FF]/70 leading-relaxed">
              The page you are looking for does not exist or may have moved. Head back to plan your
              route or view live bus arrivals.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              to={isAuthenticated ? '/dashboard' : '/'}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-gradient-to-br from-[#A855F7] to-[#C084FC] text-[#0B0912] text-sm font-bold inline-flex items-center gap-2 hover:brightness-110 transition-all shadow-[0_8px_24px_-6px_rgba(168,85,247,0.55)]"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>{isAuthenticated ? 'Back to Dashboard' : 'Back to Home'}</span>
            </Link>
            <Link
              to="/plan"
              className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[rgba(168,85,247,0.34)] bg-[#1A1527] text-sm font-semibold text-[#F5F0FF] inline-flex items-center gap-2 hover:bg-[#231C33] transition-colors"
            >
              <Compass className="w-4 h-4 text-[#C084FC]" aria-hidden="true" />
              <span>Plan a Route</span>
            </Link>
          </div>
        </Card>
      </main>
    </div>
  );
}
