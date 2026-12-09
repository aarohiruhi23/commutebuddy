import { useState } from 'react';
import { MailCheck, MessageSquareHeart } from 'lucide-react';
import { BRAND } from '../config/brand';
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
    <div className="min-h-screen bg-[#0B0912] text-[#F5F0FF]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-xl focus:bg-[#A855F7] focus:text-[#0B0912] focus:text-sm focus:font-bold focus:shadow-lg"
      >
        Skip to main content
      </a>

      <Sidebar onOpenFeedback={() => setFeedbackOpen(true)} />
      <div className="lg:pl-64 flex flex-col min-h-screen">
        <Navbar />
        {showVerifyBanner && (
          <div className="bg-[#1A1527] border-b border-[rgba(192,132,252,0.34)] px-4 sm:px-6 lg:px-8 py-2.5">
            <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs text-[#F5F0FF]">
              <span className="inline-flex items-center gap-2 font-medium">
                <MailCheck className="w-4 h-4 shrink-0 text-[#C084FC]" aria-hidden="true" />
                <span>
                  Verify your email ({user?.email}) to submit community reports, vote, or enable
                  push alerts.
                </span>
              </span>
              <div className="flex items-center gap-2">
                {resentMsg && <span className="font-semibold text-[#C084FC]">{resentMsg}</span>}
                <button
                  type="button"
                  disabled={resending}
                  onClick={handleResend}
                  className="min-h-[34px] px-3 py-1 rounded-lg bg-gradient-to-br from-[#A855F7] to-[#C084FC] text-[#0B0912] font-bold disabled:opacity-60 cursor-pointer"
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

          <div className="mt-10 pt-4 border-t border-[rgba(168,85,247,0.16)] flex flex-wrap items-center justify-between gap-3 text-xs text-[#F5F0FF]/55 lg:hidden">
            <span>{BRAND.name} Pilot</span>
            <button
              type="button"
              onClick={() => setFeedbackOpen(true)}
              className="inline-flex items-center gap-1.5 font-semibold text-[#C084FC] hover:underline min-h-[36px] cursor-pointer"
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
