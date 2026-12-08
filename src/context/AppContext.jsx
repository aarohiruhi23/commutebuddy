import { createContext, useContext, useEffect, useState } from 'react';
import {
  demoNotifications,
  demoRoutes,
  demoSavedRoutes,
  demoUser,
  recentSearches as initialRecentSearches,
} from '../data/demoData';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  // PHASE 2 INTEGRATION (Supabase Auth): Replace simulated auth state with supabase.auth.onAuthStateChange.
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState(demoUser);

  // Journey planner state (in-memory React state only, no localStorage)
  const [journey, setJourney] = useState({
    home: 'Salkia',
    destination: 'Esplanade',
    timeMode: 'Depart now',
    selectedTime: '08:30',
    selectedRouteId: demoRoutes[0].id,
  });

  const [recentSearches, setRecentSearches] = useState(initialRecentSearches);
  const [savedRoutes, setSavedRoutes] = useState(demoSavedRoutes);
  const [notifications, setNotifications] = useState(demoNotifications);

  // Notification alert preferences (UI state for Phase 1; Phase 2: sync with Web Push / FCM)
  const [notificationPrefs, setNotificationPrefs] = useState({
    before15: true,
    before5: true,
    busApproaching: true,
    delayAlerts: true,
    trackingUnavailable: false,
  });

  // Active bus alert toggle on Bus Tracking screen
  const [busAlertSet, setBusAlertSet] = useState(false);

  // User preferences & Dark mode (syncs `.dark` class on <html>, stored in React state only)
  const [preferences, setPreferences] = useState({
    pushPermission: true,
    preferredModes: ['Bus', 'Metro'],
    language: 'English',
    darkMode: false,
  });

  useEffect(() => {
    const root = document.documentElement;
    if (preferences.darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [preferences.darkMode]);

  // Simulated login: any valid-looking email/password succeeds
  // PHASE 2 INTEGRATION (Supabase Auth): Call supabase.auth.signInWithPassword({ email, password }).
  const login = ({ email }) => {
    const cleanEmail = email.trim();
    const inferredName =
      cleanEmail.toLowerCase() === demoUser.email.toLowerCase()
        ? demoUser.name
        : cleanEmail
            .split('@')[0]
            .replace(/[._-]+/g, ' ')
            .replace(/\b\w/g, (c) => c.toUpperCase());

    setUser({
      ...demoUser,
      name: inferredName || demoUser.name,
      email: cleanEmail,
    });
    setIsAuthenticated(true);
  };

  // Simulated registration
  // PHASE 2 INTEGRATION (Supabase Auth): Call supabase.auth.signUp and insert into `profiles` table.
  const register = ({ name, email }) => {
    setUser({
      ...demoUser,
      name: name.trim(),
      email: email.trim(),
    });
    setIsAuthenticated(true);
  };

  const logout = () => {
    setIsAuthenticated(false);
  };

  const updateProfile = (updates) => {
    setUser((prev) => ({ ...prev, ...updates }));
  };

  const updateJourney = (updates) => {
    setJourney((prev) => ({ ...prev, ...updates }));
  };

  const addRecentSearch = (from, to) => {
    const trimmedFrom = from.trim();
    const trimmedTo = to.trim();
    if (!trimmedFrom || !trimmedTo) return;
    setRecentSearches((prev) => {
      const filtered = prev.filter(
        (item) =>
          !(
            item.from.toLowerCase() === trimmedFrom.toLowerCase() &&
            item.to.toLowerCase() === trimmedTo.toLowerCase()
          )
      );
      return [
        {
          id: `rs_${Date.now()}`,
          from: trimmedFrom,
          to: trimmedTo,
          label: 'Recent search',
        },
        ...filtered,
      ].slice(0, 5);
    });
  };

  // Saved routes actions
  // PHASE 2 INTEGRATION (Supabase): Persist mutations to `saved_routes` table.
  const addSavedRoute = (routeData) => {
    const newRoute = {
      id: `saved_${Date.now()}`,
      isDefault: savedRoutes.length === 0,
      ...routeData,
    };
    setSavedRoutes((prev) => [newRoute, ...prev]);
  };

  const deleteSavedRoute = (id) => {
    setSavedRoutes((prev) => {
      const remaining = prev.filter((r) => r.id !== id);
      if (remaining.length > 0 && !remaining.some((r) => r.isDefault)) {
        remaining[0] = { ...remaining[0], isDefault: true };
      }
      return remaining;
    });
  };

  const setDefaultSavedRoute = (id) => {
    setSavedRoutes((prev) =>
      prev.map((route) => ({
        ...route,
        isDefault: route.id === id,
      }))
    );
  };

  // Notifications actions
  const markNotificationRead = (id) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
  };

  const markAllNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const clearAllNotifications = () => {
    setNotifications([]);
  };

  const triggerBusAlert = (stopName) => {
    const nextState = !busAlertSet;
    setBusAlertSet(nextState);
    if (nextState) {
      setNotifications((prev) => [
        {
          id: `notif_${Date.now()}`,
          type: 'approaching',
          title: 'Arrival alert set for Bus 56',
          message: `You will be notified 5 minutes before Bus 56 reaches ${stopName} (Demo alert).`,
          timestamp: 'Just now',
          read: false,
          busNumber: 'Bus 56',
        },
        ...prev,
      ]);
    }
  };

  const toggleNotificationPref = (key) => {
    setNotificationPrefs((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const updatePreferences = (updates) => {
    setPreferences((prev) => ({ ...prev, ...updates }));
  };

  const unreadCount = notifications.filter((n) => !n.read).length;
  const defaultRoute = savedRoutes.find((r) => r.isDefault) || savedRoutes[0] || null;

  return (
    <AppContext.Provider
      value={{
        isAuthenticated,
        user,
        login,
        register,
        logout,
        updateProfile,
        journey,
        updateJourney,
        recentSearches,
        addRecentSearch,
        savedRoutes,
        defaultRoute,
        addSavedRoute,
        deleteSavedRoute,
        setDefaultSavedRoute,
        notifications,
        unreadCount,
        markNotificationRead,
        markAllNotificationsRead,
        clearAllNotifications,
        notificationPrefs,
        toggleNotificationPref,
        busAlertSet,
        triggerBusAlert,
        preferences,
        updatePreferences,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
