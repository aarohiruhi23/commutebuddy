/**
 * CommuteBuddy Phase 1 Demo Data
 * ---------------------------------------------------------------------------
 * All hard-coded data for Phase 1 lives in this file so it can be replaced
 * cleanly with Supabase queries, live GPS feeds, and push notification APIs
 * in Phase 2.
 */

// PHASE 2 INTEGRATION (Supabase): Replace with authenticated commuter profile fetched from `profiles` table.
export const demoUser = {
  id: 'usr_aarohi_01',
  name: 'Aarohi Sen',
  email: 'aarohi.sen@commutebuddy.app',
  homeArea: 'Salkia, Howrah',
  commuterLabel: 'Daily Commuter · Salkia – Esplanade',
  avatarUrl: '/src/assets/images/student_avatar_aarohi_1796722554046.jpg',
};

// PHASE 2 INTEGRATION (Supabase / Routing Engine): Replace with live transit route search results.
export const demoRoutes = [
  {
    id: 'route_a',
    code: 'Route A',
    title: 'Bus 56 + Walking',
    summary: 'Direct Bus 56 via Howrah Bridge & BBD Bag to Esplanade',
    modes: ['bus', 'walk'],
    modeLabels: ['Bus 56', 'Walk'],
    durationMinutes: 34,
    costInr: 15,
    walkingMeters: 450,
    changes: 0,
    nextDeparture: '5 mins',
    status: 'On time',
    recommendedFor: 'fastest',
    boardingStop: 'Salkia School Road',
    alightingStop: 'Esplanade Bus Terminus',
    steps: [
      {
        id: 'step_a1',
        mode: 'walk',
        title: 'Walk to Salkia School Road Stop',
        detail: 'Head south along GT Road for 250 m toward the main bus shelter.',
        duration: '4 mins',
        distance: '250 m',
        pointLabel: 'Start · Salkia',
      },
      {
        id: 'step_a2',
        mode: 'bus',
        title: 'Board Bus 56 toward Esplanade',
        detail:
          'Direct service via Golabari, Howrah Station, Howrah Bridge, Brabourne Road, and BBD Bag.',
        duration: '27 mins',
        distance: '7.4 km',
        pointLabel: 'Boarding Stop · Salkia School Road',
        fare: '₹15',
      },
      {
        id: 'step_a3',
        mode: 'walk',
        title: 'Walk to Esplanade Central Plaza',
        detail: 'Alight at Esplanade Bus Terminus and walk 200 m toward Chowringhee.',
        duration: '3 mins',
        distance: '200 m',
        pointLabel: 'Destination · Esplanade',
      },
    ],
  },
  {
    id: 'route_b',
    code: 'Route B',
    title: 'Local Train + Bus',
    summary: 'Suburban Rail to Howrah + Feeder Bus to Esplanade',
    modes: ['train', 'bus'],
    modeLabels: ['Local Train', 'Bus 12C'],
    durationMinutes: 42,
    costInr: 12,
    walkingMeters: 720,
    changes: 1,
    nextDeparture: '9 mins',
    status: 'On time',
    recommendedFor: 'cheapest',
    boardingStop: 'Liluah Railway Station',
    alightingStop: 'Esplanade Bus Terminus',
    steps: [
      {
        id: 'step_b1',
        mode: 'walk',
        title: 'Walk to Liluah Station Footbridge',
        detail: 'Walk 420 m to the local rail entrance.',
        duration: '6 mins',
        distance: '420 m',
        pointLabel: 'Start · Salkia',
      },
      {
        id: 'step_b2',
        mode: 'train',
        title: 'Take Howrah Local Train',
        detail: 'Board from Platform 1 and alight at Howrah Terminus (1 stop).',
        duration: '12 mins',
        distance: '4.8 km',
        pointLabel: 'Boarding · Station Platform 1',
        fare: '₹5',
      },
      {
        id: 'step_b3',
        mode: 'bus',
        title: 'Change to Bus 12C / Mini Bus',
        detail: 'Transfer at Howrah Station Bus Stand across Howrah Bridge to Esplanade.',
        duration: '19 mins',
        distance: '3.6 km',
        pointLabel: 'Changing Point · Howrah Station',
        fare: '₹7',
      },
      {
        id: 'step_b4',
        mode: 'walk',
        title: 'Walk to Esplanade Crossing',
        detail: 'Short 300 m walk from the bus bay.',
        duration: '5 mins',
        distance: '300 m',
        pointLabel: 'Destination · Esplanade',
      },
    ],
  },
  {
    id: 'route_c',
    code: 'Route C',
    title: 'Bus + Metro + Walking',
    summary: 'Feeder Bus to Howrah Maidan Metro + Green Line to Esplanade',
    modes: ['bus', 'metro', 'walk'],
    modeLabels: ['Bus 56', 'Metro Green Line', 'Walk'],
    durationMinutes: 38,
    costInr: 25,
    walkingMeters: 320,
    changes: 1,
    nextDeparture: '4 mins',
    status: 'Delayed',
    recommendedFor: 'least-walking',
    boardingStop: 'Golabari Crossing',
    alightingStop: 'Esplanade Metro Gate 3',
    steps: [
      {
        id: 'step_c1',
        mode: 'walk',
        title: 'Walk to Golabari Crossing Stop',
        detail: 'Walk 140 m to the covered stop at Golabari junction.',
        duration: '2 mins',
        distance: '140 m',
        pointLabel: 'Start · Salkia',
      },
      {
        id: 'step_c2',
        mode: 'bus',
        title: 'Take Bus 56 to Howrah Maidan',
        detail: 'Short bus ride down GT Road to the underground Metro entrance.',
        duration: '16 mins',
        distance: '2.9 km',
        pointLabel: 'Boarding Stop · Golabari Crossing',
        fare: '₹10',
      },
      {
        id: 'step_c3',
        mode: 'metro',
        title: 'Board Metro Green Line to Esplanade',
        detail: 'Cross under the Hooghly River via Howrah & Mahakaran to Esplanade.',
        duration: '17 mins',
        distance: '4.5 km',
        pointLabel: 'Changing Point · Howrah Maidan Metro',
        fare: '₹15',
      },
      {
        id: 'step_c4',
        mode: 'walk',
        title: 'Exit at Esplanade Gate 3',
        detail: '180 m walk straight onto Esplanade Plaza.',
        duration: '3 mins',
        distance: '180 m',
        pointLabel: 'Destination · Esplanade',
      },
    ],
  },
];

