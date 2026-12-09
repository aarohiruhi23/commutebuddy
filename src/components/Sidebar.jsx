import { NavLink, useNavigate } from 'react-router-dom';
import {
  Bell,
  Bookmark,
  Bus,
  Compass,
  LayoutDashboard,
  LogOut,
  MapPin,
  MessageSquareHeart,
  Radio,
  ShieldAlert,
  User,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import PWAInstallButton from './PWAInstallButton';

const baseNavItems = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/plan', label: 'Find Route', icon: Compass },
  { to: '/routes', label: 'Route Options', icon: MapPin },
  { to: '/track', label: 'Live Bus Map', icon: Bus },
  { to: '/saved', label: 'Saved Routes', icon: Bookmark },
  { to: '/notifications', label: 'Notifications', icon: Bell, showCount: true },
  { to: '/profile', label: 'Profile & Settings', icon: User },
  { to: '/driver', label: 'Driver GPS Mode', icon: Radio },
];

export default function Sidebar({ onOpenFeedback }) {
  const { user, userRole, unreadCount, logout } = useApp();
  const navigate = useNavigate();

  const navItems =
    userRole === 'admin'
      ? [...baseNavItems, { to: '/admin', label: 'Admin Console', icon: ShieldAlert }]
      : baseNavItems;

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 z-40">
      <div className="h-16 px-6 flex items-center gap-2.5 border-b border-slate-200 dark:border-slate-800">
        <span className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
          <Bus className="w-4 h-4" aria-hidden="true" />
        </span>
        <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">
          CommuteBuddy
        </span>
      </div>

      <nav aria-label="Sidebar Navigation" className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                }`
              }
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </span>
              {item.showCount && unreadCount > 0 && (
                <span className="text-xs font-mono-tabular text-blue-600 dark:text-blue-400 font-semibold">
                  {unreadCount}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex items-center gap-3 px-2">
          <img
            src={user.avatarUrl}
            alt={user.name}
            referrerPolicy="no-referrer"
            className="w-9 h-9 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
          />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
              {user.name}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{user.homeArea}</p>
          </div>
        </div>
        <PWAInstallButton className="w-full" />
        {onOpenFeedback && (
          <button
            type="button"
            onClick={onOpenFeedback}
            className="w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
          >
            <MessageSquareHeart className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Send feedback</span>
          </button>
        )}
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-red-600 dark:hover:text-red-400 transition-colors"
        >
          <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Log Out</span>
        </button>
      </div>
    </aside>
  );
}
