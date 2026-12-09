import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  Briefcase,
  Bus,
  Compass,
  GraduationCap,
  Luggage,
  MapPin,
  Repeat,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { PublicNavbar } from '../components/Navbar';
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

export default function LandingPage() {
  const { isAuthenticated } = useApp();
  const [heroImgError, setHeroImgError] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <PublicNavbar />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center">
                <p className="text-sm font-semibold text-blue-600 dark:text-blue-400 tracking-tight">
                  Public Transit Companion · Built for Everyday Riders
                </p>
                <h1 className="mt-3 font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.1] text-balance">
                  Your Journey, Simplified.
                </h1>
                <p className="mt-5 text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                  CommuteBuddy helps daily commuters, office workers, students, shoppers, and
                  travellers find convenient public transport routes, track buses in real time, and
                  get notified before their bus arrives.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3.5">
                  <Link
                    to={isAuthenticated ? '/dashboard' : '/register'}
                    className="min-h-[48px] px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm sm:text-base inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                  >
                    <span>{isAuthenticated ? 'Go to Dashboard' : 'Get Started'}</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                  <Link
                    to="/login"
                    className="min-h-[48px] px-6 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-semibold text-sm sm:text-base inline-flex items-center justify-center transition-colors whitespace-nowrap"
                  >
                    Log In
                  </Link>
                </div>

                <div className="mt-10 pt-6 border-t border-slate-200 dark:border-slate-800 grid grid-cols-3 gap-4 max-w-lg">
                  <div>
                    <p className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                      8 Stops
                    </p>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                      Salkia to Esplanade
                    </p>
                  </div>
                  <div>
                    <p className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                      3 Modes
                    </p>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                      Bus, Rail &amp; Metro
                    </p>
                  </div>
                  <div>
                    <p className="font-display text-xl sm:text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                      Live ETA
                    </p>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                      Arrival alerts
                    </p>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6 flex">
                <div className="relative w-full min-h-[260px] lg:min-h-[400px] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800">
                  {!heroImgError ? (
                    <picture className="block w-full h-full">
                      <source
                        srcSet="/src/assets/images/hero_public_commute.webp"
                        type="image/webp"
                      />
                      <img
                        src="/src/assets/images/hero_public_commute_1796722922281.jpg"
                        alt="Everyday commuters, office workers, students, and travellers along a sunlit city transit corridor as a blue bus approaches"
                        width="1000"
                        height="558"
                        decoding="async"
                        fetchPriority="high"
                        referrerPolicy="no-referrer"
                        onError={() => setHeroImgError(true)}
                        className="w-full h-full object-cover"
                      />
                    </picture>
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-blue-50 to-slate-100 dark:from-slate-800 dark:to-slate-900">
                      <Bus className="w-12 h-12 text-blue-600 mb-3" aria-hidden="true" />
                      <p className="font-display font-bold text-lg text-slate-900 dark:text-white">
                        City Transit Corridor
                      </p>
                      <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                        Salkia to Esplanade · Live Bus 56 Tracking
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section id="features" className="py-14 sm:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
                Everything you need for smoother public transit
              </h2>
              <p className="mt-3 text-base text-slate-600 dark:text-slate-300">
                Clear route choices, live map tracking, and dependable arrival alerts designed for
                everyday city travel.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-6">
              {features.map((feature) => {
                const Icon = feature.icon;
                return (
                  <article
                    key={feature.number}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-7 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-4">
                        <span className="font-mono-tabular text-sm font-semibold text-blue-600 dark:text-blue-400">
                          {feature.number}.
                        </span>
                        <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                          <Icon className="w-5 h-5" aria-hidden="true" />
                        </div>
                      </div>
                      <h3 className="mt-4 font-display text-xl font-bold text-slate-900 dark:text-white">
                        {feature.title}
                      </h3>
                      <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                        {feature.description}
                      </p>
                    </div>
                    <p className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                      {feature.highlight}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Who is it for Section */}
        <section className="py-14 sm:py-18 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                Who is CommuteBuddy for?
              </h2>
              <p className="mt-3 text-base text-slate-600 dark:text-slate-300">
                Whether it is your weekday routine or a weekend errand across town, CommuteBuddy
                keeps every trip predictable.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {audiences.map((person) => {
                const Icon = person.icon;
                return (
                  <article
                    key={person.title}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-6 flex flex-col"
                  >
                    <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <h3 className="mt-4 font-display text-lg font-bold text-slate-900 dark:text-white">
                      {person.title}
                    </h3>
                    <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {person.description}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* How It Works Section */}
        <section
          id="how-it-works"
          className="py-14 sm:py-20 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                How it works
              </h2>
              <p className="mt-3 text-base text-slate-600 dark:text-slate-300">
                Go from guessing bus timings to stepping out at the exact right moment.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
              {steps.map((item) => (
                <div
                  key={item.step}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6"
                >
                  <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                    {item.step}
                  </p>
                  <h3 className="mt-2 font-display text-lg font-bold text-slate-900 dark:text-white">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-12 rounded-2xl bg-blue-600 text-white p-7 sm:p-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
              <div>
                <h3 className="font-display text-xl sm:text-2xl font-bold">
                  Ready to simplify your daily travel?
                </h3>
                <p className="mt-1.5 text-sm sm:text-base text-blue-100">
                  Create an account or try the live demo right away.
                </p>
              </div>
              <Link
                to={isAuthenticated ? '/dashboard' : '/register'}
                className="min-h-[48px] px-6 py-3 rounded-xl bg-white text-blue-700 hover:bg-blue-50 font-semibold text-sm sm:text-base inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                <span>{isAuthenticated ? 'Open Dashboard' : 'Start Free Demo'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-2 font-display font-semibold text-slate-800 dark:text-slate-200">
            <Bus className="w-4 h-4 text-blue-600" aria-hidden="true" />
            <span>CommuteBuddy</span>
            <span aria-hidden="true">·</span>
            <span className="font-normal text-slate-500 dark:text-slate-400">
              Your Journey, Simplified.
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-center sm:justify-end gap-x-5 gap-y-2">
            <a href="#features" className="hover:text-slate-800 dark:hover:text-slate-200">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-slate-800 dark:hover:text-slate-200">
              How It Works
            </a>
            <Link to="/driver" className="hover:text-slate-800 dark:hover:text-slate-200">
              Driver Portal
            </Link>
            <Link to="/privacy" className="hover:text-slate-800 dark:hover:text-slate-200">
              Privacy
            </Link>
            <Link to="/terms" className="hover:text-slate-800 dark:hover:text-slate-200">
              Terms
            </Link>
            <Link to="/contact" className="hover:text-slate-800 dark:hover:text-slate-200">
              Contact
            </Link>
            <span>&copy; 2026 CommuteBuddy</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
