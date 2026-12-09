import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, ShieldCheck } from 'lucide-react';
import { PublicNavbar } from '../components/Navbar';

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <PublicNavbar />

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-10 space-y-6">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to CommuteBuddy</span>
        </Link>

        <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-2xl p-4 flex items-start gap-3">
          <AlertTriangle
            className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <p className="text-xs sm:text-sm font-semibold text-amber-900 dark:text-amber-200">
            Draft — must be reviewed by a qualified legal professional before public launch.
          </p>
        </div>

        <article className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
          <header className="space-y-2 border-b border-slate-100 dark:border-slate-800 pb-5">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-blue-600 dark:text-blue-400">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              <span>Privacy &amp; Data Protection</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
              CommuteBuddy Privacy Policy
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Effective for Pilot Release · Updated December 2026
            </p>
          </header>

          <section className="space-y-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              1. Information We Collect
            </h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <strong>Account details:</strong> Full name, email address, home area, and optional
                profile avatar provided during sign-up.
              </li>
              <li>
                <strong>Saved commute preferences:</strong> Saved routes, scheduled alert windows,
                quiet hours, and notification toggles.
              </li>
              <li>
                <strong>Location data (only when requested):</strong> One-time browser geolocation
                when you tap &ldquo;Use my current location&rdquo; to find nearby stops, or live GPS
                broadcasts from authenticated drivers while actively sharing a bus trip.
              </li>
              <li>
                <strong>Community reports &amp; pilot feedback:</strong> Timestamped transit
                updates, votes, flags, and optional ETA/notification ratings you submit.
              </li>
              <li>
                <strong>Web Push subscription tokens:</strong> Browser push endpoint and encryption
                keys only when you explicitly enable arrival notifications.
              </li>
            </ul>
          </section>

          <section className="space-y-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              2. Storage, Cookies &amp; Analytics Notice
            </h2>
            <p>
              CommuteBuddy does <strong>not</strong> use advertising trackers, third-party tracking
              cookies, or <code className="font-mono-tabular text-xs">localStorage</code> for
              behavioral profiling. Active session state stays in browser memory and authenticated
              Supabase requests. Optional error diagnostics strip emails, tokens, and exact GPS
              coordinates before reporting.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              3. Data Retention Schedule
            </h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <strong>Community reports:</strong> Automatically expire from active public feeds
                after <strong>45 minutes</strong> and are pruned by scheduled cleanup jobs.
              </li>
              <li>
                <strong>Historical bus GPS bread-crumbs:</strong> Retained for up to{' '}
                <strong>7 days</strong> for route ETA diagnostics and pruned automatically.
              </li>
              <li>
                <strong>Notification delivery logs:</strong> Deduplication records older than{' '}
                <strong>30 days</strong> are purged automatically.
              </li>
              <li>
                <strong>Account records:</strong> Kept until you delete your account.
              </li>
            </ul>
          </section>

          <section className="space-y-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              4. Your Rights: Export &amp; Deletion
            </h2>
            <p>
              You can download a JSON copy of your profile, saved routes, notifications, and
              reports, or permanently delete your account and associated records anytime from{' '}
              <Link
                to="/profile"
                className="font-semibold text-blue-600 dark:text-blue-400 hover:underline"
              >
                Profile &amp; Settings
              </Link>
              , or by reaching out via our{' '}
              <Link
                to="/contact"
                className="font-semibold text-blue-600 dark:text-blue-400 hover:underline"
              >
                Contact page
              </Link>
              .
            </p>
          </section>
        </article>
      </main>
    </div>
  );
}
