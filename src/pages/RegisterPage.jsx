import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, ExternalLink, Eye, EyeOff, Radio } from 'lucide-react';
import Logo from '../components/Logo';
import { PublicNavbar } from '../components/Navbar';
import { Badge, Button, GlassPanel, Input } from '../components/ui';
import { BRAND } from '../config/brand';
import { useApp } from '../context/AppContext';
import { formatAuthError, validateEmail, validatePassword } from '../utils/validators';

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

export default function RegisterPage() {
  const { register, signInWithGoogle, isDemoMode } = useApp();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [googleFallbackUrl, setGoogleFallbackUrl] = useState('');

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const validate = () => {
    const nextErrors = {};
    const emailRes = validateEmail(form.email);
    const passwordRes = validatePassword(form.password);

    if (!form.name.trim()) {
      nextErrors.name = 'Full name is required.';
    }
    if (!emailRes.valid) {
      nextErrors.email = emailRes.error;
    }
    if (!passwordRes.valid) {
      nextErrors.password = passwordRes.error;
    }
    if (form.confirmPassword !== form.password) {
      nextErrors.confirmPassword = 'Passwords do not match.';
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
      const result = await register({
        name: form.name,
        email: form.email,
        password: form.password,
      });
      if (result?.needsEmailVerification) {
        navigate('/check-email', {
          replace: true,
          state: { email: form.email.trim(), fromSignup: true },
        });
      } else {
        navigate('/dashboard', { replace: true });
      }
    } catch (err) {
      setSubmitError(formatAuthError(err, 'Could not create your account. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setSubmitError('');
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

  return (
    <div className="min-h-screen flex flex-col bg-[#0B0912] text-[#F5F0FF] cb-ambient-glow">
      <PublicNavbar />

      <main className="flex-1 flex items-center justify-center px-4 py-10 sm:py-12">
        <GlassPanel strong padding="p-6 sm:p-8" className="w-full max-w-md">
          <div className="flex items-center justify-between gap-2">
            <Logo size="sm" />
            {isDemoMode && (
              <Badge variant="outline" icon={<Radio className="w-3 h-3" aria-hidden="true" />}>
                Demo mode
              </Badge>
            )}
          </div>

          <h1 className="mt-5 font-display text-2xl font-bold text-[#F5F0FF]">Join {BRAND.name}</h1>
          <p className="mt-1 text-sm text-[#F5F0FF]/70">
            Save your regular routes and get notified when your bus is approaching.
          </p>

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
            <Input
              id="reg-name"
              label="Full Name"
              type="text"
              autoComplete="name"
              value={form.name}
              onChange={(e) => updateField('name', e.target.value)}
              placeholder="e.g., Aarohi Sen"
              error={errors.name}
            />

            <Input
              id="reg-email"
              label="Email Address"
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={(e) => updateField('email', e.target.value)}
              placeholder="you@example.com"
              error={errors.email}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                id="reg-password"
                label="Password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={form.password}
                onChange={(e) => updateField('password', e.target.value)}
                placeholder="Min. 6 characters"
                error={errors.password}
                rightElement={
                  <button
                    type="button"
                    aria-pressed={showPassword}
                    aria-label={showPassword ? 'Hide characters' : 'Show characters'}
                    title={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="min-w-[34px] min-h-[34px] rounded-lg flex items-center justify-center text-[#C084FC] hover:bg-[#231C33] cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                }
              />

              <Input
                id="reg-confirm-password"
                label="Confirm Password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={form.confirmPassword}
                onChange={(e) => updateField('confirmPassword', e.target.value)}
                placeholder="Re-enter password"
                error={errors.confirmPassword}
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
              disabled={googleSubmitting}
              rightIcon={<ArrowRight className="w-4 h-4" aria-hidden="true" />}
              className="mt-2"
            >
              {submitting ? 'Creating account...' : 'Create Account'}
            </Button>
          </form>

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
                disabled={submitting}
                leftIcon={<GoogleMark />}
                onClick={handleGoogleSignIn}
              >
                {googleSubmitting ? 'Connecting to Google...' : 'Sign up with Google'}
              </Button>

              {googleFallbackUrl && (
                <div className="rounded-xl bg-[#1A1527] border border-[#C084FC]/45 p-3 text-xs text-[#F5F0FF]/85 space-y-2">
                  <p>
                    Preview frame blocked automatic redirect. Open Google sign-up in a new tab—your
                    session will sync automatically once complete.
                  </p>
                  <a
                    href={googleFallbackUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-semibold text-[#C084FC] hover:underline"
                  >
                    <span>Open Google Sign-Up</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </div>
              )}
            </div>
          )}

          <p className="mt-5 text-center text-sm text-[#F5F0FF]/70">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-[#C084FC] hover:underline">
              Log in
            </Link>
          </p>
          <p className="mt-3 text-center text-[11px] text-[#F5F0FF]/55">
            By signing up, you agree to our{' '}
            <Link to="/terms" className="underline hover:text-[#C084FC]">
              Terms
            </Link>{' '}
            and{' '}
            <Link to="/privacy" className="underline hover:text-[#C084FC]">
              Privacy Policy
            </Link>
            .
          </p>
        </GlassPanel>
      </main>
    </div>
  );
}
