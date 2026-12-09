import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, FileText } from 'lucide-react';
import { PublicNavbar } from '../components/Navbar';

export default function TermsPage() {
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
              <FileText className="w-4 h-4" aria-hidden="true" />
              <span>Terms of Use</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
              CommuteBuddy Terms of Service
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Pilot Edition · Last updated December 2026
            </p>
          </header>

          <section className="space-y-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              1. Transit Information &amp; ETA Estimates
            </h2>
            <p>
              Route suggestions, bus schedules, and real-time estimated arrival times (ETAs) are
              provided for convenience only. Traffic, weather, GPS signal loss, and operator route
              changes can affect actual arrival times. Always allow sensible buffer time for
              important travel.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              2. Community Reports vs Official GPS
            </h2>
            <p>
              Community updates (delays, crowding, arrivals, road blockages) are contributed by
              verified commuters and are labeled separately from Official GPS telemetry. Do not post
              false reports, personal information, links, phone numbers, or abusive content. Reports
              flagged by multiple commuters are automatically hidden pending review.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              3. Driver GPS Portal &amp; Road Safety
            </h2>
            <p>
              Authorized drivers using the Driver GPS Sharing console must mount and configure their
              device before starting the trip. Never interact with the application while operating a
              moving vehicle.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              4. Account Suspension &amp; Contact
            </h2>
            <p>
              We may suspend accounts that abuse voting, spam reports, or attempt unauthorized
              access. Questions can be sent through our{' '}
              <Link
                to="/contact"
                className="font-semibold text-blue-600 dark:text-blue-400 hover:underline"
              >
                Contact &amp; Support page
              </Link>
              .
            </p>
          </section>
        </article>
      </main>
    </div>
  );
}
