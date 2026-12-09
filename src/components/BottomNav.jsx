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
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-[#120F1C]/95 backdrop-blur-xl border-t border-[rgba(168,85,247,0.22)]"
    >
      <div className="grid grid-cols-5 h-full max-w-lg mx-auto px-1">
        {mobileTabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              className={({ isActive }) =>
                `relative min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
                  isActive ? 'text-[#C084FC]' : 'text-[#F5F0FF]/65 hover:text-[#F5F0FF]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-gradient-to-r from-[#A855F7] to-[#C084FC] shadow-[0_0_10px_#A855F7]"
                    />
                  )}
                  <div
                    className={`relative px-3 py-1 rounded-xl transition-colors ${
                      isActive ? 'bg-[#231C33]' : ''
                    }`}
                  >
                    <Icon className="w-5 h-5" aria-hidden="true" />
                    {tab.showCount && unreadCount > 0 && (
                      <span className="absolute -top-1 right-0 min-w-[16px] h-4 px-1 rounded-full bg-gradient-to-br from-[#A855F7] to-[#C084FC] text-[#0B0912] text-[10px] font-bold flex items-center justify-center font-mono-tabular">
                        {unreadCount}
                      </span>
                    )}
                  </div>
                  <span className="whitespace-nowrap">{tab.label}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
