import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, MailCheck, RefreshCw } from 'lucide-react';
import { PublicNavbar } from '../components/Navbar';
import { Button, GlassPanel, Input, Toast } from '../components/ui';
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
    <div className="min-h-screen flex flex-col bg-[#0B0912] text-[#F5F0FF] cb-ambient-glow">
      <PublicNavbar />

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <GlassPanel strong padding="p-6 sm:p-8" className="w-full max-w-md space-y-5">
          <div className="w-12 h-12 rounded-2xl bg-[#231C33] border border-[rgba(192,132,252,0.35)] text-[#C084FC] flex items-center justify-center shadow-[0_0_24px_-6px_rgba(168,85,247,0.5)]">
            <MailCheck className="w-6 h-6" aria-hidden="true" />
          </div>

          <div>
            <h1 className="font-display text-2xl font-bold text-[#F5F0FF]">Check your email</h1>
            <p className="mt-2 text-sm text-[#F5F0FF]/72 leading-relaxed">
              We sent a verification link to{' '}
              <strong className="text-[#F5F0FF]">{emailInput || 'your email address'}</strong>.
              Click the link in that email to activate reporting, voting, and background bus alerts.
            </p>
          </div>

          <form
            onSubmit={handleResend}
            className="space-y-3 pt-4 border-t border-[rgba(168,85,247,0.18)]"
          >
            <Input
              id="verify-email-input"
              label="Need another link?"
              type="email"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              placeholder="you@example.com"
            />
            <Button
              type="submit"
              fullWidth
              loading={sending}
              disabled={!emailInput.trim()}
              leftIcon={<RefreshCw className="w-4 h-4" aria-hidden="true" />}
            >
              {sending ? 'Sending...' : 'Resend confirmation email'}
            </Button>
          </form>

          {statusMsg && (
            <Toast variant="success">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-[#C084FC]" aria-hidden="true" />
                {statusMsg}
              </span>
            </Toast>
          )}
          {errorMsg && (
            <Toast variant="warning">
              <span className="text-xs font-medium">{errorMsg}</span>
            </Toast>
          )}

          <div className="pt-2 flex items-center justify-between text-sm">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 font-semibold text-[#C084FC] hover:underline"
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