// 8 stops ordered from Salkia towards Esplanade along Bus 56 route
// PHASE 2 INTEGRATION (GPS / GTFS): Fetch real stop coordinates and stop IDs from transit API.
export const bus56Stops = [
  {
    id: 'stop_1',
    order: 1,
    name: 'Salkia School Road',
    area: 'Salkia, Howrah',
    coords: [22.6032, 88.3471],
    scheduledTime: '08:15 AM',
  },
  {
    id: 'stop_2',
    order: 2,
    name: 'Golabari Crossing',
    area: 'Salkia South',
    coords: [22.5968, 88.3455],
    scheduledTime: '08:19 AM',
  },
  {
    id: 'stop_3',
    order: 3,
    name: 'Howrah Maidan',
    area: 'GT Road / Metro Plaza',
    coords: [22.5839, 88.3381],
    scheduledTime: '08:25 AM',
  },
  {
    id: 'stop_4',
    order: 4,
    name: 'Howrah Station Complex',
    area: 'Howrah Rail Terminus',
    coords: [22.5836, 88.3426],
    scheduledTime: '08:29 AM',
  },
  {
    id: 'stop_5',
    order: 5,
    name: 'Howrah Bridge (Rabindra Setu)',
    area: 'River Crossing',
    coords: [22.5851, 88.3468],
    scheduledTime: '08:33 AM',
  },
  {
    id: 'stop_6',
    order: 6,
    name: 'Burrabazar / Brabourne Rd',
    area: 'Central Commercial District',
    coords: [22.5784, 88.3502],
    scheduledTime: '08:39 AM',
  },
  {
    id: 'stop_7',
    order: 7,
    name: 'BBD Bag (Dalhousie Sq.)',
    area: 'Office & Heritage Hub',
    coords: [22.5726, 88.3489],
    scheduledTime: '08:44 AM',
  },
  {
    id: 'stop_8',
    order: 8,
    name: 'Esplanade Bus Terminus',
    area: 'Esplanade, Central Kolkata',
    coords: [22.5649, 88.3519],
    scheduledTime: '08:49 AM',
  },
];

