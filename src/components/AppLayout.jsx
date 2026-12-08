import { useState } from 'react';
import { MailCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import BottomNav from './BottomNav';
import Navbar from './Navbar';
import Sidebar from './Sidebar';

export default function AppLayout({ children }) {
  const { isDemoMode, isAuthenticated, emailVerified, resendVerificationEmail, user } = useApp();
  const [resending, setResending] = useState(false);
  const [resentMsg, setResentMsg] = useState('');

  const showVerifyBanner = !isDemoMode && isAuthenticated && !emailVerified;

  const handleResend = async () => {
    setResending(true);
    setResentMsg('');
    try {
      await resendVerificationEmail(user?.email);
      setResentMsg('Verification email sent.');
    } catch (err) {
      setResentMsg(err.message || 'Could not resend email.');
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <Sidebar />
      <div className="lg:pl-64 flex flex-col min-h-screen">
        <Navbar />
        {showVerifyBanner && (
          <div className="bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200 dark:border-amber-800 px-4 sm:px-6 lg:px-8 py-2.5">
            <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-200">
              <span className="inline-flex items-center gap-2 font-medium">
                <MailCheck className="w-4 h-4 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden="true" />
                <span>
                  Verify your email ({user?.email}) to submit community reports, vote, or enable
                  push alerts.
                </span>
              </span>
              <div className="flex items-center gap-2">
                {resentMsg && <span className="font-semibold">{resentMsg}</span>}
                <button
                  type="button"
                  disabled={resending}
                  onClick={handleResend}
                  className="px-3 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold disabled:opacity-60"
                >
                  {resending ? 'Sending...' : 'Resend link'}
                </button>
              </div>
            </div>
          </div>
        )}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10">
          {children}
        </main>
      </div>
      <BottomNav />
    </div>
  );
}
