import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, FileText } from 'lucide-react';
import { PublicNavbar } from '../components/Navbar';
import { Card } from '../components/ui';
import { BRAND } from '../config/brand';

export default function TermsPage() {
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
              <FileText className="w-4 h-4" aria-hidden="true" />
              <span>Terms of Use</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F5F0FF] tracking-tight">
              {BRAND.name} Terms of Service
            </h1>
            <p className="text-xs text-[#F5F0FF]/60">Pilot Edition · Last updated December 2026</p>
          </header>

          <section className="space-y-2 text-sm text-[#F5F0FF]/75 leading-relaxed">
            <h2 className="font-display text-lg font-bold text-[#F5F0FF]">
              1. Transit Information &amp; ETA Estimates
            </h2>
            <p>
              Route suggestions, bus schedules, and real-time estimated arrival times (ETAs) are
              provided for convenience only. Traffic, weather, GPS signal loss, and operator route
              changes can affect actual arrival times. Always allow sensible buffer time for
              important travel.
            </p>
          </section>

          <section className="space-y-2 text-sm text-[#F5F0FF]/75 leading-relaxed">
            <h2 className="font-display text-lg font-bold text-[#F5F0FF]">
              2. Community Reports vs Official GPS
            </h2>
            <p>
              Community updates (delays, crowding, arrivals, road blockages) are contributed by
              verified commuters and are labeled separately from Official GPS telemetry. Do not post
              false reports, personal information, links, phone numbers, or abusive content. Reports
              flagged by multiple commuters are automatically hidden pending review.
            </p>
          </section>

          <section className="space-y-2 text-sm text-[#F5F0FF]/75 leading-relaxed">
            <h2 className="font-display text-lg font-bold text-[#F5F0FF]">
              3. Driver GPS Portal &amp; Road Safety
            </h2>
            <p>
              Authorized drivers using the Driver GPS Sharing console must mount and configure their
              device before starting the trip. Never interact with the application while operating a
              moving vehicle.
            </p>
          </section>

          <section className="space-y-2 text-sm text-[#F5F0FF]/75 leading-relaxed">
            <h2 className="font-display text-lg font-bold text-[#F5F0FF]">
              4. Account Suspension &amp; Contact
            </h2>
            <p>
              We may suspend accounts that abuse voting, spam reports, or attempt unauthorized
              access. Questions can be sent through our{' '}
              <Link to="/contact" className="font-semibold text-[#C084FC] hover:underline">
                Contact &amp; Support page
              </Link>
              .
            </p>
          </section>
        </Card>
      </main>
    </div>
  );
}
