import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  Briefcase,
  Compass,
  GraduationCap,
  Luggage,
  MapPin,
  Radio,
  Repeat,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { PublicNavbar } from '../components/Navbar';
import Logo from '../components/Logo';
import { Badge, Card, GlassPanel } from '../components/ui';
import { BRAND } from '../config/brand';
import { useApp } from '../context/AppContext';

const features = [
  {
    number: '01',
    title: 'Smart Routes',
    description:
      'Compare city buses, suburban trains, and metro lines ranked by travel time, fare, and walking distance.',
    icon: Compass,
    highlight: 'Compare multi-modal routes in seconds',
  },
  {
    number: '02',
    title: 'Live Bus Tracking',
    description:
      'Follow Bus 56 across every stop from Salkia to Esplanade on an interactive map before you step outside.',
    icon: MapPin,
    highlight: 'Stop-by-stop corridor visibility',
  },
  {
    number: '03',
    title: 'Arrival Alerts',
    description:
      'Get timely reminders 15 minutes and 5 minutes before your bus reaches your stop, plus live delay notices.',
    icon: Bell,
    highlight: 'Never miss your ride again',
  },
  {
    number: '04',
    title: 'Community Updates',
    description:
      'Stay informed with commuter-reported road updates, service changes, and peak-hour bus departures.',
    icon: Users,
    highlight: 'Shared reliability across the city',
  },
];

const audiences = [
  {
    title: 'Daily commuters',
    description:
      'Save your go-to morning and evening routes and check next-bus ETAs in one glance.',
    icon: Repeat,
  },
  {
    title: 'Office workers',
    description:
      'Plan reliable arrival times for workdays with instant delay alerts before you leave.',
    icon: Briefcase,
  },
  {
    title: 'Students',
    description: 'Find budget-friendly bus and rail combinations that fit daily class schedules.',
    icon: GraduationCap,
  },
  {
    title: 'Travellers',
    description:
      'Navigate unfamiliar transit stops with clear step-by-step transfer and boarding guides.',
    icon: Luggage,
  },
];

const steps = [
  {
    step: 'Step 1',
    title: 'Enter From & To',
    description:
      'Type any origin and destination, pick when you want to travel, and save your regular journeys.',
  },
  {
    step: 'Step 2',
    title: 'Pick Your Best Route',
    description:
      'Sort options by fastest arrival, lowest fare, or least walking with clear transfer points.',
  },
  {
    step: 'Step 3',
    title: 'Track & Board On Time',
    description:
      'Watch your bus move on the live map and get alerted right as it approaches your stop.',
  },
];

