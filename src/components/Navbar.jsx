import { Link, useLocation } from 'react-router-dom';
import { Bell, Menu, Radio, X } from 'lucide-react';
import { useState } from 'react';
import { BRAND } from '../config/brand';
import { useApp } from '../context/AppContext';
import Logo from './Logo';
import PWAInstallButton from './PWAInstallButton';
import { Badge } from './ui';

export function PublicNavbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { isAuthenticated } = useApp();

  return (
    <header className="sticky top-0 z-40 bg-[#0B0912]/90 backdrop-blur-xl border-b border-[rgba(168,85,247,0.18)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
        <Link
          to="/"
          className="inline-flex items-center whitespace-nowrap shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C084FC]"
        >
          <Logo size="sm" />
        </Link>

        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#F5F0FF]/78"
        >
          <a
            href="#features"
            className="hover:text-[#C084FC] transition-colors whitespace-nowrap shrink-0"
          >
            Features
          </a>
          <a
            href="#how-it-works"
            className="hover:text-[#C084FC] transition-colors whitespace-nowrap shrink-0"
          >
            How It Works
          </a>
          <Link
            to="/login"
            className="hover:text-[#C084FC] transition-colors whitespace-nowrap shrink-0"
          >
            Log In
          </Link>
          <Link
            to="/register"
            className="hover:text-[#C084FC] transition-colors whitespace-nowrap shrink-0"
          >
            Sign Up
          </Link>
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          <PWAInstallButton variant="compact" />
          <Link
            to={isAuthenticated ? '/dashboard' : '/register'}
            className="hidden sm:inline-flex items-center justify-center min-h-[40px] px-4 py-2 text-sm font-bold text-[#0B0912] bg-gradient-to-br from-[#A855F7] to-[#C084FC] hover:brightness-110 rounded-xl transition-all whitespace-nowrap shrink-0 shadow-[0_6px_20px_-6px_rgba(168,85,247,0.6)]"
          >
            {isAuthenticated ? 'Open Dashboard' : 'Get Started'}
          </Link>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="md:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#F5F0FF] bg-[#1A1527] border border-[rgba(168,85,247,0.22)] hover:bg-[#231C33] transition-colors cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="md:hidden border-t border-[rgba(168,85,247,0.18)] bg-[#120F1C] px-4 py-3 space-y-1">
          <a
            href="#features"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3.5 py-2.5 rounded-xl text-sm font-medium text-[#F5F0FF]/85 hover:bg-[#1A1527] hover:text-[#C084FC]"
          >
            Features
          </a>
          <a
            href="#how-it-works"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3.5 py-2.5 rounded-xl text-sm font-medium text-[#F5F0FF]/85 hover:bg-[#1A1527] hover:text-[#C084FC]"
          >
            How It Works
          </a>
          <Link
            to="/login"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3.5 py-2.5 rounded-xl text-sm font-medium text-[#F5F0FF]/85 hover:bg-[#1A1527] hover:text-[#C084FC]"
          >
            Log In
          </Link>
          <Link
            to="/driver"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3.5 py-2.5 rounded-xl text-sm font-medium text-[#F5F0FF]/85 hover:bg-[#1A1527] hover:text-[#C084FC]"
          >
            Driver GPS Mode
          </Link>
          <Link
            to={isAuthenticated ? '/dashboard' : '/register'}
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3.5 py-3 rounded-xl text-sm font-bold text-[#0B0912] bg-gradient-to-br from-[#A855F7] to-[#C084FC] text-center mt-2"
          >
            {isAuthenticated ? 'Open Dashboard' : 'Get Started'}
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
        : pageTitles[location.pathname] || BRAND.name;

  return (
    <header className="sticky top-0 z-30 h-16 bg-[#0B0912]/90 backdrop-blur-xl border-b border-[rgba(168,85,247,0.18)] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <Link
          to="/dashboard"
          aria-label={`${BRAND.name} Dashboard`}
          className="lg:hidden inline-flex items-center shrink-0"
        >
          <Logo size="sm" variant="icon-only" />
        </Link>
        <div className="min-w-0">
          <h1 className="font-display text-base sm:text-lg font-bold text-[#F5F0FF] truncate">
            {title}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-2.5 sm:gap-3.5 shrink-0">
        {isDemoMode && (
          <Badge
            variant="outline"
            icon={<Radio className="w-3 h-3" aria-hidden="true" />}
            className="hidden sm:inline-flex whitespace-nowrap"
          >
            Demo mode
          </Badge>
        )}
        <Link
          to="/notifications"
          className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#1A1527] border border-[rgba(168,85,247,0.22)] hover:border-[#C084FC]/60 text-xs sm:text-sm font-semibold text-[#F5F0FF]/90 hover:text-[#C084FC] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
        >
          <Bell className="w-3.5 h-3.5 text-[#C084FC]" aria-hidden="true" />
          <span>Alerts{unreadCount > 0 ? ` (${unreadCount})` : ''}</span>
        </Link>
        <Link
          to="/profile"
          aria-label="Open user profile"
          className="flex items-center gap-2.5 rounded-xl py-1 px-1.5 hover:bg-[#1A1527] border border-transparent hover:border-[rgba(168,85,247,0.24)] transition-colors"
        >
          <img
            src={user.avatarUrl}
            alt={user.name}
            referrerPolicy="no-referrer"
            className="w-8 h-8 rounded-full object-cover border border-[rgba(192,132,252,0.45)]"
          />
          <span className="hidden sm:inline text-sm font-medium text-[#F5F0FF] whitespace-nowrap">
            {user.name}
          </span>
        </Link>
      </div>
    </header>
  );
}
