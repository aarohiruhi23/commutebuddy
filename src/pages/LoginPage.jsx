import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, Eye, EyeOff, Radio } from 'lucide-react';
import { PublicNavbar } from '../components/Navbar';
import Logo from '../components/Logo';
import { Badge, Button, GlassPanel, Input } from '../components/ui';
import { BRAND } from '../config/brand';
import { useApp } from '../context/AppContext';
import { demoUser } from '../data/demoData';

const env = (typeof import.meta !== 'undefined' && import.meta.env) || {};
const GOOGLE_AUTH_ENABLED =
  env.VITE_GOOGLE_AUTH_ENABLED === 'true' || env.VITE_GOOGLE_AUTH_ENABLE === 'true';

export default function LoginPage() {
  const { login, enterDemoMode, signInWithGoogle, isDemoMode } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectPath = location.state?.from || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const validate = () => {
    const nextErrors = {};
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!email.trim()) {
      nextErrors.email = 'Please enter your email address.';
    } else if (!emailPattern.test(email.trim())) {
      nextErrors.email = 'Enter a valid email format (e.g., name@example.com).';
    }

    if (!password) {
      nextErrors.password = 'Please enter your password.';
    } else if (password.length < 6) {
      nextErrors.password = 'Password must be at least 6 characters long.';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitError('');
    if (!validate()) return;

    setSubmitting(true);
    try {
      await login({ email, password });
      navigate(redirectPath, { replace: true });
    } catch (err) {
      setSubmitError(err.message || 'Unable to sign in. Check your email and password.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setSubmitError('');
    try {
      await signInWithGoogle();
    } catch (err) {
      setSubmitError(err.message || 'Google sign-in could not be started.');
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

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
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
                className="rounded-xl bg-[#231C33] border-2 border-[#C084FC]/70 p-3 text-xs text-[#F5F0FF] flex items-start gap-2"
              >
                <AlertCircle
                  className="w-4 h-4 text-[#C084FC] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>{submitError}</span>
              </div>
            )}

            <Button
              type="submit"
              fullWidth
              loading={submitting}
              rightIcon={<ArrowRight className="w-4 h-4" aria-hidden="true" />}
            >
              {submitting ? 'Signing in...' : 'Log In'}
            </Button>
          </form>

          {!isDemoMode && GOOGLE_AUTH_ENABLED && (
            <div className="mt-4">
              <Button variant="secondary" fullWidth onClick={handleGoogleSignIn}>
                Continue with Google
              </Button>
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
