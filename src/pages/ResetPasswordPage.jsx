import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, KeyRound } from 'lucide-react';
import { PublicNavbar } from '../components/Navbar';
import { Button, GlassPanel, Input, Toast } from '../components/ui';
import { BRAND } from '../config/brand';
import { useApp } from '../context/AppContext';

export default function ResetPasswordPage() {
  const { updatePassword, isAuthenticated, passwordRecoveryMode } = useApp();
  const navigate = useNavigate();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMsg('');

    if (password.length < 6) {
      setErrorMsg('New password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await updatePassword(password);
      setDone(true);
      setTimeout(() => navigate('/dashboard', { replace: true }), 1500);
    } catch (err) {
      setErrorMsg(err.message || 'Could not update password. Your reset link may have expired.');
    } finally {
      setSubmitting(false);
    }
  };

  const canReset = isAuthenticated || passwordRecoveryMode;

  return (
    <div className="min-h-screen flex flex-col bg-[#0B0912] text-[#F5F0FF] cb-ambient-glow">
      <PublicNavbar />

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <GlassPanel strong padding="p-6 sm:p-8" className="w-full max-w-md space-y-5">
          <div className="flex items-center gap-2 text-[#C084FC]">
            <KeyRound className="w-5 h-5" aria-hidden="true" />
            <span className="text-sm font-semibold">Set New Password</span>
          </div>

          <div>
            <h1 className="font-display text-2xl font-bold text-[#F5F0FF]">
              Choose a new password
            </h1>
            <p className="mt-1 text-sm text-[#F5F0FF]/70">
              Enter a strong password to finish recovering your {BRAND.name} account.
            </p>
          </div>

          {!canReset ? (
            <div className="space-y-4">
              <Toast variant="warning">
                <p className="text-xs sm:text-sm">
                  Open the password reset link from your email to continue, or request a new reset
                  link.
                </p>
              </Toast>
              <Link
                to="/forgot-password"
                className="inline-flex items-center justify-center w-full min-h-[44px] px-4 py-2 rounded-xl bg-gradient-to-br from-[#A855F7] to-[#C084FC] text-[#0B0912] text-sm font-bold"
              >
                Request Reset Link
              </Link>
            </div>
          ) : done ? (
            <Toast variant="success">
              <span className="inline-flex items-center gap-2 text-sm font-medium">
                <CheckCircle2 className="w-5 h-5 shrink-0 text-[#C084FC]" aria-hidden="true" />
                <span>Password updated! Redirecting to your dashboard...</span>
              </span>
            </Toast>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <Input
                id="reset-password"
                label="New Password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
              />

              <Input
                id="reset-confirm-password"
                label="Confirm New Password"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                error={errorMsg}
              />

              <Button type="submit" fullWidth loading={submitting}>
                {submitting ? 'Updating...' : 'Save New Password'}
              </Button>
            </form>
          )}
        </GlassPanel>
      </main>
    </div>
  );
}
