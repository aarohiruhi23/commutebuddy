import { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  bus56Stops,
  demoNotifications,
  demoSavedRoutes,
  demoUser,
  recentSearches as initialRecentSearches,
} from '../data/demoData';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';
import {
  createTrackedTripDb,
  deleteTrackedTripDb,
  fetchUserNotificationData,
  formatNotificationRow,
  markAllNotificationsReadDb,
  markNotificationReadDb,
  saveNotificationPreferencesDb,
  updateTrackedTripDb,
} from '../services/notificationService';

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

const demoTrackedTrips = [
  {
    id: 'trip_demo_1',
    busId: '56000000-0000-4000-8000-000000000056',
    stopId: 'stop_1',
    busNumber: 'Bus 56',
    stopName: 'Salkia School Road',
    activeDays: [1, 2, 3, 4, 5],
    windowStart: '07:30',
    windowEnd: '09:30',
    isActive: true,
  },
];

const demoBusOptions = [
  {
    id: '56000000-0000-4000-8000-000000000056',
    bus_number: 'Bus 56',
    operator: 'WBTC / Howrah–Esplanade Line',
  },
];

const demoStopOptions = bus56Stops.map((s) => ({
  id: s.id,
  name: s.name,
  latitude: s.coords[0],
  longitude: s.coords[1],
}));

