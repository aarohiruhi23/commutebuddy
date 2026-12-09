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
import Logo from './Logo';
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
    <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-[#120F1C] border-r border-[rgba(168,85,247,0.18)] z-40">
      <div className="h-16 px-5 flex items-center border-b border-[rgba(168,85,247,0.18)]">
        <Logo size="sm" showTagline />
      </div>

      <nav aria-label="Sidebar Navigation" className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center justify-between px-3.5 py-2.5 min-h-[44px] rounded-xl text-sm font-medium transition-all border ${
                  isActive
                    ? 'bg-[#231C33] text-[#F5F0FF] border-[rgba(192,132,252,0.42)] shadow-[0_0_20px_-8px_rgba(168,85,247,0.65)]'
                    : 'text-[#F5F0FF]/72 border-transparent hover:bg-[#1A1527] hover:text-[#F5F0FF]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-[#C084FC]' : 'text-[#F5F0FF]/60'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.showCount && unreadCount > 0 && (
                    <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-gradient-to-br from-[#A855F7] to-[#C084FC] text-[#0B0912] text-[11px] font-bold font-mono-tabular inline-flex items-center justify-center">
                      {unreadCount}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="p-4 border-t border-[rgba(168,85,247,0.18)] space-y-2.5 bg-[#0B0912]/40">
        <div className="flex items-center gap-3 px-2 py-1">
          <img
            src={user.avatarUrl}
            alt={user.name}
            referrerPolicy="no-referrer"
            className="w-9 h-9 rounded-full object-cover border border-[rgba(192,132,252,0.45)] shrink-0"
          />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#F5F0FF] truncate">{user.name}</p>
            <p className="text-xs text-[#F5F0FF]/60 truncate">{user.homeArea}</p>
          </div>
        </div>
        <PWAInstallButton className="w-full" />
        {onOpenFeedback && (
          <button
            type="button"
            onClick={onOpenFeedback}
            className="w-full min-h-[40px] flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-sm font-medium text-[#F5F0FF]/78 hover:bg-[#1A1527] hover:text-[#C084FC] transition-colors cursor-pointer"
          >
            <MessageSquareHeart className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Send feedback</span>
          </button>
        )}
        <button
          type="button"
          onClick={handleLogout}
          className="w-full min-h-[40px] flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-sm font-medium text-[#F5F0FF]/78 hover:bg-[#1A1527] hover:text-[#C084FC] transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Log Out</span>
        </button>
      </div>
    </aside>
  );
}
