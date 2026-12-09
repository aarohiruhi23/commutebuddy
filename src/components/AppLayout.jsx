import { useState } from 'react';
import { MailCheck, MessageSquareHeart } from 'lucide-react';
import { useApp } from '../context/AppContext';
import BottomNav from './BottomNav';
import FeedbackModal from './FeedbackModal';
import Navbar from './Navbar';
import Sidebar from './Sidebar';

export default function AppLayout({ children }) {
  const { isDemoMode, isAuthenticated, emailVerified, resendVerificationEmail, user } = useApp();
  const [resending, setResending] = useState(false);
  const [resentMsg, setResentMsg] = useState('');
  const [feedbackOpen, setFeedbackOpen] = useState(false);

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
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-xl focus:bg-blue-600 focus:text-white focus:text-sm focus:font-semibold focus:shadow-lg"
      >
        Skip to main content
      </a>

      <Sidebar onOpenFeedback={() => setFeedbackOpen(true)} />
      <div className="lg:pl-64 flex flex-col min-h-screen">
        <Navbar />
        {showVerifyBanner && (
          <div className="bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200 dark:border-amber-800 px-4 sm:px-6 lg:px-8 py-2.5">
            <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-200">
              <span className="inline-flex items-center gap-2 font-medium">
                <MailCheck
                  className="w-4 h-4 shrink-0 text-amber-700 dark:text-amber-300"
                  aria-hidden="true"
                />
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
        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10"
        >
          {children}

          <div className="mt-10 pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400 lg:hidden">
            <span>CommuteBuddy Pilot</span>
            <button
              type="button"
              onClick={() => setFeedbackOpen(true)}
              className="inline-flex items-center gap-1.5 font-semibold text-blue-600 dark:text-blue-400 hover:underline min-h-[36px]"
            >
              <MessageSquareHeart className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Send feedback</span>
            </button>
          </div>
        </main>
      </div>
      <BottomNav />
      <FeedbackModal isOpen={feedbackOpen} onClose={() => setFeedbackOpen(false)} />
    </div>
  );
}
