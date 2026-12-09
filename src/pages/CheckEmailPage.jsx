import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, MailCheck, RefreshCw } from 'lucide-react';
import { PublicNavbar } from '../components/Navbar';
import { Button, GlassPanel, Input, Toast } from '../components/ui';
import { useApp } from '../context/AppContext';
import { formatAuthError, validateEmail, validateOtpCode } from '../utils/validators';

const RESEND_COOLDOWN_SECONDS = 60;

export default function CheckEmailPage() {
  const {
    pendingVerificationEmail,
    supabaseSession,
    user,
    isDemoMode,
    resendVerificationEmail,
    verifyEmailOtp,
  } = useApp();
  const location = useLocation();
  const navigate = useNavigate();

  const initialEmail =
    location.state?.email ||
    pendingVerificationEmail ||
    supabaseSession?.user?.email ||
    (isDemoMode ? user?.email : '') ||
    '';

  const [emailInput, setEmailInput] = useState(initialEmail);
  const [otpCode, setOtpCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [sending, setSending] = useState(false);
  const [countdown, setCountdown] = useState(() =>
    location.state?.fromSignup ? RESEND_COOLDOWN_SECONDS : 0
  );
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (countdown <= 0) return undefined;
    const timer = setInterval(() => {
      setCountdown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [countdown]);

  const handleVerifyOtp = async (event) => {
    event.preventDefault();
    setStatusMsg('');
    setErrorMsg('');

    const emailRes = validateEmail(emailInput);
    if (!emailRes.valid) {
      setErrorMsg(emailRes.error);
      return;
    }

    const otpRes = validateOtpCode(otpCode);
    if (!otpRes.valid) {
      setErrorMsg(otpRes.error);
      return;
    }

    setVerifying(true);
    try {
      await verifyEmailOtp({
        email: emailRes.value,
        token: otpRes.value,
        type: 'signup',
      });
      setStatusMsg('Email verified! Redirecting to your dashboard...');
      setTimeout(() => navigate('/dashboard', { replace: true }), 400);
    } catch (err) {
      setErrorMsg(formatAuthError(err, 'Invalid or expired verification code.'));
    } finally {
      setVerifying(false);
    }
  };

  const handleResend = async (event) => {
    event.preventDefault();
    setStatusMsg('');
    setErrorMsg('');

    const emailRes = validateEmail(emailInput);
    if (!emailRes.valid) {
      setErrorMsg(emailRes.error);
      return;
    }

    setSending(true);
    try {
      await resendVerificationEmail(emailRes.value);
      setCountdown(RESEND_COOLDOWN_SECONDS);
      setStatusMsg(
        'Verification email and 6-digit code resent. Please check your inbox and spam folder.'
      );
    } catch (err) {
      setErrorMsg(formatAuthError(err, 'Unable to resend verification email right now.'));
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
            <h1 className="font-display text-2xl font-bold text-[#F5F0FF]">Verify your email</h1>
            <p className="mt-2 text-sm text-[#F5F0FF]/72 leading-relaxed">
              We sent a 6-digit verification code and confirmation link to{' '}
              <strong className="text-[#F5F0FF]">{emailInput || 'your email address'}</strong>.
              Enter the code below or click the email link to activate your account.
            </p>
          </div>

          {!isDemoMode && (
            <form onSubmit={handleVerifyOtp} noValidate className="space-y-3.5">
              <Input
                id="verify-email-input"
                label="Email Address"
                type="email"
                autoComplete="email"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="you@example.com"
              />

              <Input
                id="verify-otp-code"
                label="6-Digit Verification Code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="123456"
                inputClassName="font-mono-tabular tracking-[0.28em] text-center text-base"
              />

              <Button
                type="submit"
                fullWidth
                loading={verifying}
                disabled={sending || otpCode.length !== 6}
                rightIcon={<ArrowRight className="w-4 h-4" aria-hidden="true" />}
              >
                {verifying ? 'Verifying code...' : 'Verify Email Code'}
              </Button>
            </form>
          )}

          <form
            onSubmit={handleResend}
            className="space-y-3 pt-4 border-t border-[rgba(168,85,247,0.18)]"
          >
            {isDemoMode && (
              <Input
                id="verify-email-input"
                label="Need another link?"
                type="email"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="you@example.com"
              />
            )}
            <Button
              type="submit"
              variant={isDemoMode ? 'primary' : 'secondary'}
              fullWidth
              loading={sending}
              disabled={!emailInput.trim() || verifying || countdown > 0}
              leftIcon={<RefreshCw className="w-4 h-4" aria-hidden="true" />}
            >
              {sending
                ? 'Sending...'
                : countdown > 0
                  ? `Resend email in ${countdown}s`
                  : 'Resend confirmation email'}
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
              <span role="alert" className="text-xs font-medium">
                {errorMsg}
              </span>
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
