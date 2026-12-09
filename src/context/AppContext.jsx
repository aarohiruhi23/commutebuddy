import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  bus56Stops,
  demoNotifications,
  demoSavedRoutes,
  demoUser,
  recentSearches as initialRecentSearches,
} from '../data/demoData';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';
import {
  createSavedRouteDb,
  deleteSavedRouteDb,
  ensureUserProfile,
  fetchSavedRoutesDb,
  fetchUserProfile,
  setDefaultSavedRouteDb,
  updateUserProfileDb,
  uploadAvatarDb,
} from '../services/accountService';
import {
  createCommunityReportDb,
  deleteCommunityReportDb,
  fetchCommunityData,
  flagReportDb,
  formatTrustLevel,
  isWithinEditWindow,
  updateCommunityReportDb,
  voteOnReportDb,
} from '../services/communityService';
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

function buildInitialDemoSavedRoutes() {
  return demoSavedRoutes.map((item) => ({
    ...item,
    fromLocation:
      item.from === 'Golabari Crossing'
        ? { name: 'Golabari Crossing', lat: 22.5968, lng: 88.3455 }
        : initialFrom,
    toLocation: initialTo,
    journeyData: null,
  }));
}

function buildDemoCommunityReports() {
  const now = Date.now();
  return [
    {
      id: 'rep_demo_1',
      userId: 'usr_commuter_ravi',
      busId: '56000000-0000-4000-8000-000000000056',
      stopId: 'stop_5',
      busNumber: 'Bus 56',
      stopName: 'Howrah Bridge (Rabindra Setu)',
      reportType: 'bus_delayed',
      crowdLevel: null,
      note: 'Slow-moving traffic on Rabindra Setu approach lanes, ~6 min delay.',
      createdAt: new Date(now - 6 * 60 * 1000).toISOString(),
      expiresAt: new Date(now + 39 * 60 * 1000).toISOString(),
      status: 'active',
      confirmCount: 4,
      disputeCount: 0,
      reporterScore: 14,
      reporterTrustLevel: 'Trusted',
      source: 'community',
      flagCount: 0,
    },
    {
      id: 'rep_demo_2',
      userId: 'usr_commuter_meera',
      busId: '56000000-0000-4000-8000-000000000056',
      stopId: 'stop_2',
      busNumber: 'Bus 56',
      stopName: 'Golabari Crossing',
      reportType: 'overcrowded',
      crowdLevel: 'standing_room',
      note: 'Morning office rush — standing room available near rear door.',
      createdAt: new Date(now - 14 * 60 * 1000).toISOString(),
      expiresAt: new Date(now + 31 * 60 * 1000).toISOString(),
      status: 'active',
      confirmCount: 2,
      disputeCount: 0,
      reporterScore: 5,
      reporterTrustLevel: 'Regular',
      source: 'community',
      flagCount: 0,
    },
    {
      id: 'rep_demo_3',
      userId: 'usr_commuter_new',
      busId: '56000000-0000-4000-8000-000000000056',
      stopId: 'stop_8',
      busNumber: 'Bus 56',
      stopName: 'Esplanade Bus Terminus',
      reportType: 'bus_arrived',
      crowdLevel: null,
      note: 'Spotted a bus pulling into Bay 4.',
      createdAt: new Date(now - 4 * 60 * 1000).toISOString(),
      expiresAt: new Date(now + 41 * 60 * 1000).toISOString(),
      status: 'active',
      confirmCount: 0,
      disputeCount: 0,
      reporterScore: 0,
      reporterTrustLevel: 'New',
      source: 'community',
      flagCount: 0,
    },
  ];
}

const demoDisruptions = [
  {
    id: 'disr_demo_1',
    bus_id: '56000000-0000-4000-8000-000000000056',
    title: 'Peak-hour congestion near Howrah Bridge',
    description:
      'Morning lane maintenance on Rabindra Setu may add 5–8 minutes for buses heading toward BBD Bag and Esplanade.',
    severity: 'warning',
    starts_at: new Date().toISOString(),
    ends_at: null,
    source: 'official',
    is_active: true,
  },
];