export function AppProvider({ children }) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState(demoUser);

  // Supabase Auth session (used for Phase 4 RLS-protected notifications & push subscriptions when configured)
  const [supabaseSession, setSupabaseSession] = useState(null);
  const [dbBuses, setDbBuses] = useState(demoBusOptions);
  const [dbStops, setDbStops] = useState(demoStopOptions);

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
  const [trackedTrips, setTrackedTrips] = useState(demoTrackedTrips);
  const [quietHours, setQuietHours] = useState({ start: '', end: '' });
  const [notificationPrefs, setNotificationPrefs] = useState({
    before15: true,
    before5: true,
    busApproaching: true,
    delayAlerts: true,
    trackingUnavailable: true,
  });

  const [busAlertSet, setBusAlertSet] = useState(false);

  // User preferences & Dark mode (syncs `.dark` class on <html>, stored in React state only)
  const [preferences, setPreferences] = useState({
    pushPermission: false,
    preferredModes: ['Bus', 'Metro'],
    language: 'English',
    darkMode: false,
  });

  const notifChannelRef = useRef(null);

  useEffect(() => {
    const root = document.documentElement;
    if (preferences.darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [preferences.darkMode]);

  // Listen to Supabase Auth session when configured
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return undefined;

    supabase.auth.getSession().then(({ data }) => {
      setSupabaseSession(data?.session || null);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSupabaseSession(nextSession || null);
    });

    return () => {
      listener?.subscription?.unsubscribe();
    };
  }, []);

  // Load notifications, preferences, tracked_trips & subscribe to Realtime `notifications`
  useEffect(() => {
    const supaUserId = supabaseSession?.user?.id;
    if (!isSupabaseConfigured || !supabase || !supaUserId) {
      return undefined;
    }

    let active = true;

    async function hydrateFromSupabase() {
      try {
        const data = await fetchUserNotificationData(supaUserId);
        if (!active || !data) return;

        if (data.notifications) setNotifications(data.notifications);
        if (data.preferencesData) {
          setNotificationPrefs(data.preferencesData.prefs);
          setQuietHours(data.preferencesData.quietHours);
        }
        if (data.trackedTrips) setTrackedTrips(data.trackedTrips);
        if (data.buses?.length) setDbBuses(data.buses);
        if (data.stops?.length) setDbStops(data.stops);
      } catch {
        // Keep demo fallback cleanly if tables are not yet migrated
      }
    }

    hydrateFromSupabase();

    if (notifChannelRef.current) {
      supabase.removeChannel(notifChannelRef.current);
      notifChannelRef.current = null;
    }

    const channel = supabase
      .channel(`user-notifications-${supaUserId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${supaUserId}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT' && payload.new) {
            const formatted = formatNotificationRow(payload.new);
            setNotifications((prev) => {
              if (prev.some((n) => n.id === formatted.id)) return prev;
              return [formatted, ...prev];
            });
          } else if (payload.eventType === 'UPDATE' && payload.new) {
            setNotifications((prev) =>
              prev.map((n) =>
                n.id === payload.new.id ? { ...n, read: Boolean(payload.new.is_read) } : n
              )
            );
          }
        }
      )
      .subscribe();

    notifChannelRef.current = channel;

    return () => {
      active = false;
      if (notifChannelRef.current && supabase) {
        supabase.removeChannel(notifChannelRef.current);
        notifChannelRef.current = null;
      }
    };
  }, [supabaseSession?.user?.id]);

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

  const markNotificationRead = async (id) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
    const supaUserId = supabaseSession?.user?.id;
    if (supaUserId) {
      try {
        await markNotificationReadDb(supaUserId, id);
      } catch {
        // Non-blocking
      }
    }
  };

  const markAllNotificationsRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    const supaUserId = supabaseSession?.user?.id;
    if (supaUserId) {
      try {
        await markAllNotificationsReadDb(supaUserId);
      } catch {
        // Non-blocking
      }
    }
  };

  const clearAllNotifications = () => {
    setNotifications([]);
  };

  const addLocalNotification = (notif) => {
    setNotifications((prev) => [
      {
        id: `notif_${Date.now()}`,
        timestamp: 'Just now',
        read: false,
        busNumber: 'Bus 56',
        ...notif,
      },
      ...prev,
    ]);
  };

  const triggerBusAlert = async (stopName, busNumber = 'Bus 56') => {
    const nextState = !busAlertSet;
    setBusAlertSet(nextState);
    if (nextState) {
      addLocalNotification({
        type: 'minutes_5',
        title: `Arrival alert set for ${busNumber}`,
        message: `You will be notified 5 minutes before ${busNumber} reaches ${stopName}.`,
        busNumber,
        stopName,
      });
    }
  };

  const toggleNotificationPref = async (key) => {
    const nextPrefs = {
      ...notificationPrefs,
      [key]: !notificationPrefs[key],
    };
    setNotificationPrefs(nextPrefs);

    const supaUserId = supabaseSession?.user?.id;
    if (supaUserId) {
      try {
        await saveNotificationPreferencesDb(supaUserId, nextPrefs, quietHours);
      } catch {
        // Keep optimistic UI state
      }
    }
  };

  const updateQuietHours = async (nextQuiet) => {
    setQuietHours(nextQuiet);
    const supaUserId = supabaseSession?.user?.id;
    if (supaUserId) {
      try {
        await saveNotificationPreferencesDb(supaUserId, notificationPrefs, nextQuiet);
      } catch {
        // Keep optimistic UI state
      }
    }
  };

  const addTrackedTrip = async (tripInput) => {
    const supaUserId = supabaseSession?.user?.id;
    if (supaUserId) {
      const created = await createTrackedTripDb(supaUserId, tripInput);
      if (created) {
        setTrackedTrips((prev) => [created, ...prev]);
        return created;
      }
    }

    const demoCreated = {
      id: `trip_${Date.now()}`,
      isActive: true,
      ...tripInput,
    };
    setTrackedTrips((prev) => [demoCreated, ...prev]);
    return demoCreated;
  };

  const toggleTrackedTrip = async (tripId) => {
    const target = trackedTrips.find((t) => t.id === tripId);
    if (!target) return;
    const nextActive = !target.isActive;
    setTrackedTrips((prev) =>
      prev.map((t) => (t.id === tripId ? { ...t, isActive: nextActive } : t))
    );
    const supaUserId = supabaseSession?.user?.id;
    if (supaUserId) {
      try {
        await updateTrackedTripDb(supaUserId, tripId, { is_active: nextActive });
      } catch {
        // Keep optimistic state
      }
    }
  };

  const removeTrackedTrip = async (tripId) => {
    setTrackedTrips((prev) => prev.filter((t) => t.id !== tripId));
    const supaUserId = supabaseSession?.user?.id;
    if (supaUserId) {
      try {
        await deleteTrackedTripDb(supaUserId, tripId);
      } catch {
        // Keep optimistic state
      }
    }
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
        supabaseSession,
        dbBuses,
        dbStops,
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
        addLocalNotification,
        notificationPrefs,
        toggleNotificationPref,
        quietHours,
        updateQuietHours,
        trackedTrips,
        addTrackedTrip,
        toggleTrackedTrip,
        removeTrackedTrip,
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
