import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, LifeBuoy, Mail, MessageSquareHeart, ShieldCheck } from 'lucide-react';
import FeedbackModal from '../components/FeedbackModal';
import { PublicNavbar } from '../components/Navbar';
import { Button, Card } from '../components/ui';
import { BRAND } from '../config/brand';

export default function ContactPage() {
  const [feedbackOpen, setFeedbackOpen] = useState(false);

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

        <Card as="section" padding="p-6 sm:p-8" className="space-y-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#C084FC]">
              <LifeBuoy className="w-4 h-4" aria-hidden="true" />
              <span>Support &amp; Pilot Team</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F5F0FF] tracking-tight">
              Contact {BRAND.name}
            </h1>
            <p className="text-sm text-[#F5F0FF]/75 leading-relaxed">
              Need help with your account, spotted a stop coordinate that looks off, or want to
              share pilot feedback? Reach us using the channels below.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-xl border border-[rgba(168,85,247,0.24)] bg-[#1A1527]/70 p-5 space-y-2">
              <div className="flex items-center gap-2 text-[#C084FC] font-semibold text-sm">
                <Mail className="w-4 h-4" aria-hidden="true" />
                <span>General Support &amp; Transit Corrections</span>
              </div>
              <p className="text-xs text-[#F5F0FF]/70">
                For stop fixes, driver onboarding, or bug reports:
              </p>
              <a
                href={`mailto:${BRAND.supportEmail}`}
                className="inline-block text-sm font-mono-tabular font-semibold text-[#C084FC] hover:underline"
              >
                {BRAND.supportEmail}
              </a>
            </div>

            <div className="rounded-xl border border-[rgba(168,85,247,0.24)] bg-[#1A1527]/70 p-5 space-y-2">
              <div className="flex items-center gap-2 text-[#C084FC] font-semibold text-sm">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                <span>Privacy &amp; Data Requests</span>
              </div>
              <p className="text-xs text-[#F5F0FF]/70">
                Export or delete your data from Profile, or email:
              </p>
              <a
                href={`mailto:${BRAND.privacyEmail}`}
                className="inline-block text-sm font-mono-tabular font-semibold text-[#C084FC] hover:underline"
              >
                {BRAND.privacyEmail}
              </a>
            </div>
          </div>

          <div className="rounded-xl bg-[#231C33] border border-[rgba(192,132,252,0.34)] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_0_24px_-10px_rgba(168,85,247,0.45)]">
            <div>
              <h2 className="font-display text-base font-bold text-[#F5F0FF]">
                Joining the {BRAND.name} Pilot?
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-[#F5F0FF]/75">
                Rate ETA accuracy and notification usefulness directly from the app.
              </p>
            </div>
            <Button
              type="button"
              variant="primary"
              onClick={() => setFeedbackOpen(true)}
              leftIcon={<MessageSquareHeart className="w-4 h-4" aria-hidden="true" />}
              className="whitespace-nowrap shrink-0"
            >
              Send feedback
            </Button>
          </div>
        </Card>
      </main>

      <FeedbackModal isOpen={feedbackOpen} onClose={() => setFeedbackOpen(false)} />
    </div>
  );
}
