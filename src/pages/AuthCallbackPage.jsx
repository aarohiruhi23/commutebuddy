import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import Logo from '../components/Logo';
import { PublicNavbar } from '../components/Navbar';
import { GlassPanel } from '../components/ui';
import { BRAND } from '../config/brand';
import { useApp } from '../context/AppContext';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';
import { sanitizeAuthRedirectPath } from '../utils/validators';

export default function AuthCallbackPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { syncAuthSession } = useApp();

  const [status, setStatus] = useState('processing');
  const [message, setMessage] = useState('Completing your sign-in securely...');
  const [errorDetail, setErrorDetail] = useState('');

  useEffect(() => {
    let active = true;
    let redirectTimer = null;

    async function completeAuthCallback() {
      if (!isSupabaseConfigured || !supabase) {
        if (!active) return;
        setStatus('error');
        setErrorDetail(
          'Authentication callbacks require a configured Supabase project. Use Demo mode on the login page to explore locally.'
        );
        return;
      }

      const hashParams = new URLSearchParams(
        typeof window !== 'undefined' ? window.location.hash.replace(/^#/, '') : ''
      );

      const urlError =
        searchParams.get('error_description') ||
        searchParams.get('error') ||
        hashParams.get('error_description') ||
        hashParams.get('error');

      if (urlError) {
        if (!active) return;
        setStatus('error');
        setErrorDetail(urlError);
        return;
      }

      const typeParam = searchParams.get('type') || hashParams.get('type') || '';
      const rawNext = searchParams.get('next') || (typeParam === 'recovery' ? '/reset-password' : '/dashboard');
      const nextPath = sanitizeAuthRedirectPath(rawNext, '/dashboard');
      const isRecovery = typeParam === 'recovery' || nextPath.startsWith('/reset-password');
      const destination = isRecovery && nextPath === '/dashboard' ? '/reset-password' : nextPath;

      try {
        // First let Supabase's detectSessionInUrl finish PKCE/hash initialization
        // so we do not double-exchange a single-use PKCE authorization code.
        const { data: initialData, error: initialErr } = await supabase.auth.getSession();
        if (initialErr) throw initialErr;

        let session = initialData?.session || null;

        if (!session) {
          const code = searchParams.get('code');
          const tokenHash = searchParams.get('token_hash');

          if (code) {
            const { data: exchangeData, error: exchangeErr } =
              await supabase.auth.exchangeCodeForSession(code);
            if (exchangeErr) {
              const { data: retryData } = await supabase.auth.getSession();
              if (retryData?.session) {
                session = retryData.session;
              } else {
                throw exchangeErr;
              }
            } else {
              session = exchangeData?.session || null;
            }
          } else if (tokenHash && typeParam) {
            const { data: otpData, error: otpErr } = await supabase.auth.verifyOtp({
              token_hash: tokenHash,
              type: typeParam,
            });
            if (otpErr) throw otpErr;
            session = otpData?.session || null;
          }
        }

        if (!session) {
          const { data: finalData } = await supabase.auth.getSession();
          session = finalData?.session || null;
        }

        if (!active) return;

        if (!session) {
          setStatus('error');
          setErrorDetail(
            'Your sign-in or verification link is incomplete or has expired. Please request a fresh link or sign in again.'
          );
          return;
        }

        setMessage('Syncing your CommuteBuddy profile...');
        await syncAuthSession(session, { isRecovery });

        if (!active) return;
        setStatus('success');
        setMessage(
          isRecovery
            ? 'Verification complete. Redirecting to password reset...'
            : 'Signed in successfully. Redirecting...'
        );

        redirectTimer = setTimeout(() => {
          if (active) {
            navigate(destination, { replace: true });
          }
        }, 350);
      } catch (err) {
        if (!active) return;
        setStatus('error');
        setErrorDetail(
          err?.message || 'Unable to verify your authentication session. Please try signing in again.'
        );
      }
    }

    completeAuthCallback();

    return () => {
      active = false;
      if (redirectTimer) clearTimeout(redirectTimer);
    };
  }, [navigate, searchParams, syncAuthSession]);

  return (
    <div className="min-h-screen flex flex-col bg-[#0B0912] text-[#F5F0FF] cb-ambient-glow">
      <PublicNavbar />

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <GlassPanel strong padding="p-6 sm:p-8" className="w-full max-w-md text-center space-y-5">
          <div className="flex justify-center">
            <Logo size="sm" />
          </div>

          {status === 'processing' && (
            <div role="status" className="space-y-3 py-2">
              <Loader2 className="w-9 h-9 animate-spin text-[#C084FC] mx-auto" aria-hidden="true" />
              <h1 className="font-display text-xl font-bold text-[#F5F0FF]">
                Verifying {BRAND.name} Session
              </h1>
              <p className="text-sm text-[#F5F0FF]/70">{message}</p>
            </div>
          )}

          {status === 'success' && (
            <div role="status" className="space-y-3 py-2">
              <CheckCircle2 className="w-9 h-9 text-[#C084FC] mx-auto" aria-hidden="true" />
              <h1 className="font-display text-xl font-bold text-[#F5F0FF]">Session Ready</h1>
              <p className="text-sm text-[#F5F0FF]/70">{message}</p>
            </div>
          )}

          {status === 'error' && (
            <div role="alert" className="space-y-4 py-1">
              <div className="w-12 h-12 rounded-2xl bg-[#231C33] border border-[#C084FC]/50 text-[#C084FC] flex items-center justify-center mx-auto">
                <AlertCircle className="w-6 h-6" aria-hidden="true" />
              </div>
              <div className="space-y-1.5">
                <h1 className="font-display text-xl font-bold text-[#F5F0FF]">
                  Authentication Could Not Be Completed
                </h1>
                <p className="text-sm text-[#F5F0FF]/75 leading-relaxed">{errorDetail}</p>
              </div>
              <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                <Link
                  to="/login"
                  className="flex-1 inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-xl bg-gradient-to-br from-[#A855F7] to-[#C084FC] text-[#0B0912] text-sm font-bold hover:brightness-110 transition-all"
                >
                  Go to Log In
                </Link>
                <Link
                  to="/"
                  className="flex-1 inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-xl border border-[rgba(168,85,247,0.3)] bg-[#1A1527] text-[#F5F0FF] text-sm font-semibold hover:border-[#C084FC] transition-colors"
                >
                  Back Home
                </Link>
              </div>
            </div>
          )}
        </GlassPanel>
      </main>
    </div>
  );
}
