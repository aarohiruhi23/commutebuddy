import { createContext, useContext, useEffect, useState } from 'react';
import {
  demoNotifications,
  demoSavedRoutes,
  demoUser,
  recentSearches as initialRecentSearches,
} from '../data/demoData';

const AppContext = createContext(null);

const initialFrom = {
  name: 'Salkia',
  lat: 22.6032,
  lng: 88.3471,
};

const initialTo = {
  name: 'Esplanade',
  lat: 22.5649,
  lng: 88.3519,
};

export function AppProvider({ children }) {
  // PHASE 2 INTEGRATION (Supabase Auth): Replace simulated auth state with supabase.auth.onAuthStateChange.
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState(demoUser);

  // Journey search state (in-memory React state only, no localStorage)
  const [journey, setJourney] = useState({
    from: initialFrom,
    to: initialTo,
    timeMode: 'Depart now',
    selectedTime: '08:30',
    allowedModes: ['bus', 'train', 'metro'],
    sortBy: 'fastest',
    selectedJourney: null,
  });

  // Active bus tracking target (passed from Route Details "Track this bus" to BusTrackingPage)
  // PHASE 3 INTEGRATION (Live Bus Tracking): Attach real-time vehicle feed ID & stop ID here.
  const [trackingTarget, setTrackingTarget] = useState({
    busNumber: 'Bus 56',
    boardingStopName: 'Salkia School Road',
    stopId: 'stop_1',
  });

  const [recentSearches, setRecentSearches] = useState(initialRecentSearches);
  const [savedRoutes, setSavedRoutes] = useState(() =>
    demoSavedRoutes.map((item) => ({
      ...item,
      fromLocation:
        item.from === 'Golabari Crossing'
          ? { name: 'Golabari Crossing', lat: 22.5968, lng: 88.3455 }
          : initialFrom,
      toLocation: initialTo,
      journeyData: null,
    }))
  );
  const [notifications, setNotifications] = useState(demoNotifications);

  // Notification alert preferences (UI state for Phase 1; Phase 3: sync with Web Push / FCM)
  const [notificationPrefs, setNotificationPrefs] = useState({
    before15: true,
    before5: true,
    busApproaching: true,
    delayAlerts: true,
    trackingUnavailable: false,
  });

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

  const addRecentSearch = (fromObj, toObj) => {
    const fromName = typeof fromObj === 'string' ? fromObj.trim() : fromObj?.name?.trim();
    const toName = typeof toObj === 'string' ? toObj.trim() : toObj?.name?.trim();
    if (!fromName || !toName) return;
    setRecentSearches((prev) => {
      const filtered = prev.filter(
        (item) =>
          !(
            item.from.toLowerCase() === fromName.toLowerCase() &&
            item.to.toLowerCase() === toName.toLowerCase()
          )
      );
      return [
        {
          id: `rs_${Date.now()}`,
          from: fromName,
          to: toName,
          fromLocation: typeof fromObj === 'object' ? fromObj : null,
          toLocation: typeof toObj === 'object' ? toObj : null,
          label: 'Recent search',
        },
        ...filtered,
      ].slice(0, 5);
    });
  };

  // Saved routes actions (Phase 2 stores full journeyData object)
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

  const triggerBusAlert = (stopName, busNumber = 'Bus 56') => {
    const nextState = !busAlertSet;
    setBusAlertSet(nextState);
    if (nextState) {
      setNotifications((prev) => [
        {
          id: `notif_${Date.now()}`,
          type: 'approaching',
          title: `Arrival alert set for ${busNumber}`,
          message: `You will be notified 5 minutes before ${busNumber} reaches ${stopName} (Demo alert).`,
          timestamp: 'Just now',
          read: false,
          busNumber,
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
        trackingTarget,
        setTrackingTarget,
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
