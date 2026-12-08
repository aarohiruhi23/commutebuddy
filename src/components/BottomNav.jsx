import { NavLink } from 'react-router-dom';
import { Bell, Bus, Compass, LayoutDashboard, User } from 'lucide-react';
import { useApp } from '../context/AppContext';

const mobileTabs = [
  { to: '/dashboard', label: 'Home', icon: LayoutDashboard },
  { to: '/plan', label: 'Routes', icon: Compass },
  { to: '/track', label: 'Track', icon: Bus },
  { to: '/notifications', label: 'Alerts', icon: Bell, showCount: true },
  { to: '/profile', label: 'Profile', icon: User },
];

export default function BottomNav() {
  const { unreadCount } = useApp();

  return (
    <nav
      aria-label="Mobile Bottom Navigation"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800"
    >
      <div className="grid grid-cols-5 h-full max-w-lg mx-auto">
        {mobileTabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              className={({ isActive }) =>
                `relative min-h-[44px] flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                  isActive
                    ? 'text-blue-600 dark:text-blue-400'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`
              }
            >
              <div className="relative">
                <Icon className="w-5 h-5" aria-hidden="true" />
                {tab.showCount && unreadCount > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-blue-600 text-white text-[10px] font-semibold flex items-center justify-center font-mono-tabular">
                    {unreadCount}
                  </span>
                )}
              </div>
              <span className="whitespace-nowrap">{tab.label}</span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
