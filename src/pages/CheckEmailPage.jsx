import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Loader2, MailCheck, RefreshCw } from 'lucide-react';
import { PublicNavbar } from '../components/Navbar';
import { useApp } from '../context/AppContext';

export default function CheckEmailPage() {
  const { pendingVerificationEmail, user, resendVerificationEmail } = useApp();
  const [emailInput, setEmailInput] = useState(pendingVerificationEmail || user?.email || '');
  const [sending, setSending] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleResend = async (event) => {
    event.preventDefault();
    setStatusMsg('');
    setErrorMsg('');
    setSending(true);
    try {
      await resendVerificationEmail(emailInput);
      setStatusMsg('Confirmation email resent. Please check your inbox and spam folder.');
    } catch (err) {
      setErrorMsg(err.message || 'Unable to resend verification email right now.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <PublicNavbar />

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm space-y-5">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
            <MailCheck className="w-6 h-6" aria-hidden="true" />
          </div>

          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              Check your email
            </h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              We sent a verification link to{' '}
              <strong className="text-slate-900 dark:text-white">
                {emailInput || 'your email address'}
              </strong>
              . Click the link in that email to activate reporting, voting, and background bus
              alerts.
            </p>
          </div>

          <form
            onSubmit={handleResend}
            className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800"
          >
            <label
              htmlFor="verify-email-input"
              className="block text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              Need another link?
            </label>
            <input
              id="verify-email-input"
              type="email"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              placeholder="you@example.com"
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            <button
              type="submit"
              disabled={sending || !emailInput.trim()}
              className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              {sending ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{sending ? 'Sending...' : 'Resend confirmation email'}</span>
            </button>
          </form>

          {statusMsg && (
            <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{statusMsg}</span>
            </p>
          )}
          {errorMsg && (
            <p className="text-xs font-medium text-red-600 dark:text-red-400">{errorMsg}</p>
          )}

          <div className="pt-2 flex items-center justify-between text-sm">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 font-semibold text-blue-600 dark:text-blue-400 hover:underline"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Back to Log In</span>
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