function HeroCorridorArtwork() {
  return (
    <GlassPanel
      strong
      padding="p-5 sm:p-6"
      className="relative w-full overflow-hidden flex flex-col justify-between min-h-[340px] lg:min-h-[430px]"
    >
      {/* Ambient radial light */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[#A855F7]/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-16 w-64 h-64 rounded-full bg-[#C084FC]/15 blur-3xl"
      />

      {/* Top HUD bar */}
      <div className="relative flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#231C33] border border-[rgba(192,132,252,0.35)] text-[#C084FC]">
            <Radio className="w-4 h-4" aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#C084FC]">
              Corridor Telemetry
            </p>
            <p className="text-sm font-bold text-[#F5F0FF]">Bus 56 · Salkia → Esplanade</p>
          </div>
        </div>
        <Badge
          variant="solid"
          icon={
            <span className="relative flex h-2 w-2" aria-hidden="true">
              <span className="cb-beacon-dot absolute inline-flex h-full w-full rounded-full bg-[#0B0912]/45" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#0B0912]" />
            </span>
          }
        >
          Live Preview
        </Badge>
      </div>

      {/* Glowing purple-on-black vector route map */}
      <div className="relative my-5 rounded-2xl bg-[#0B0912] border border-[rgba(168,85,247,0.22)] p-4 overflow-hidden">
        <svg
          viewBox="0 0 460 190"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label="Illustration of a glowing purple transit corridor connecting Salkia, Howrah, and Esplanade"
          className="w-full h-auto block"
        >
          <defs>
            <linearGradient
              id="hero-route-trail"
              x1="28"
              y1="140"
              x2="430"
              y2="48"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#A855F7" stopOpacity="0.4" />
              <stop offset="55%" stopColor="#A855F7" />
              <stop offset="100%" stopColor="#C084FC" />
            </linearGradient>
          </defs>

          {/* Subtle architectural city grid */}
          <g stroke="rgba(168, 85, 247, 0.1)" strokeWidth="1">
            <line x1="0" y1="45" x2="460" y2="45" />
            <line x1="0" y1="95" x2="460" y2="95" />
            <line x1="0" y1="145" x2="460" y2="145" />
            <line x1="90" y1="0" x2="90" y2="190" />
            <line x1="230" y1="0" x2="230" y2="190" />
            <line x1="370" y1="0" x2="370" y2="190" />
          </g>

          {/* Secondary dashed feeder branch */}
          <path
            d="M 48 56 Q 130 62 178 108"
            stroke="rgba(192, 132, 252, 0.35)"
            strokeWidth="2.5"
            strokeDasharray="5 6"
            strokeLinecap="round"
          />

          {/* Main glowing transit trail */}
          <path
            d="M 38 144 C 102 144 128 108 184 108 C 242 108 266 72 326 72 C 368 72 394 52 422 48"
            stroke="rgba(168, 85, 247, 0.25)"
            strokeWidth="11"
            strokeLinecap="round"
          />
          <path
            d="M 38 144 C 102 144 128 108 184 108 C 242 108 266 72 326 72 C 368 72 394 52 422 48"
            stroke="url(#hero-route-trail)"
            strokeWidth="4.5"
            strokeLinecap="round"
          />

          {/* Origin Node */}
          <circle cx="38" cy="144" r="6" fill="#120F1C" stroke="#C084FC" strokeWidth="3" />
          <text x="24" y="170" fill="#F5F0FF" fontSize="11" fontWeight="600">
            Salkia
          </text>

          {/* Transfer Node */}
          <circle cx="184" cy="108" r="6" fill="#120F1C" stroke="#C084FC" strokeWidth="3" />
          <text x="160" y="134" fill="#F5F0FF" fillOpacity="0.82" fontSize="11" fontWeight="500">
            Howrah
          </text>

          {/* Live Bus Beacon */}
          <circle
            cx="296"
            cy="79"
            r="16"
            fill="rgba(168, 85, 247, 0.28)"
            className="cb-beacon-dot"
            style={{ transformOrigin: '296px 79px' }}
          />
          <circle cx="296" cy="79" r="8" fill="#A855F7" stroke="#F5F0FF" strokeWidth="2.5" />
          <rect
            x="258"
            y="42"
            width="76"
            height="22"
            rx="11"
            fill="#231C33"
            stroke="rgba(192,132,252,0.55)"
          />
          <text x="296" y="57" textAnchor="middle" fill="#F5F0FF" fontSize="10.5" fontWeight="700">
            BUS 56 · 4m
          </text>

          {/* Destination Node */}
          <circle cx="422" cy="48" r="6.5" fill="#C084FC" />
          <circle cx="422" cy="48" r="2.5" fill="#0B0912" />
          <text x="372" y="31" fill="#F5F0FF" fontSize="11" fontWeight="600">
            Esplanade
          </text>
        </svg>
      </div>

      {/* Bottom quick cards */}
      <div className="relative grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-[#120F1C] border border-[rgba(168,85,247,0.22)] p-3.5">
          <p className="text-[11px] uppercase tracking-wider text-[#F5F0FF]/60">Next Arrival</p>
          <p className="mt-1 font-mono-tabular text-xl font-bold text-[#F5F0FF]">
            4 <span className="text-xs font-medium text-[#C084FC]">min</span>
          </p>
          <p className="text-xs text-[#F5F0FF]/70 mt-0.5 truncate">Howrah Station Stop</p>
        </div>
        <div className="rounded-xl bg-[#120F1C] border border-[rgba(168,85,247,0.22)] p-3.5">
          <p className="text-[11px] uppercase tracking-wider text-[#F5F0FF]/60">Smart Backup</p>
          <p className="mt-1 font-mono-tabular text-xl font-bold text-[#C084FC]">Rail + Metro</p>
          <p className="text-xs text-[#F5F0FF]/70 mt-0.5 truncate">Ready if delayed</p>
        </div>
      </div>
    </GlassPanel>
  );
}

export default function LandingPage() {
  const { isAuthenticated } = useApp();

  return (
    <div className="min-h-screen flex flex-col bg-[#0B0912] text-[#F5F0FF]">
      <PublicNavbar />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-[rgba(168,85,247,0.18)] cb-ambient-glow">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-22">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              <div className="lg:col-span-6 flex flex-col justify-center">
                <div className="inline-flex items-center gap-2 self-start px-3 py-1.5 rounded-full bg-[#1A1527] border border-[rgba(168,85,247,0.3)] text-xs font-semibold text-[#C084FC]">
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Public Transit Companion · Built for Everyday Riders</span>
                </div>

                <h1 className="mt-5 font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-[#F5F0FF] leading-[1.06] text-balance">
                  Your Journey,{' '}
                  <span className="bg-gradient-to-r from-[#A855F7] to-[#C084FC] bg-clip-text text-transparent">
                    Simplified.
                  </span>
                </h1>

                <p className="mt-5 text-base sm:text-lg text-[#F5F0FF]/78 leading-relaxed max-w-xl">
                  {BRAND.description}
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3.5">
                  <Link
                    to={isAuthenticated ? '/dashboard' : '/register'}
                    className="min-h-[48px] px-6 py-3 rounded-xl bg-gradient-to-br from-[#A855F7] to-[#C084FC] text-[#0B0912] font-bold text-sm sm:text-base inline-flex items-center gap-2 shadow-[0_10px_28px_-6px_rgba(168,85,247,0.6)] hover:brightness-110 transition-all whitespace-nowrap"
                  >
                    <span>{isAuthenticated ? 'Go to Dashboard' : 'Get Started'}</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                  <Link
                    to="/login"
                    className="min-h-[48px] px-6 py-3 rounded-xl border border-[rgba(168,85,247,0.36)] bg-[#1A1527] hover:bg-[#231C33] hover:border-[#C084FC] text-[#F5F0FF] font-semibold text-sm sm:text-base inline-flex items-center justify-center transition-colors whitespace-nowrap"
                  >
                    Log In
                  </Link>
                </div>

                <div className="mt-10 pt-6 border-t border-[rgba(168,85,247,0.18)] grid grid-cols-3 gap-4 max-w-lg">
                  <div>
                    <p className="font-display text-xl sm:text-2xl font-bold text-[#F5F0FF] tabular-nums">
                      8 Stops
                    </p>
                    <p className="text-xs sm:text-sm text-[#F5F0FF]/65">Salkia to Esplanade</p>
                  </div>
                  <div>
                    <p className="font-display text-xl sm:text-2xl font-bold text-[#F5F0FF] tabular-nums">
                      3 Modes
                    </p>
                    <p className="text-xs sm:text-sm text-[#F5F0FF]/65">Bus, Rail &amp; Metro</p>
                  </div>
                  <div>
                    <p className="font-display text-xl sm:text-2xl font-bold text-[#C084FC] tabular-nums">
                      Live ETA
                    </p>
                    <p className="text-xs sm:text-sm text-[#F5F0FF]/65">Arrival alerts</p>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6 flex">
                <HeroCorridorArtwork />
              </div>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section id="features" className="py-16 sm:py-22 bg-[#0B0912]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-widest text-[#C084FC]">
                Capabilities
              </p>
              <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F5F0FF] text-balance">
                Everything you need for smoother public transit
              </h2>
              <p className="mt-3 text-base text-[#F5F0FF]/72">
                Clear route choices, live map tracking, and dependable arrival alerts designed for
                everyday city travel.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-6">
              {features.map((feature) => {
                const Icon = feature.icon;
                return (
                  <Card
                    key={feature.number}
                    as="article"
                    variant="interactive"
                    padding="p-6 sm:p-7"
                    className="flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-4">
                        <span className="font-mono-tabular text-sm font-bold text-[#C084FC]">
                          {feature.number}.
                        </span>
                        <div className="w-11 h-11 rounded-xl bg-[#231C33] border border-[rgba(168,85,247,0.3)] text-[#C084FC] flex items-center justify-center">
                          <Icon className="w-5 h-5" aria-hidden="true" />
                        </div>
                      </div>
                      <h3 className="mt-4 font-display text-xl font-bold text-[#F5F0FF]">
                        {feature.title}
                      </h3>
                      <p className="mt-2 text-sm sm:text-base text-[#F5F0FF]/72 leading-relaxed">
                        {feature.description}
                      </p>
                    </div>
                    <p className="mt-5 pt-4 border-t border-[rgba(168,85,247,0.14)] text-xs font-medium text-[#C084FC]/90">
                      {feature.highlight}
                    </p>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* Who is it for Section */}
        <section className="py-16 sm:py-20 bg-[#120F1C] border-t border-[rgba(168,85,247,0.18)]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-widest text-[#C084FC]">
                Built for Everyone
              </p>
              <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F5F0FF]">
                Who is {BRAND.name} for?
              </h2>
              <p className="mt-3 text-base text-[#F5F0FF]/72">
                Whether it is your weekday routine or a weekend errand across town, {BRAND.name}{' '}
                keeps every trip predictable.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {audiences.map((person) => {
                const Icon = person.icon;
                return (
                  <Card
                    key={person.title}
                    as="article"
                    variant="elevated"
                    padding="p-6"
                    className="flex flex-col"
                  >
                    <div className="w-10 h-10 rounded-xl bg-[#231C33] border border-[rgba(168,85,247,0.3)] text-[#C084FC] flex items-center justify-center">
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <h3 className="mt-4 font-display text-lg font-bold text-[#F5F0FF]">
                      {person.title}
                    </h3>
                    <p className="mt-2 text-sm text-[#F5F0FF]/72 leading-relaxed">
                      {person.description}
                    </p>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* How It Works Section */}
        <section
          id="how-it-works"
          className="py-16 sm:py-20 bg-[#0B0912] border-t border-[rgba(168,85,247,0.18)]"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-widest text-[#C084FC]">
                Three Simple Steps
              </p>
              <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F5F0FF]">
                How it works
              </h2>
              <p className="mt-3 text-base text-[#F5F0FF]/72">
                Go from guessing bus timings to stepping out at the exact right moment.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
              {steps.map((item) => (
                <Card key={item.step} variant="default" padding="p-6">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#C084FC]">
                    {item.step}
                  </p>
                  <h3 className="mt-2 font-display text-lg font-bold text-[#F5F0FF]">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm text-[#F5F0FF]/72 leading-relaxed">
                    {item.description}
                  </p>
                </Card>
              ))}
            </div>

            <div className="mt-12 rounded-3xl bg-gradient-to-br from-[#A855F7] to-[#C084FC] text-[#0B0912] p-7 sm:p-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6 shadow-[0_24px_60px_-16px_rgba(168,85,247,0.55)]">
              <div>
                <h3 className="font-display text-xl sm:text-2xl font-extrabold">
                  Ready to simplify your daily travel?
                </h3>
                <p className="mt-1.5 text-sm sm:text-base text-[#0B0912]/80 font-medium">
                  Create an account or explore the interactive demo right away.
                </p>
              </div>
              <Link
                to={isAuthenticated ? '/dashboard' : '/register'}
                className="min-h-[48px] px-6 py-3 rounded-xl bg-[#0B0912] text-[#F5F0FF] hover:bg-[#1A1527] font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                <span>{isAuthenticated ? 'Open Dashboard' : 'Start Free Demo'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-[#120F1C] border-t border-[rgba(168,85,247,0.18)] py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-[#F5F0FF]/65">
          <div className="flex items-center gap-3">
            <Logo size="sm" />
            <span aria-hidden="true" className="text-[#C084FC]/50">
              ·
            </span>
            <span className="text-[#F5F0FF]/70">{BRAND.tagline}</span>
          </div>
          <div className="flex flex-wrap items-center justify-center sm:justify-end gap-x-5 gap-y-2">
            <a href="#features" className="hover:text-[#C084FC] transition-colors">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-[#C084FC] transition-colors">
              How It Works
            </a>
            <Link to="/driver" className="hover:text-[#C084FC] transition-colors">
              Driver Portal
            </Link>
            <Link to="/privacy" className="hover:text-[#C084FC] transition-colors">
              Privacy
            </Link>
            <Link to="/terms" className="hover:text-[#C084FC] transition-colors">
              Terms
            </Link>
            <Link to="/contact" className="hover:text-[#C084FC] transition-colors">
              Contact
            </Link>
            <span className="text-[#F5F0FF]/55">{BRAND.copyright}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
