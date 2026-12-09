import { Link, useLocation } from 'react-router-dom';
import { Bus, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { useApp } from '../context/AppContext';
import PWAInstallButton from './PWAInstallButton';

export function PublicNavbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { isAuthenticated } = useApp();

  return (
    <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single clean Brand Wordmark */}
        <Link
          to="/"
          className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-md"
        >
          <span className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
            <Bus className="w-4 h-4" aria-hidden="true" />
          </span>
          <span className="font-display">CommuteBuddy</span>
        </Link>

        {/* Zone 2: 4 single-line navigation links */}
        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300"
        >
          <a
            href="#features"
            className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors whitespace-nowrap shrink-0"
          >
            Features
          </a>
          <a
            href="#how-it-works"
            className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors whitespace-nowrap shrink-0"
          >
            How It Works
          </a>
          <Link
            to="/login"
            className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors whitespace-nowrap shrink-0"
          >
            Log In
          </Link>
          <Link
            to="/register"
            className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors whitespace-nowrap shrink-0"
          >
            Sign Up
          </Link>
        </nav>

        {/* Zone 3: Install prompt + Single primary CTA */}
        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton variant="compact" />
          <Link
            to={isAuthenticated ? '/dashboard' : '/register'}
            className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            {isAuthenticated ? 'Open Dashboard' : 'Get Started'}
          </Link>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="md:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-4 py-3 space-y-1">
          <a
            href="#features"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Features
          </a>
          <a
            href="#how-it-works"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            How It Works
          </a>
          <Link
            to="/login"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Log In
          </Link>
          <Link
            to="/driver"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Driver GPS Mode
          </Link>
          <Link
            to="/register"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2.5 rounded-lg text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 text-center mt-2"
          >
            Get Started
          </Link>
        </div>
      )}
    </header>
  );
}

const pageTitles = {
  '/dashboard': 'Dashboard',
  '/plan': 'Plan Journey',
  '/routes': 'Route Options',
  '/route-details': 'Route Details',
  '/track': 'Live Bus Tracking',
  '/notifications': 'Notifications',
  '/saved': 'Saved Routes',
  '/profile': 'Profile & Settings',
  '/admin': 'Admin Console',
  '/admin/health': 'System Health',
};

export default function Navbar() {
  const location = useLocation();
  const { user, unreadCount, isDemoMode } = useApp();
  const title =
    location.pathname === '/admin/health'
      ? 'System Health'
      : location.pathname.startsWith('/admin')
        ? 'Admin Console'
        : pageTitles[location.pathname] || 'CommuteBuddy';

  return (
    <header className="sticky top-0 z-30 h-14 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <Link
          to="/dashboard"
          className="lg:hidden inline-flex items-center gap-2 text-slate-900 dark:text-white font-display font-bold text-base shrink-0"
        >
          <span className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center">
            <Bus className="w-4 h-4" aria-hidden="true" />
          </span>
        </Link>
        <h1 className="font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-white truncate">
          {title}
        </h1>
      </div>

      <div className="flex items-center gap-3 sm:gap-4 shrink-0">
        {isDemoMode && (
          <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-orange-50 text-orange-700 border border-orange-200 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-800 whitespace-nowrap">
            Demo mode
          </span>
        )}
        <Link
          to="/notifications"
          className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors whitespace-nowrap shrink-0"
        >
          Alerts{unreadCount > 0 ? ` (${unreadCount})` : ''}
        </Link>
        <Link
          to="/profile"
          aria-label="Open user profile"
          className="flex items-center gap-2.5 rounded-xl py-1 px-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          <img
            src={user.avatarUrl}
            alt={user.name}
            referrerPolicy="no-referrer"
            className="w-8 h-8 rounded-full object-cover border border-slate-200 dark:border-slate-700"
          />
          <span className="hidden sm:inline text-sm font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap">
            {user.name}
          </span>
        </Link>
      </div>
    </header>
  );
}