// Detailed bus path coordinates interpolated along the 8 stops for smooth demo movement
// PHASE 2 INTEGRATION (GPS Telemetry): Replace simulated coordinate array with live vehicle GPS stream.
export const bus56PathCoords = [
  [22.6032, 88.3471], // Stop 1: Salkia School Road
  [22.6001, 88.3463],
  [22.5968, 88.3455], // Stop 2: Golabari Crossing
  [22.5914, 88.3424],
  [22.5872, 88.3398],
  [22.5839, 88.3381], // Stop 3: Howrah Maidan
  [22.5837, 88.3404],
  [22.5836, 88.3426], // Stop 4: Howrah Station Complex
  [22.5844, 88.3447],
  [22.5851, 88.3468], // Stop 5: Howrah Bridge
  [22.582, 88.3486],
  [22.5784, 88.3502], // Stop 6: Burrabazar / Brabourne Rd
  [22.5754, 88.3496],
  [22.5726, 88.3489], // Stop 7: BBD Bag
  [22.5688, 88.3504],
  [22.5649, 88.3519], // Stop 8: Esplanade Bus Terminus
];

// 5 demo notifications
// PHASE 2 INTEGRATION (Push Notifications / Supabase Realtime): Subscribe to user notification channel.
export const demoNotifications = [
  {
    id: 'notif_1',
    type: 'approaching',
    title: 'Your Bus 56 is approaching!',
    message: 'Bus 56 is 350 m from Salkia School Road. Head to the bus stop now.',
    timestamp: '2 mins ago',
    read: false,
    busNumber: 'Bus 56',
  },
  {
    id: 'notif_2',
    type: 'delay',
    title: 'Minor delay near Howrah Bridge',
    message: 'Peak-hour congestion on Rabindra Setu approach is adding ~6 mins to Bus 56.',
    timestamp: '12 mins ago',
    read: false,
    busNumber: 'Bus 56',
  },
  {
    id: 'notif_3',
    type: 'unavailable',
    title: 'Live tracking temporarily unavailable',
    message: 'GPS signal for feeder Bus 12C is offline. Showing scheduled timetable instead.',
    timestamp: '38 mins ago',
    read: true,
    busNumber: 'Bus 12C',
  },
  {
    id: 'notif_4',
    type: 'reminder',
    title: '15-minute morning commute reminder',
    message: 'Your default trip (Home to Work) departs at 08:15 AM from Salkia School Road.',
    timestamp: '1 hr ago',
    read: true,
    busNumber: 'Bus 56',
  },
  {
    id: 'notif_5',
    type: 'info',
    title: 'Evening express service update',
    message: 'Additional 06:05 PM Bus 56 departure added from Esplanade Terminus Bay 4.',
    timestamp: 'Yesterday',
    read: true,
    busNumber: 'Bus 56',
  },
];

// 3 saved routes with everyday commuter names
// PHASE 2 INTEGRATION (Supabase): Persist saved routes per user ID in `saved_routes` table.
export const demoSavedRoutes = [
  {
    id: 'saved_1',
    name: 'Home to Work',
    from: 'Salkia',
    to: 'Esplanade',
    summary: 'Bus 56 Direct · 34 mins · ₹15 · 0 changes',
    routeId: 'route_a',
    busNumber: 'Bus 56',
    boardingStop: 'Salkia School Road',
    isDefault: true,
  },
  {
    id: 'saved_2',
    name: 'Weekend Market',
    from: 'Salkia',
    to: 'Esplanade',
    summary: 'Local Train + Bus 12C · 42 mins · ₹12 · 1 change',
    routeId: 'route_b',
    busNumber: 'Train + Bus 12C',
    boardingStop: 'Liluah Railway Station',
    isDefault: false,
  },
  {
    id: 'saved_3',
    name: 'Rainy Day Metro Route',
    from: 'Golabari Crossing',
    to: 'Esplanade',
    summary: 'Bus 56 + Metro Green Line · 38 mins · ₹25 · 1 change',
    routeId: 'route_c',
    busNumber: 'Bus 56 + Metro',
    boardingStop: 'Golabari Crossing',
    isDefault: false,
  },
];

export const recentSearches = [
  { id: 'rs_1', from: 'Salkia', to: 'Esplanade', label: 'Daily office commute' },
  { id: 'rs_2', from: 'Howrah Maidan', to: 'Salt Lake Sector V', label: 'Metro + Shuttle' },
  { id: 'rs_3', from: 'Salkia', to: 'Park Street', label: 'Weekend shopping' },
];
