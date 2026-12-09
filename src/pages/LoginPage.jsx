import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  Radio,
} from 'lucide-react';
import Logo from '../components/Logo';
import { PublicNavbar } from '../components/Navbar';
import { Badge, Button, GlassPanel, Input } from '../components/ui';
import { BRAND } from '../config/brand';
import { useApp } from '../context/AppContext';
import { demoUser } from '../data/demoData';
import {
  formatAuthError,
  validateEmail,
  validateOtpCode,
  validatePassword,
} from '../utils/validators';

function GoogleMark() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.9-5.4 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.5 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z"
      />
    </svg>
  );
}

const OTP_COOLDOWN_SECONDS = 60;

export default function LoginPage() {
  const {
    login,
    enterDemoMode,
    signInWithGoogle,
    sendEmailOtp,
    verifyEmailOtp,
    setPendingVerificationEmail,
    isDemoMode,
  } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectPath = location.state?.from || '/dashboard';

  const [authMode, setAuthMode] = useState('password'); // 'password' | 'otp'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [needsEmailConfirm, setNeedsEmailConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Email OTP Login state
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [otpStatus, setOtpStatus] = useState('');
  const [otpError, setOtpError] = useState('');
  const [otpCountdown, setOtpCountdown] = useState(0);

  // Google OAuth state
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [googleFallbackUrl, setGoogleFallbackUrl] = useState('');

  useEffect(() => {
    if (otpCountdown <= 0) return undefined;
    const timer = setInterval(() => {
      setOtpCountdown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [otpCountdown]);

  const validatePasswordForm = () => {
    const nextErrors = {};
    const emailRes = validateEmail(email);
    const passwordRes = validatePassword(password);

    if (!emailRes.valid) nextErrors.email = emailRes.error;
    if (!passwordRes.valid) nextErrors.password = passwordRes.error;

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handlePasswordSubmit = async (event) => {
    event.preventDefault();
    setSubmitError('');
    setNeedsEmailConfirm(false);
    if (!validatePasswordForm()) return;

    setSubmitting(true);
    try {
      await login({ email, password });
      navigate(redirectPath, { replace: true });
    } catch (err) {
      const raw = String(err?.message || '').toLowerCase();
      if (raw.includes('email not confirmed')) {
        setNeedsEmailConfirm(true);
        setPendingVerificationEmail(email.trim());
      }
      setSubmitError(formatAuthError(err, 'Unable to sign in. Check your email and password.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendEmailOtp = async (event) => {
    event.preventDefault();
    setOtpError('');
    setOtpStatus('');
    setSubmitError('');

    const emailRes = validateEmail(email);
    if (!emailRes.valid) {
      setOtpError(emailRes.error);
      return;
    }

    setOtpSending(true);
    try {
      await sendEmailOtp(emailRes.value);
      setOtpSent(true);
      setOtpCountdown(OTP_COOLDOWN_SECONDS);
      setOtpStatus(`A 6-digit login code was sent to ${emailRes.value}.`);
    } catch (err) {
      setOtpError(formatAuthError(err, 'Unable to send the 6-digit email code right now.'));
    } finally {
      setOtpSending(false);
    }
  };

  const handleVerifyEmailOtp = async (event) => {
    event.preventDefault();
    setOtpError('');
    setOtpStatus('');

    const emailRes = validateEmail(email);
    if (!emailRes.valid) {
      setOtpError(emailRes.error);
      return;
    }

    const otpRes = validateOtpCode(otpCode);
    if (!otpRes.valid) {
      setOtpError(otpRes.error);
      return;
    }

    setOtpVerifying(true);
    try {
      await verifyEmailOtp({
        email: emailRes.value,
        token: otpRes.value,
        type: 'email',
      });
      navigate(redirectPath, { replace: true });
    } catch (err) {
      setOtpError(formatAuthError(err, 'Invalid or expired 6-digit code.'));
    } finally {
      setOtpVerifying(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setSubmitError('');
    setOtpError('');
    setGoogleFallbackUrl('');
    setGoogleSubmitting(true);
    try {
      const res = await signInWithGoogle();
      if (res && res.redirected === false && res.url) {
        setGoogleFallbackUrl(res.url);
      }
    } catch (err) {
      setSubmitError(formatAuthError(err, 'Google sign-in could not be started.'));
    } finally {
      setGoogleSubmitting(false);
    }
  };

  const handleDemoEnter = () => {
    enterDemoMode();
    navigate(redirectPath, { replace: true });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#0B0912] text-[#F5F0FF] cb-ambient-glow">
      <PublicNavbar />

      <main className="flex-1 flex items-center justify-center px-4 py-10 sm:py-14">
        <GlassPanel strong padding="p-6 sm:p-8" className="w-full max-w-md">
          <div className="flex items-center justify-between gap-2">
            <Logo size="sm" />
            {isDemoMode && (
              <Badge variant="outline" icon={<Radio className="w-3 h-3" aria-hidden="true" />}>
                Demo mode
              </Badge>
            )}
          </div>

          <h1 className="mt-5 font-display text-2xl font-bold text-[#F5F0FF]">Welcome back</h1>
          <p className="mt-1 text-sm text-[#F5F0FF]/70">
            Log in to {BRAND.name} to check your saved trips and live bus updates.
          </p>

          {!isDemoMode && (
            <div
              role="tablist"
              aria-label="Sign-in method"
              className="mt-5 grid grid-cols-2 gap-1.5 rounded-xl bg-[#0B0912]/80 border border-[rgba(168,85,247,0.24)] p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={authMode === 'password'}
                onClick={() => {
                  setAuthMode('password');
                  setOtpError('');
                  setSubmitError('');
                }}
                className={`min-h-[38px] rounded-lg px-3 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  authMode === 'password'
                    ? 'bg-gradient-to-br from-[#A855F7] to-[#C084FC] text-[#0B0912] font-bold shadow-sm'
                    : 'text-[#F5F0FF]/75 hover:text-[#F5F0FF]'
                }`}
              >
                <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Password</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={authMode === 'otp'}
                onClick={() => {
                  setAuthMode('otp');
                  setErrors({});
                  setSubmitError('');
                }}
                className={`min-h-[38px] rounded-lg px-3 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  authMode === 'otp'
                    ? 'bg-gradient-to-br from-[#A855F7] to-[#C084FC] text-[#0B0912] font-bold shadow-sm'
                    : 'text-[#F5F0FF]/75 hover:text-[#F5F0FF]'
                }`}
              >
                <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Email OTP</span>
              </button>
            </div>
          )}

          {authMode === 'password' ? (
            <form onSubmit={handlePasswordSubmit} noValidate className="mt-6 space-y-4">
              <Input
                id="login-email"
                label="Email Address"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                error={errors.email}
              />

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="login-password"
                    className="block text-sm font-medium text-[#F5F0FF]/90"
                  >
                    Password
                  </label>
                  <Link
                    to="/forgot-password"
                    className="text-xs font-semibold text-[#C084FC] hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <Input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  error={errors.password}
                  rightElement={
                    <button
                      type="button"
                      aria-pressed={showPassword}
                      aria-label={showPassword ? 'Hide characters' : 'Show characters'}
                      title={showPassword ? 'Hide password' : 'Show password'}
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[#C084FC] hover:bg-[#231C33] cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  }
                />
              </div>

              {submitError && (
                <div
                  role="alert"
                  className="rounded-xl bg-[#231C33] border-2 border-[#C084FC]/70 p-3 text-xs text-[#F5F0FF] space-y-2"
                >
                  <div className="flex items-start gap-2">
                    <AlertCircle
                      className="w-4 h-4 text-[#C084FC] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>{submitError}</span>
                  </div>
                  {needsEmailConfirm && (
                    <Link
                      to="/check-email"
                      state={{ email: email.trim() }}
                      className="inline-flex items-center gap-1 font-semibold text-[#C084FC] hover:underline pl-6"
                    >
                      <span>Verify with 6-digit email code</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                  )}
                </div>
              )}

              <Button
                type="submit"
                fullWidth
                loading={submitting}
                disabled={googleSubmitting}
                rightIcon={<ArrowRight className="w-4 h-4" aria-hidden="true" />}
              >
                {submitting ? 'Signing in...' : 'Log In'}
              </Button>
            </form>
          ) : (
            <div className="mt-6 space-y-4">
              <form onSubmit={handleSendEmailOtp} noValidate className="space-y-3">
                <Input
                  id="login-otp-email"
                  label="Email Address"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                />

                <Button
                  type="submit"
                  variant={otpSent ? 'secondary' : 'primary'}
                  fullWidth
                  loading={otpSending}
                  disabled={otpVerifying || (otpSent && otpCountdown > 0)}
                >
                  {otpSending
                    ? 'Sending code...'
                    : otpSent
                      ? otpCountdown > 0
                        ? `Resend code in ${otpCountdown}s`
                        : 'Resend 6-digit code'
                      : 'Send 6-Digit Code'}
                </Button>
              </form>

              {otpSent && (
                <form
                  onSubmit={handleVerifyEmailOtp}
                  noValidate
                  className="space-y-3 pt-3 border-t border-[rgba(168,85,247,0.18)]"
                >
                  <Input
                    id="login-otp-code"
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
                    loading={otpVerifying}
                    disabled={otpCode.length !== 6 || otpSending}
                    rightIcon={<ArrowRight className="w-4 h-4" aria-hidden="true" />}
                  >
                    {otpVerifying ? 'Verifying code...' : 'Verify & Sign In'}
                  </Button>
                </form>
              )}

              {otpStatus && (
                <div className="rounded-xl bg-[#1A1527] border border-[#A855F7]/45 p-3 text-xs text-[#F5F0FF] flex items-start gap-2">
                  <CheckCircle2
                    className="w-4 h-4 text-[#C084FC] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{otpStatus}</span>
                </div>
              )}

              {otpError && (
                <div
                  role="alert"
                  className="rounded-xl bg-[#231C33] border-2 border-[#C084FC]/70 p-3 text-xs text-[#F5F0FF] flex items-start gap-2"
                >
                  <AlertCircle
                    className="w-4 h-4 text-[#C084FC] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{otpError}</span>
                </div>
              )}
            </div>
          )}

          {!isDemoMode && (
            <div className="mt-4 space-y-2.5">
              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-[rgba(168,85,247,0.18)]" />
                <span className="mx-3 text-[11px] uppercase tracking-wider text-[#F5F0FF]/50">
                  or
                </span>
                <div className="flex-grow border-t border-[rgba(168,85,247,0.18)]" />
              </div>

              <Button
                type="button"
                variant="secondary"
                fullWidth
                loading={googleSubmitting}
                disabled={submitting || otpSending || otpVerifying}
                leftIcon={<GoogleMark />}
                onClick={handleGoogleSignIn}
              >
                {googleSubmitting ? 'Connecting to Google...' : 'Continue with Google'}
              </Button>

              {googleFallbackUrl && (
                <div className="rounded-xl bg-[#1A1527] border border-[#C084FC]/45 p-3 text-xs text-[#F5F0FF]/85 space-y-2">
                  <p>
                    Preview frame blocked automatic redirect. Open Google sign-in in a new tab—your
                    session will sync automatically once complete.
                  </p>
                  <a
                    href={googleFallbackUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-semibold text-[#C084FC] hover:underline"
                  >
                    <span>Open Google Sign-In</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </div>
              )}
            </div>
          )}

          <div className="mt-5 pt-5 border-t border-[rgba(168,85,247,0.18)] flex flex-col gap-3">
            {isDemoMode && (
              <Button variant="outline" fullWidth size="sm" onClick={handleDemoEnter}>
                Continue in Demo mode ({demoUser.name})
              </Button>
            )}
            <p className="text-center text-sm text-[#F5F0FF]/70">
              New to {BRAND.name}?{' '}
              <Link to="/register" className="font-semibold text-[#C084FC] hover:underline">
                Create an account
              </Link>
            </p>
            <p className="text-center text-xs text-[#F5F0FF]/60">
              Bus operator or tester?{' '}
              <Link to="/driver" className="font-semibold text-[#C084FC] hover:underline">
                Driver GPS Sharing
              </Link>
            </p>
            <div className="flex items-center justify-center gap-4 text-[11px] text-[#F5F0FF]/55 pt-1">
              <Link to="/privacy" className="hover:text-[#C084FC] transition-colors">
                Privacy
              </Link>
              <Link to="/terms" className="hover:text-[#C084FC] transition-colors">
                Terms
              </Link>
              <Link to="/contact" className="hover:text-[#C084FC] transition-colors">
                Contact
              </Link>
            </div>
          </div>
        </GlassPanel>
      </main>
    </div>
  );
}
