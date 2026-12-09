import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, KeyRound, RefreshCw } from 'lucide-react';
import { PublicNavbar } from '../components/Navbar';
import { Button, GlassPanel, Input, Toast } from '../components/ui';
import { useApp } from '../context/AppContext';
import { formatAuthError, validateEmail, validateOtpCode } from '../utils/validators';

const RESEND_COOLDOWN_SECONDS = 60;

export default function ForgotPasswordPage() {
  const { requestPasswordReset, verifyEmailOtp, isDemoMode } = useApp();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [sent, setSent] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (countdown <= 0) return undefined;
    const timer = setInterval(() => {
      setCountdown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [countdown]);

  const handleSendReset = async (event) => {
    event.preventDefault();
    setErrorMsg('');
    setStatusMsg('');

    const emailRes = validateEmail(email);
    if (!emailRes.valid) {
      setErrorMsg(emailRes.error);
      return;
    }

    setSubmitting(true);
    try {
      await requestPasswordReset(emailRes.value);
      setSent(true);
      setCountdown(RESEND_COOLDOWN_SECONDS);
      setStatusMsg(
        `If an account exists for ${emailRes.value}, a password reset link and recovery code are on their way.`
      );
    } catch (err) {
      setErrorMsg(formatAuthError(err, 'Unable to send password reset email.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyRecoveryOtp = async (event) => {
    event.preventDefault();
    setErrorMsg('');

    const emailRes = validateEmail(email);
    if (!emailRes.valid) {
      setErrorMsg(emailRes.error);
      return;
    }

    const otpRes = validateOtpCode(otpCode);
    if (!otpRes.valid) {
      setErrorMsg(otpRes.error);
      return;
    }

    setVerifyingOtp(true);
    try {
      await verifyEmailOtp({
        email: emailRes.value,
        token: otpRes.value,
        type: 'recovery',
      });
      navigate('/reset-password', { replace: true });
    } catch (err) {
      setErrorMsg(formatAuthError(err, 'Invalid or expired recovery code.'));
    } finally {
      setVerifyingOtp(false);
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
              Enter your account email and we will send you a secure reset link and recovery code.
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
            <div className="space-y-4">
              <Toast variant="success" title="Reset email sent">
                <p className="text-xs mt-1 inline-flex items-start gap-1.5">
                  <CheckCircle2
                    className="w-4 h-4 text-[#C084FC] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{statusMsg}</span>
                </p>
              </Toast>

              <form
                onSubmit={handleVerifyRecoveryOtp}
                noValidate
                className="space-y-3 pt-2 border-t border-[rgba(168,85,247,0.18)]"
              >
                <Input
                  id="recovery-otp-code"
                  label="Or enter the 6-digit recovery code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="123456"
                  error={errorMsg}
                  inputClassName="font-mono-tabular tracking-[0.28em] text-center text-base"
                />

                <Button
                  type="submit"
                  fullWidth
                  loading={verifyingOtp}
                  disabled={submitting || otpCode.length !== 6}
                  rightIcon={<ArrowRight className="w-4 h-4" aria-hidden="true" />}
                >
                  {verifyingOtp ? 'Verifying code...' : 'Verify Recovery Code'}
                </Button>
              </form>

              <Button
                type="button"
                variant="secondary"
                fullWidth
                loading={submitting}
                disabled={verifyingOtp || countdown > 0}
                leftIcon={<RefreshCw className="w-4 h-4" aria-hidden="true" />}
                onClick={handleSendReset}
              >
                {submitting
                  ? 'Sending...'
                  : countdown > 0
                    ? `Resend reset email in ${countdown}s`
                    : 'Resend Reset Email'}
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSendReset} noValidate className="space-y-4">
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
