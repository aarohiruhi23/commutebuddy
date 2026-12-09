import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, KeyRound } from 'lucide-react';
import { PublicNavbar } from '../components/Navbar';
import { Button, GlassPanel, Input, Toast } from '../components/ui';
import { useApp } from '../context/AppContext';

export default function ForgotPasswordPage() {
  const { requestPasswordReset, isDemoMode } = useApp();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMsg('');
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailPattern.test(email.trim())) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    setSubmitting(true);
    try {
      await requestPasswordReset(email);
      setSent(true);
    } catch (err) {
      setErrorMsg(err.message || 'Unable to send password reset email.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#0B0912] text-[#F5F0FF] cb-ambient-glow">
      <PublicNavbar />

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <GlassPanel strong padding="p-6 sm:p-8" className="w-full max-w-md space-y-5">
          <div className="flex items-center gap-2 text-[#C084FC]">
            <KeyRound className="w-5 h-5" aria-hidden="true" />
            <span className="text-sm font-semibold">Account Recovery</span>
          </div>

          <div>
            <h1 className="font-display text-2xl font-bold text-[#F5F0FF]">Reset your password</h1>
            <p className="mt-1 text-sm text-[#F5F0FF]/70">
              Enter your account email and we will send you a secure reset link.
            </p>
          </div>

          {isDemoMode ? (
            <Toast variant="warning">
              <p className="text-xs sm:text-sm">
                Password reset emails are disabled in Demo mode because Supabase environment keys
                are not configured.
              </p>
            </Toast>
          ) : sent ? (
            <Toast variant="success" title="Reset link sent">
              <p className="text-xs mt-1 inline-flex items-start gap-1.5">
                <CheckCircle2
                  className="w-4 h-4 text-[#C084FC] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>
                  If an account exists for <strong className="text-[#F5F0FF]">{email}</strong>, a
                  password reset link is on its way.
                </span>
              </p>
            </Toast>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <Input
                id="forgot-email"
                label="Email Address"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                error={errorMsg}
              />

              <Button type="submit" fullWidth loading={submitting}>
                {submitting ? 'Sending link...' : 'Send Reset Link'}
              </Button>
            </form>
          )}

          <div className="pt-4 border-t border-[rgba(168,85,247,0.18)]">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#C084FC] hover:underline"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Back to Log In</span>
            </Link>
          </div>
        </GlassPanel>
      </main>
    </div>
  );
}
