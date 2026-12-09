import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, ShieldCheck } from 'lucide-react';
import { PublicNavbar } from '../components/Navbar';
import { Card } from '../components/ui';
import { BRAND } from '../config/brand';

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#0B0912] text-[#F5F0FF] cb-ambient-glow">
      <PublicNavbar />

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-10 space-y-6">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#C084FC] hover:text-[#F5F0FF] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to {BRAND.name}</span>
        </Link>

        <div className="bg-[#1A1527] border border-[#C084FC]/50 rounded-2xl p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-[#C084FC] shrink-0 mt-0.5" aria-hidden="true" />
          <p className="text-xs sm:text-sm font-semibold text-[#F5F0FF]">
            Draft — must be reviewed by a qualified legal professional before public launch.
          </p>
        </div>

        <Card as="article" padding="p-6 sm:p-8" className="space-y-6">
          <header className="space-y-2 border-b border-[rgba(168,85,247,0.18)] pb-5">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#C084FC]">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              <span>Privacy &amp; Data Protection</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F5F0FF] tracking-tight">
              {BRAND.name} Privacy Policy
            </h1>
            <p className="text-xs text-[#F5F0FF]/60">
              Effective for Pilot Release · Updated December 2026
            </p>
          </header>

          <section className="space-y-2 text-sm text-[#F5F0FF]/75 leading-relaxed">
            <h2 className="font-display text-lg font-bold text-[#F5F0FF]">
              1. Information We Collect
            </h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <strong className="text-[#F5F0FF]">Account details:</strong> Full name, email
                address, home area, and optional profile avatar provided during sign-up.
              </li>
              <li>
                <strong className="text-[#F5F0FF]">Saved commute preferences:</strong> Saved routes,
                scheduled alert windows, quiet hours, and notification toggles.
              </li>
              <li>
                <strong className="text-[#F5F0FF]">Location data (only when requested):</strong>{' '}
                One-time browser geolocation when you tap &ldquo;Use my current location&rdquo; to
                find nearby stops, or live GPS broadcasts from authenticated drivers while actively
                sharing a bus trip.
              </li>
              <li>
                <strong className="text-[#F5F0FF]">Community reports &amp; pilot feedback:</strong>{' '}
                Timestamped transit updates, votes, flags, and optional ETA/notification ratings you
                submit.
              </li>
              <li>
                <strong className="text-[#F5F0FF]">Web Push subscription tokens:</strong> Browser
                push endpoint and encryption keys only when you explicitly enable arrival
                notifications.
              </li>
            </ul>
          </section>

          <section className="space-y-2 text-sm text-[#F5F0FF]/75 leading-relaxed">
            <h2 className="font-display text-lg font-bold text-[#F5F0FF]">
              2. Storage, Cookies &amp; Analytics Notice
            </h2>
            <p>
              {BRAND.name} does <strong className="text-[#F5F0FF]">not</strong> use advertising
              trackers, third-party tracking cookies, or{' '}
              <code className="font-mono-tabular text-xs bg-[#231C33] px-1.5 py-0.5 rounded text-[#C084FC]">
                localStorage
              </code>{' '}
              for behavioral profiling. Active session state stays in browser memory and
              authenticated Supabase requests. Optional error diagnostics strip emails, tokens, and
              exact GPS coordinates before reporting.
            </p>
          </section>

          <section className="space-y-2 text-sm text-[#F5F0FF]/75 leading-relaxed">
            <h2 className="font-display text-lg font-bold text-[#F5F0FF]">
              3. Data Retention Schedule
            </h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <strong className="text-[#F5F0FF]">Community reports:</strong> Automatically expire
                from active public feeds after{' '}
                <strong className="text-[#F5F0FF]">45 minutes</strong> and are pruned by scheduled
                cleanup jobs.
              </li>
              <li>
                <strong className="text-[#F5F0FF]">Historical bus GPS bread-crumbs:</strong>{' '}
                Retained for up to <strong className="text-[#F5F0FF]">7 days</strong> for route ETA
                diagnostics and pruned automatically.
              </li>
              <li>
                <strong className="text-[#F5F0FF]">Notification delivery logs:</strong>{' '}
                Deduplication records older than <strong className="text-[#F5F0FF]">30 days</strong>{' '}
                are purged automatically.
              </li>
              <li>
                <strong className="text-[#F5F0FF]">Account records:</strong> Kept until you delete
                your account.
              </li>
            </ul>
          </section>

          <section className="space-y-2 text-sm text-[#F5F0FF]/75 leading-relaxed">
            <h2 className="font-display text-lg font-bold text-[#F5F0FF]">
              4. Your Rights: Export &amp; Deletion
            </h2>
            <p>
              You can download a JSON copy of your profile, saved routes, notifications, and
              reports, or permanently delete your account and associated records anytime from{' '}
              <Link to="/profile" className="font-semibold text-[#C084FC] hover:underline">
                Profile &amp; Settings
              </Link>
              , or by reaching out via our{' '}
              <Link to="/contact" className="font-semibold text-[#C084FC] hover:underline">
                Contact page
              </Link>
              .
            </p>
          </section>
        </Card>
      </main>
    </div>
  );
}
