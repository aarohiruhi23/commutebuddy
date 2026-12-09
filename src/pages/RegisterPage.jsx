import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, Eye, EyeOff, Radio } from 'lucide-react';
import { PublicNavbar } from '../components/Navbar';
import Logo from '../components/Logo';
import { Badge, Button, GlassPanel, Input } from '../components/ui';
import { BRAND } from '../config/brand';
import { useApp } from '../context/AppContext';

const env = (typeof import.meta !== 'undefined' && import.meta.env) || {};
const GOOGLE_AUTH_ENABLED =
  env.VITE_GOOGLE_AUTH_ENABLED === 'true' || env.VITE_GOOGLE_AUTH_ENABLE === 'true';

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

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const validate = () => {
    const nextErrors = {};
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!form.name.trim()) {
      nextErrors.name = 'Full name is required.';
    }
    if (!form.email.trim()) {
      nextErrors.email = 'Email address is required.';
    } else if (!emailPattern.test(form.email.trim())) {
      nextErrors.email = 'Enter a valid email address.';
    }
    if (!form.password) {
      nextErrors.password = 'Password is required.';
    } else if (form.password.length < 6) {
      nextErrors.password = 'Password must be at least 6 characters.';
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
        navigate('/check-email', { replace: true });
      } else {
        navigate('/dashboard', { replace: true });
      }
    } catch (err) {
      setSubmitError(err.message || 'Could not create your account. Please try again.');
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
              rightIcon={<ArrowRight className="w-4 h-4" aria-hidden="true" />}
              className="mt-2"
            >
              {submitting ? 'Creating account...' : 'Create Account'}
            </Button>
          </form>

          {!isDemoMode && GOOGLE_AUTH_ENABLED && (
            <div className="mt-4">
              <Button variant="secondary" fullWidth onClick={handleGoogleSignIn}>
                Sign up with Google
              </Button>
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