function roleLabel(role) {
  if (role === 'admin') return 'Administrator';
  if (role === 'driver') return 'Bus Operator';
  return 'Daily Commuter';
}

export function AppProvider({ children }) {
  const [demoAuthenticated, setDemoAuthenticated] = useState(false);
  const [supabaseSession, setSupabaseSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(isSupabaseConfigured);
  const [passwordRecoveryMode, setPasswordRecoveryMode] = useState(false);
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState('');

  const [user, setUser] = useState(demoUser);
  const [userRole, setUserRole] = useState('commuter');
  const [dbBuses, setDbBuses] = useState(() => (isSupabaseConfigured ? [] : demoBusOptions));
  const [dbStops, setDbStops] = useState(() => (isSupabaseConfigured ? [] : demoStopOptions));
  const dbBusesRef = useRef(dbBuses);
  const dbStopsRef = useRef(dbStops);

  useEffect(() => {
    dbBusesRef.current = dbBuses;
  }, [dbBuses]);

  useEffect(() => {
    dbStopsRef.current = dbStops;
  }, [dbStops]);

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

  const [trackingTarget, setTrackingTarget] = useState({
    busNumber: 'Bus 56',
    boardingStopName: 'Salkia School Road',
    stopId: isSupabaseConfigured ? '' : 'stop_1',
  });

  const [recentSearches, setRecentSearches] = useState(initialRecentSearches);
  const [savedRoutes, setSavedRoutes] = useState(() =>
    isSupabaseConfigured ? [] : buildInitialDemoSavedRoutes()
  );

  const [notifications, setNotifications] = useState(() =>
    isSupabaseConfigured ? [] : demoNotifications
  );
  const [trackedTrips, setTrackedTrips] = useState(() =>
    isSupabaseConfigured ? [] : demoTrackedTrips
  );
  const [quietHours, setQuietHours] = useState({ start: '', end: '' });
  const [notificationPrefs, setNotificationPrefs] = useState({
    before15: true,
    before5: true,
    busApproaching: true,
    delayAlerts: true,
    trackingUnavailable: true,
  });

  // Phase 5: Community Reports, Votes, Flags & Disruptions
  const [communityReports, setCommunityReports] = useState(() =>
    isSupabaseConfigured ? [] : buildDemoCommunityReports()
  );
  const [disruptions, setDisruptions] = useState(() =>
    isSupabaseConfigured ? [] : demoDisruptions
  );
  const [userReportVotes, setUserReportVotes] = useState({});
  const [userFlaggedReportIds, setUserFlaggedReportIds] = useState([]);

  const [busAlertSet, setBusAlertSet] = useState(false);

  const [preferences, setPreferences] = useState({
    pushPermission: false,
    preferredModes: ['Bus', 'Metro'],
    language: 'English',
    darkMode: false,
  });

  const notifChannelRef = useRef(null);
  const communityChannelRef = useRef(null);

  const isDemoMode = !isSupabaseConfigured;
  const isAuthenticated = isSupabaseConfigured ? Boolean(supabaseSession?.user) : demoAuthenticated;
  const emailVerified = isSupabaseConfigured
    ? Boolean(supabaseSession?.user?.email_confirmed_at)
    : true;

  useEffect(() => {
    const root = document.documentElement;
    if (preferences.darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [preferences.darkMode]);

  // Listen to Supabase Auth session & cross-tab storage events when configured
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setAuthLoading(false);
      return undefined;
    }

    let active = true;

    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        if (!active) return;
        const session = data?.session || null;
        setSupabaseSession(session);
        if (session?.user?.id) {
          try {
            const prof = await ensureUserProfile(session.user);
            if (active && prof) {
              setUserRole(prof.role || 'commuter');
            }
          } catch {
            // Non-blocking fallback to commuter
          }
        }
        if (active) setAuthLoading(false);
      })
      .catch(() => {
        if (active) setAuthLoading(false);
      });

    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      if (event === 'PASSWORD_RECOVERY') {
        setPasswordRecoveryMode(true);
      } else if (event === 'SIGNED_OUT') {
        setPasswordRecoveryMode(false);
        setUserRole('commuter');
        setUser(demoUser);
        setSavedRoutes([]);
        setNotifications([]);
        setTrackedTrips([]);
        setUserReportVotes({});
        setUserFlaggedReportIds([]);
      }
      setSupabaseSession(nextSession || null);
      if (!nextSession) {
        setUserRole('commuter');
      }
    });

    return () => {
      active = false;
      listener?.subscription?.unsubscribe();
    };
  }, []);

  // Hydrate public transit reference lists (`buses` & `bus_stops`) on mount
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return undefined;

    let active = true;
    Promise.all([
      supabase.from('buses').select('id, bus_number, operator, is_active').order('bus_number'),
      supabase.from('bus_stops').select('id, slug, name, latitude, longitude').order('name'),
    ])
      .then(([busesRes, stopsRes]) => {
        if (!active) return;
        if (Array.isArray(busesRes.data) && busesRes.data.length > 0) {
          setDbBuses(busesRes.data);
        }
        if (Array.isArray(stopsRes.data) && stopsRes.data.length > 0) {
          setDbStops(stopsRes.data);
        }
      })
      .catch(() => {
        // Non-blocking fallback
      });

    return () => {
      active = false;
    };
  }, []);

  // Hydrate public community reports & disruptions (and subscribe to Realtime)
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return undefined;

    let active = true;

    async function loadCommunity() {
      try {
        const res = await fetchCommunityData(supabaseSession?.user?.id || null);
        if (!active || !res) return;
        setCommunityReports(res.reports);
        setDisruptions(res.disruptions);
        setUserReportVotes(res.userVotes);
        setUserFlaggedReportIds(res.userFlags);
      } catch {
        // Keep clean empty state if community tables are not migrated yet
      }
    }

    loadCommunity();

    if (communityChannelRef.current) {
      supabase.removeChannel(communityChannelRef.current);
      communityChannelRef.current = null;
    }

    const channel = supabase
      .channel('community-updates-feed')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'community_reports' }, () => {
        loadCommunity();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'disruptions' }, () => {
        loadCommunity();
      })
      .subscribe();

    communityChannelRef.current = channel;

    return () => {
      active = false;
      if (communityChannelRef.current && supabase) {
        supabase.removeChannel(communityChannelRef.current);
        communityChannelRef.current = null;
      }
    };
  }, [supabaseSession?.user?.id]);

  const supaUserRef = useRef(supabaseSession?.user || null);
  supaUserRef.current = supabaseSession?.user || null;

  const supaUserId = supabaseSession?.user?.id || null;
  const supaUserEmail = supabaseSession?.user?.email || '';
  const supaUserPhone = supabaseSession?.user?.phone || '';
  const supaEmailConfirmedAt = supabaseSession?.user?.email_confirmed_at || '';
  const supaPhoneConfirmedAt = supabaseSession?.user?.phone_confirmed_at || '';

  // Hydrate authenticated user's profile, saved routes, preferences & notifications
  useEffect(() => {
    const supaUser = supaUserRef.current;
    if (!isSupabaseConfigured || !supabase || !supaUserId || !supaUser) {
      return undefined;
    }

    let active = true;

    async function hydrateUserAccount() {
      try {
        const [profileRow, savedList, notifData] = await Promise.all([
          ensureUserProfile(supaUser)
            .catch(() => fetchUserProfile(supaUserId))
            .catch(() => null),
          fetchSavedRoutesDb(supaUserId).catch(() => null),
          fetchUserNotificationData(supaUserId).catch(() => null),
        ]);

        if (!active) return;

        const metaName = supaUser.user_metadata?.full_name || supaUser.user_metadata?.name;
        const metaAvatar =
          supaUser.user_metadata?.avatar_url || supaUser.user_metadata?.picture || '';
        const emailFallbackName = supaUserEmail
          ? supaUserEmail.split('@')[0].replace(/[._-]+/g, ' ')
          : 'Commuter';

        const resolvedRole = profileRow?.role || 'commuter';
        setUserRole(resolvedRole);

        setUser({
          id: supaUserId,
          name: profileRow?.full_name || metaName || emailFallbackName,
          email: supaUserEmail || profileRow?.email || '',
          phone: profileRow?.phone || supaUserPhone || '',
          authProvider:
            profileRow?.auth_provider ||
            supaUser.app_metadata?.provider ||
            (supaUserPhone && !supaUserEmail ? 'phone' : 'email'),
          avatarUrl: profileRow?.avatar_url || metaAvatar || demoUser.avatarUrl,
          commuterLabel: roleLabel(resolvedRole),
          homeArea: profileRow?.home_area || 'Kolkata',
          role: resolvedRole,
        });

        if (profileRow) {
          setPreferences((prev) => ({
            ...prev,
            language: profileRow.preferred_language || prev.language,
            preferredModes:
              Array.isArray(profileRow.preferred_modes) && profileRow.preferred_modes.length > 0
                ? profileRow.preferred_modes
                : prev.preferredModes,
            darkMode: Boolean(profileRow.dark_mode),
          }));
        }

        if (Array.isArray(savedList)) {
          setSavedRoutes(savedList);
        }

        if (notifData) {
          if (notifData.notifications) setNotifications(notifData.notifications);
          if (notifData.preferencesData) {
            setNotificationPrefs(notifData.preferencesData.prefs);
            setQuietHours(notifData.preferencesData.quietHours);
          }
          if (notifData.trackedTrips) setTrackedTrips(notifData.trackedTrips);
          if (notifData.buses?.length) setDbBuses(notifData.buses);
          if (notifData.stops?.length) setDbStops(notifData.stops);
        }
      } catch {
        // Non-blocking hydration fallback
      }
    }

    hydrateUserAccount();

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
            const busesById = new Map(dbBusesRef.current.map((b) => [b.id, b.bus_number]));
            const stopsById = new Map(dbStopsRef.current.map((s) => [s.id, s.name]));
            const formatted = formatNotificationRow(payload.new, { busesById, stopsById });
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
  }, [supaUserId, supaUserEmail, supaUserPhone, supaEmailConfirmedAt, supaPhoneConfirmedAt]);

  // Real Supabase login when configured, or explicit Demo login when unconfigured
  const login = async ({ email, password }) => {
    const cleanEmail = email.trim();
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      if (error) {
        throw error;
      }
      setSupabaseSession(data.session || null);
      if (data.user?.id) {
        try {
          const prof = await ensureUserProfile(data.user);
          if (prof?.role) setUserRole(prof.role);
        } catch {
          // Non-blocking
        }
      }
      return { user: data.user, session: data.session };
    }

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
      role: 'commuter',
    });
    setUserRole('commuter');
    setDemoAuthenticated(true);
    return { user: demoUser, session: null };
  };

  const register = async ({ name, email, password }) => {
    const cleanName = name.trim();
    const cleanEmail = email.trim();

    if (isSupabaseConfigured && supabase) {
      const callbackUrl = new URL('/auth/callback', window.location.origin);
      callbackUrl.searchParams.set('next', '/dashboard');

      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: { full_name: cleanName },
          emailRedirectTo: callbackUrl.toString(),
        },
      });
      if (error) {
        throw error;
      }
      if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        throw new Error('An account with this email already exists. Please log in or reset your password.');
      }
      if (data.session) {
        setSupabaseSession(data.session);
        if (data.user?.id) {
          await ensureUserProfile(data.user).catch(() => null);
        }
      } else {
        setPendingVerificationEmail(cleanEmail);
      }
      return {
        user: data.user,
        session: data.session,
        needsEmailVerification: !data.session,
      };
    }

    setUser({
      ...demoUser,
      name: cleanName,
      email: cleanEmail,
      role: 'commuter',
    });
    setUserRole('commuter');
    setDemoAuthenticated(true);
    return { user: demoUser, session: null, needsEmailVerification: false };
  };

  const enterDemoMode = () => {
    if (isSupabaseConfigured) return;
    setUser({ ...demoUser, role: 'commuter' });
    setUserRole('commuter');
    setDemoAuthenticated(true);
  };

  const signInWithGoogle = async () => {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error('Google Sign-In requires Supabase configuration.');
    }
    const callbackUrl = new URL('/auth/callback', window.location.origin);
    callbackUrl.searchParams.set('next', '/dashboard');

    const isInIframe =
      typeof window !== 'undefined' && window.self !== window.top;

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: callbackUrl.toString(),
        skipBrowserRedirect: isInIframe,
        queryParams: {
          prompt: 'select_account',
        },
      },
    });
    if (error) throw error;

    if (isInIframe && data?.url) {
      try {
        window.top.location.assign(data.url);
        return { url: data.url, redirected: true };
      } catch {
        return { url: data.url, redirected: false };
      }
    }

    return { url: data?.url || null, redirected: true };
  };

  const sendEmailOtp = async (email) => {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error('Email OTP sign-in requires a live Supabase connection.');
    }
    const cleanEmail = email.trim();
    const callbackUrl = new URL('/auth/callback', window.location.origin);
    callbackUrl.searchParams.set('next', '/dashboard');

    const { error } = await supabase.auth.signInWithOtp({
      email: cleanEmail,
      options: {
        shouldCreateUser: true,
        emailRedirectTo: callbackUrl.toString(),
      },
    });
    if (error) throw error;
    setPendingVerificationEmail(cleanEmail);
    return true;
  };

  const verifyEmailOtp = async ({ email, token, type = 'signup' }) => {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error('Email OTP verification requires a live Supabase connection.');
    }
    const cleanEmail = (email || pendingVerificationEmail || user.email || '').trim();
    const cleanToken = String(token || '').replace(/\s+/g, '');

    if (!cleanEmail) {
      throw new Error('Email address is required to verify your code.');
    }
    if (!/^\d{6}$/.test(cleanToken)) {
      throw new Error('Enter a valid 6-digit verification code.');
    }

    const { data, error } = await supabase.auth.verifyOtp({
      email: cleanEmail,
      token: cleanToken,
      type,
    });
    if (error) throw error;

    if (data?.session) {
      await syncAuthSession(data.session, { isRecovery: type === 'recovery' });
    } else if (type === 'recovery') {
      setPasswordRecoveryMode(true);
    }

    return data;
  };

  const syncAuthSession = useCallback(async (nextSession, { isRecovery = false } = {}) => {
    if (!nextSession) return null;
    if (isRecovery) {
      setPasswordRecoveryMode(true);
    }
    setSupabaseSession(nextSession);
    if (nextSession.user?.id) {
      try {
        const prof = await ensureUserProfile(nextSession.user);
        if (prof?.role) setUserRole(prof.role);
        return prof;
      } catch {
        return null;
      }
    }
    return null;
  }, []);

  const activatePasswordRecoveryMode = useCallback(() => {
    setPasswordRecoveryMode(true);
  }, []);

  const requestPasswordReset = async (email) => {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error('Password reset requires a live Supabase connection.');
    }
    const callbackUrl = new URL('/auth/callback', window.location.origin);
    callbackUrl.searchParams.set('next', '/reset-password');
    callbackUrl.searchParams.set('type', 'recovery');

    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: callbackUrl.toString(),
    });
    if (error) throw error;
    return true;
  };

  const updatePassword = async (newPassword) => {
    if (!isSupabaseConfigured || !supabase) {
      return true;
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw error;
    setPasswordRecoveryMode(false);
    return true;
  };

  const resendVerificationEmail = async (email) => {
    if (!isSupabaseConfigured || !supabase) return true;
    const targetEmail = (email || pendingVerificationEmail || user.email || '').trim();
    if (!targetEmail) {
      throw new Error('Email address is required to resend verification.');
    }
    const callbackUrl = new URL('/auth/callback', window.location.origin);
    callbackUrl.searchParams.set('next', '/dashboard');

    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: targetEmail,
      options: {
        emailRedirectTo: callbackUrl.toString(),
      },
    });
    if (error) throw error;
    return true;
  };

  const logout = async () => {
    if (supabase && notifChannelRef.current) {
      supabase.removeChannel(notifChannelRef.current);
      notifChannelRef.current = null;
    }
    if (supabase && communityChannelRef.current) {
      supabase.removeChannel(communityChannelRef.current);
      communityChannelRef.current = null;
    }

    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut().catch(() => {});
    }

    setSupabaseSession(null);
    setDemoAuthenticated(false);
    setPasswordRecoveryMode(false);
    setUserRole('commuter');
    setBusAlertSet(false);
    setUserReportVotes({});
    setUserFlaggedReportIds([]);
    setUser(demoUser);

    if (isSupabaseConfigured) {
      setSavedRoutes([]);
      setNotifications([]);
      setTrackedTrips([]);
    }
  };

  const updateProfile = async (updates) => {
    const supaUserId = supabaseSession?.user?.id;
    if (isSupabaseConfigured && supabase && supaUserId) {
      const saved = await updateUserProfileDb(supaUserId, {
        full_name: updates.name,
        home_area: updates.homeArea,
        avatar_url: updates.avatarUrl,
      });
      setUser((prev) => ({
        ...prev,
        ...(updates.name !== undefined ? { name: saved?.full_name || updates.name } : {}),
        ...(updates.homeArea !== undefined
          ? { homeArea: saved?.home_area || updates.homeArea }
          : {}),
        ...(updates.avatarUrl !== undefined
          ? { avatarUrl: saved?.avatar_url || updates.avatarUrl }
          : {}),
      }));
      return saved;
    }

    setUser((prev) => ({ ...prev, ...updates }));
    return null;
  };

  const uploadAvatar = async (file) => {
    const supaUserId = supabaseSession?.user?.id;
    if (!isSupabaseConfigured || !supabase || !supaUserId) {
      throw new Error('Avatar upload requires a signed-in Supabase account.');
    }
    const url = await uploadAvatarDb(supaUserId, file);
    setUser((prev) => ({ ...prev, avatarUrl: url }));
    return url;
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

  const addSavedRoute = async (routeData) => {
    const supaUserId = supabaseSession?.user?.id;
    if (isSupabaseConfigured && supabase && supaUserId) {
      const makeDefault = savedRoutes.length === 0;
      const created = await createSavedRouteDb(supaUserId, routeData, makeDefault);
      if (created) {
        setSavedRoutes((prev) => [created, ...prev]);
        return created;
      }
    }

    const newRoute = {
      id: `saved_${Date.now()}`,
      isDefault: savedRoutes.length === 0,
      ...routeData,
    };
    setSavedRoutes((prev) => [newRoute, ...prev]);
    return newRoute;
  };

  const deleteSavedRoute = async (id) => {
    const supaUserId = supabaseSession?.user?.id;
    const previous = savedRoutes;
    const remaining = previous.filter((r) => r.id !== id);
    const nextFallbackDefault =
      remaining.length > 0 && !remaining.some((r) => r.isDefault) ? remaining[0] : null;

    if (nextFallbackDefault) {
      remaining[0] = { ...remaining[0], isDefault: true };
    }
    setSavedRoutes(remaining);

    if (isSupabaseConfigured && supabase && supaUserId) {
      await deleteSavedRouteDb(supaUserId, id);
      if (nextFallbackDefault) {
        await setDefaultSavedRouteDb(nextFallbackDefault.id).catch(() => {});
      }
    }
  };

  const setDefaultSavedRoute = async (id) => {
    setSavedRoutes((prev) =>
      prev.map((route) => ({
        ...route,
        isDefault: route.id === id,
      }))
    );

    const supaUserId = supabaseSession?.user?.id;
    if (isSupabaseConfigured && supabase && supaUserId) {
      await setDefaultSavedRouteDb(id);
    }
  };

  const markNotificationRead = async (id) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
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

  const ensureVerifiedForAction = () => {
    if (isSupabaseConfigured && supabaseSession?.user && !emailVerified) {
      throw new Error('Please verify your email address before performing this action.');
    }
  };

  const addTrackedTrip = async (tripInput) => {
    ensureVerifiedForAction();
    const supaUserId = supabaseSession?.user?.id;
    if (isSupabaseConfigured && supabase && supaUserId) {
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

  // Phase 5 Actions: Community Reports, Votes & Flags
  const currentActorId = supabaseSession?.user?.id || user.id;

  const submitCommunityReport = async (payload) => {
    ensureVerifiedForAction();
    const supaUserId = supabaseSession?.user?.id;
    if (isSupabaseConfigured && supabase && supaUserId) {
      const matchedBus =
        payload.busId ||
        dbBusesRef.current.find(
          (b) => b.bus_number?.toLowerCase() === String(payload.busNumber || '').toLowerCase()
        )?.id ||
        null;
      const matchedStop =
        payload.stopId ||
        dbStopsRef.current.find(
          (s) => s.name?.toLowerCase() === String(payload.stopName || '').toLowerCase()
        )?.id ||
        null;

      await createCommunityReportDb(supaUserId, {
        ...payload,
        busId: matchedBus,
        stopId: matchedStop,
      });
      const fresh = await fetchCommunityData(supaUserId);
      if (fresh) setCommunityReports(fresh.reports);
      return true;
    }

    // Demo-mode rate limit mirroring DB trigger (max 5 reports/hour)
    const oneHourAgo = Date.now() - 60 * 60 * 1000;
    const recentMine = communityReports.filter(
      (r) => r.userId === currentActorId && new Date(r.createdAt).getTime() > oneHourAgo
    );
    if (recentMine.length >= 5) {
      throw new Error('Rate limit exceeded: you can submit at most 5 reports per hour.');
    }

    const nowIso = new Date().toISOString();
    const expiresIso = new Date(Date.now() + 45 * 60 * 1000).toISOString();
    const created = {
      id: `rep_${Date.now()}`,
      userId: currentActorId,
      busId: payload.busId || dbBuses[0]?.id || null,
      routeId: payload.routeId || null,
      stopId: payload.stopId || null,
      busNumber: payload.busNumber || 'Bus 56',
      stopName: payload.stopName || 'Salkia School Road',
      reportType: payload.reportType,
      crowdLevel:
        payload.reportType === 'overcrowded' ? payload.crowdLevel || 'standing_room' : null,
      note: payload.note?.trim().slice(0, 200) || '',
      latitude: payload.latitude ?? null,
      longitude: payload.longitude ?? null,
      createdAt: nowIso,
      expiresAt: expiresIso,
      status: 'active',
      confirmCount: 0,
      disputeCount: 0,
      reporterScore: 2,
      reporterTrustLevel: formatTrustLevel(2),
      source: 'community',
      flagCount: 0,
    };

    setCommunityReports((prev) => [created, ...prev]);
    return created;
  };

  const editCommunityReport = async (reportId, updates) => {
    ensureVerifiedForAction();
    const target = communityReports.find((r) => r.id === reportId);
    if (!target || target.userId !== currentActorId || !isWithinEditWindow(target.createdAt)) {
      throw new Error('Reports can only be edited by their author within 5 minutes.');
    }

    const supaUserId = supabaseSession?.user?.id;
    if (isSupabaseConfigured && supabase && supaUserId) {
      await updateCommunityReportDb(supaUserId, reportId, updates);
      const fresh = await fetchCommunityData(supaUserId);
      if (fresh) setCommunityReports(fresh.reports);
      return;
    }

    setCommunityReports((prev) =>
      prev.map((r) =>
        r.id === reportId
          ? {
              ...r,
              reportType: updates.reportType,
              crowdLevel:
                updates.reportType === 'overcrowded' ? updates.crowdLevel || 'standing_room' : null,
              note: updates.note?.trim().slice(0, 200) || '',
            }
          : r
      )
    );
  };

  const deleteCommunityReport = async (reportId) => {
    ensureVerifiedForAction();
    const target = communityReports.find((r) => r.id === reportId);
    if (!target || target.userId !== currentActorId || !isWithinEditWindow(target.createdAt)) {
      throw new Error('Reports can only be deleted by their author within 5 minutes.');
    }

    const supaUserId = supabaseSession?.user?.id;
    if (isSupabaseConfigured && supabase && supaUserId) {
      await deleteCommunityReportDb(supaUserId, reportId);
      setCommunityReports((prev) => prev.filter((r) => r.id !== reportId));
      return;
    }

    setCommunityReports((prev) => prev.filter((r) => r.id !== reportId));
  };

  const voteOnCommunityReport = async (reportId, vote) => {
    ensureVerifiedForAction();
    const target = communityReports.find((r) => r.id === reportId);
    if (!target) return;
    if (target.userId === currentActorId) {
      throw new Error('You cannot vote on your own report.');
    }

    const prevVote = userReportVotes[reportId] || null;
    if (prevVote === vote) return;

    const supaUserId = supabaseSession?.user?.id;
    if (isSupabaseConfigured && supabase && supaUserId) {
      await voteOnReportDb(supaUserId, reportId, vote);
      const fresh = await fetchCommunityData(supaUserId);
      if (fresh) {
        setCommunityReports(fresh.reports);
        setUserReportVotes(fresh.userVotes);
      }
      return;
    }

    setUserReportVotes((prev) => ({ ...prev, [reportId]: vote }));
    setCommunityReports((prev) =>
      prev.map((r) => {
        if (r.id !== reportId) return r;
        let confirms = r.confirmCount;
        let disputes = r.disputeCount;
        if (prevVote === 'confirm') confirms = Math.max(0, confirms - 1);
        if (prevVote === 'dispute') disputes = Math.max(0, disputes - 1);
        if (vote === 'confirm') confirms += 1;
        if (vote === 'dispute') disputes += 1;
        return { ...r, confirmCount: confirms, disputeCount: disputes };
      })
    );
  };

  const flagCommunityReport = async (reportId, reason = 'inaccurate') => {
    ensureVerifiedForAction();
    if (userFlaggedReportIds.includes(reportId)) return;

    const supaUserId = supabaseSession?.user?.id;
    if (isSupabaseConfigured && supabase && supaUserId) {
      await flagReportDb(supaUserId, reportId, reason);
      const fresh = await fetchCommunityData(supaUserId);
      if (fresh) {
        setCommunityReports(fresh.reports);
        setUserFlaggedReportIds(fresh.userFlags);
      }
      return;
    }

    setUserFlaggedReportIds((prev) => [...prev, reportId]);
    setCommunityReports((prev) =>
      prev
        .map((r) => {
          if (r.id !== reportId) return r;
          const nextFlags = (r.flagCount || 0) + 1;
          return {
            ...r,
            flagCount: nextFlags,
            status: nextFlags >= 3 ? 'hidden' : r.status,
          };
        })
        .filter((r) => r.status === 'active')
    );
  };

  const updatePreferences = async (updates) => {
    setPreferences((prev) => ({ ...prev, ...updates }));

    const supaUserId = supabaseSession?.user?.id;
    if (isSupabaseConfigured && supabase && supaUserId) {
      try {
        await updateUserProfileDb(supaUserId, {
          ...(updates.language !== undefined ? { preferred_language: updates.language } : {}),
          ...(updates.preferredModes !== undefined
            ? { preferred_modes: updates.preferredModes }
            : {}),
          ...(updates.darkMode !== undefined ? { dark_mode: updates.darkMode } : {}),
        });
      } catch {
        // Non-blocking optimistic UI update
      }
    }
  };

  const unreadCount = notifications.filter((n) => !n.read).length;
  const defaultRoute = savedRoutes.find((r) => r.isDefault) || savedRoutes[0] || null;
  const activeCommunityReports = communityReports.filter(
    (r) => r.status === 'active' && new Date(r.expiresAt).getTime() > Date.now()
  );

  return (
    <AppContext.Provider
      value={{
        isDemoMode,
        isAuthenticated,
        authLoading,
        emailVerified,
        userRole,
        passwordRecoveryMode,
        pendingVerificationEmail,
        setPendingVerificationEmail,
        user,
        currentActorId,
        supabaseSession,
        dbBuses,
        dbStops,
        login,
        register,
        enterDemoMode,
        signInWithGoogle,
        sendEmailOtp,
        verifyEmailOtp,
        syncAuthSession,
        activatePasswordRecoveryMode,
        requestPasswordReset,
        updatePassword,
        resendVerificationEmail,
        logout,
        updateProfile,
        uploadAvatar,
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
        // Phase 5: Community & Disruptions
        communityReports: activeCommunityReports,
        disruptions,
        userReportVotes,
        userFlaggedReportIds,
        submitCommunityReport,
        editCommunityReport,
        deleteCommunityReport,
        voteOnCommunityReport,
        flagCommunityReport,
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
