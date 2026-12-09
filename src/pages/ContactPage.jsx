import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, LifeBuoy, Mail, MessageSquareHeart, ShieldCheck } from 'lucide-react';
import FeedbackModal from '../components/FeedbackModal';
import { PublicNavbar } from '../components/Navbar';

export default function ContactPage() {
  const [feedbackOpen, setFeedbackOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <PublicNavbar />

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-10 space-y-6">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to CommuteBuddy</span>
        </Link>

        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-blue-600 dark:text-blue-400">
              <LifeBuoy className="w-4 h-4" aria-hidden="true" />
              <span>Support &amp; Pilot Team</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
              Contact CommuteBuddy
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Need help with your account, spotted a stop coordinate that looks off, or want to
              share pilot feedback? Reach us using the channels below.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-5 space-y-2">
              <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400 font-semibold text-sm">
                <Mail className="w-4 h-4" aria-hidden="true" />
                <span>General Support &amp; Transit Corrections</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                For stop fixes, driver onboarding, or bug reports:
              </p>
              <a
                href="mailto:support@commutebuddy.app"
                className="inline-block text-sm font-mono-tabular font-semibold text-blue-600 dark:text-blue-400 hover:underline"
              >
                support@commutebuddy.app
              </a>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-5 space-y-2">
              <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-semibold text-sm">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                <span>Privacy &amp; Data Requests</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Export or delete your data from Profile, or email:
              </p>
              <a
                href="mailto:privacy@commutebuddy.app"
                className="inline-block text-sm font-mono-tabular font-semibold text-blue-600 dark:text-blue-400 hover:underline"
              >
                privacy@commutebuddy.app
              </a>
            </div>
          </div>

          <div className="rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Joining the CommuteBuddy Pilot?
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                Rate ETA accuracy and notification usefulness directly from the app.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setFeedbackOpen(true)}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <MessageSquareHeart className="w-4 h-4" aria-hidden="true" />
              <span>Send feedback</span>
            </button>
          </div>
        </section>
      </main>

      <FeedbackModal isOpen={feedbackOpen} onClose={() => setFeedbackOpen(false)} />
    </div>
  );
}
