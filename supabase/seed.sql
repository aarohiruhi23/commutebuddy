-- =============================================================================
-- CommuteBuddy Phase 6 Seed Data (Idempotent)
-- Seeds the full Kolkata & Howrah multi-modal dataset from transitData.json:
--   - 7 bus vehicles in `buses`
--   - 49 stops in `bus_stops` (24 bus, 9 train, 16 metro)
--   - 10 routes in `bus_routes` (7 bus, 2 train, 1 metro)
--   - Ordered `route_stops` mappings
--   - Sample official disruption notice
-- Safe to run multiple times without creating duplicate rows.
-- =============================================================================

-- 1. SEED BUSES ---------------------------------------------------------------
INSERT INTO public.buses (id, bus_number, operator, is_active)
VALUES
  ('56000000-0000-4000-8000-000000000056', 'Bus 56', 'WBTC / Howrah–Esplanade Line', false),
  ('56000000-0000-4000-8000-000000000230', 'Bus 230', 'CSTC North–Central Line', false),
  ('56000000-0000-4000-8000-00000000012c', 'Bus 12C', 'WBTC Howrah–Gariahat Line', false),
  ('56000000-0000-4000-8000-00000000030c', 'Bus 30C', 'Salkia–Sealdah–Esplanade Line', false),
  ('56000000-0000-4000-8000-00000000215a', 'Bus 215A', 'Howrah–Salt Lake Line', false),
  ('56000000-0000-4000-8000-000000000512', 'Bus S12', 'WBTC AC Howrah–Jadavpur', false),
  ('56000000-0000-4000-8000-00000000047b', 'Bus 47B', 'Shyambazar–Tollygunge Line', false)
ON CONFLICT (id) DO UPDATE
SET bus_number = EXCLUDED.bus_number,
    operator = EXCLUDED.operator;

-- 2. SEED ALL 49 STOPS --------------------------------------------------------
INSERT INTO public.bus_stops (slug, name, latitude, longitude, transport_type)
VALUES
  ('salkia_school', 'Salkia School Road', 22.6032, 88.3471, 'bus'),
  ('golabari', 'Golabari Crossing', 22.5968, 88.3455, 'bus'),
  ('howrah_maidan_bus', 'Howrah Maidan Bus Stand', 22.5839, 88.3381, 'bus'),
  ('howrah_station_bus', 'Howrah Station Bus Terminus', 22.5836, 88.3426, 'bus'),
  ('howrah_bridge', 'Howrah Bridge (Rabindra Setu)', 22.5851, 88.3468, 'bus'),
  ('burrabazar', 'Burrabazar / Brabourne Rd', 22.5784, 88.3502, 'bus'),
  ('bbd_bag', 'BBD Bag (Dalhousie Sq.)', 22.5726, 88.3489, 'bus'),
  ('esplanade_bus', 'Esplanade Bus Terminus', 22.5649, 88.3519, 'bus'),
  ('park_street_bus', 'Park Street Crossing', 22.5554, 88.3516, 'bus'),
  ('bally_khal', 'Bally Khal', 22.6486, 88.3418, 'bus'),
  ('dakshineswar_bus', 'Dakshineswar Gate', 22.6552, 88.3578, 'bus'),
  ('dunlop_bus', 'Dunlop Bridge', 22.6524, 88.3772, 'bus'),
  ('baranagar_bus', 'Baranagar Bazaar', 22.6425, 88.3778, 'bus'),
  ('shyambazar_bus', 'Shyambazar 5-Point', 22.6012, 88.3735, 'bus'),
  ('mg_road_bus', 'MG Road / College St', 22.5818, 88.3638, 'bus'),
  ('central_bus', 'Central Avenue', 22.5735, 88.3586, 'bus'),
  ('sealdah_bus', 'Sealdah Flyover Bus Stop', 22.5665, 88.3702, 'bus'),
  ('ultadanga_bus', 'Ultadanga HUDCO', 22.5936, 88.3932, 'bus'),
  ('karunamoyee_bus', 'Karunamoyee Salt Lake', 22.5847, 88.4222, 'bus'),
  ('park_circus_bus', 'Park Circus 7-Point', 22.5435, 88.3662, 'bus'),
  ('ballygunge_bus', 'Ballygunge Phari', 22.5282, 88.3652, 'bus'),
  ('gariahat_bus', 'Gariahat Crossing', 22.5198, 88.3660, 'bus'),
  ('jadavpur_bus', 'Jadavpur 8B Bus Stand', 22.4986, 88.3698, 'bus'),
  ('tollygunge_bus', 'Tollygunge Tram Depot', 22.4979, 88.3455, 'bus'),

  ('bally_rail', 'Bally Railway Station', 22.6510, 88.3412, 'train'),
  ('belur_rail', 'Belur Railway Station', 22.6345, 88.3418, 'train'),
  ('liluah_rail', 'Liluah Railway Station', 22.6202, 88.3401, 'train'),
  ('salkia_rail_halt', 'Salkia Bamangachi Halt', 22.6054, 88.3446, 'train'),
  ('howrah_rail', 'Howrah Junction Rail', 22.5831, 88.3422, 'train'),
  ('sealdah_rail', 'Sealdah Main Rail', 22.5675, 88.3712, 'train'),
  ('park_circus_rail', 'Park Circus Rail', 22.5425, 88.3690, 'train'),
  ('ballygunge_rail', 'Ballygunge Junction Rail', 22.5262, 88.3668, 'train'),
  ('jadavpur_rail', 'Jadavpur Railway Station', 22.4968, 88.3732, 'train'),

  ('dakshineswar_metro', 'Dakshineswar Metro', 22.6542, 88.3568, 'metro'),
  ('baranagar_metro', 'Baranagar Metro', 22.6431, 88.3782, 'metro'),
  ('noapara_metro', 'Noapara Metro', 22.6397, 88.3935, 'metro'),
  ('dum_dum_metro', 'Dum Dum Metro', 22.6212, 88.3929, 'metro'),
  ('shyambazar_metro', 'Shyambazar Metro', 22.6015, 88.3728, 'metro'),
  ('shovabazar_metro', 'Shovabazar Sutanuti Metro', 22.5960, 88.3652, 'metro'),
  ('girish_park_metro', 'Girish Park Metro', 22.5872, 88.3635, 'metro'),
  ('mg_road_metro', 'Mahatma Gandhi Road Metro', 22.5808, 88.3627, 'metro'),
  ('central_metro', 'Central Metro', 22.5724, 88.3592, 'metro'),
  ('chandni_chowk_metro', 'Chandni Chowk Metro', 22.5669, 88.3547, 'metro'),
  ('esplanade_metro', 'Esplanade Metro', 22.5642, 88.3522, 'metro'),
  ('park_street_metro', 'Park Street Metro', 22.5548, 88.3512, 'metro'),
  ('maidan_metro', 'Maidan Metro', 22.5498, 88.3489, 'metro'),
  ('rabindra_sadan_metro', 'Rabindra Sadan Metro', 22.5414, 88.3474, 'metro'),
  ('kalighat_metro', 'Kalighat Metro', 22.5177, 88.3461, 'metro'),
  ('tollygunge_metro', 'Mahanayak Uttam Kumar (Tollygunge) Metro', 22.4988, 88.3452, 'metro')
ON CONFLICT (slug) DO UPDATE
SET name = EXCLUDED.name,
    latitude = EXCLUDED.latitude,
    longitude = EXCLUDED.longitude,
    transport_type = EXCLUDED.transport_type;

-- 3. SEED ALL 10 ROUTES -------------------------------------------------------
INSERT INTO public.bus_routes (
  id, slug, route_name, bus_id, direction, transport_type, fare, avg_speed_kmh, frequency_min, description
)
VALUES
  (
    '56000000-0000-4000-8000-000000000156',
    'bus_56',
    'Bus 56',
    '56000000-0000-4000-8000-000000000056',
    'Salkia – Howrah – Esplanade – Park Street',
    'bus',
    15,
    20,
    8,
    'Salkia – Howrah – Esplanade – Park Street'
  ),
  (
    '56000000-0000-4000-8000-000000000157',
    'bus_230',
    'Bus 230',
    '56000000-0000-4000-8000-000000000230',
    'Bally – Dakshineswar – Shyambazar – Esplanade',
    'bus',
    18,
    21,
    12,
    'Bally – Dakshineswar – Shyambazar – Esplanade'
  ),
  (
    '56000000-0000-4000-8000-000000000158',
    'bus_12c',
    'Bus 12C',
    '56000000-0000-4000-8000-00000000012c',
    'Howrah – Esplanade – Park Circus – Gariahat',
    'bus',
    14,
    19,
    10,
    'Howrah – Esplanade – Park Circus – Gariahat'
  ),
  (
    '56000000-0000-4000-8000-000000000159',
    'bus_30c',
    'Bus 30C',
    '56000000-0000-4000-8000-00000000030c',
    'Salkia – Shyambazar – Sealdah – Esplanade',
    'bus',
    20,
    18,
    14,
    'Salkia – Shyambazar – Sealdah – Esplanade'
  ),
  (
    '56000000-0000-4000-8000-000000000160',
    'bus_215a',
    'Bus 215A',
    '56000000-0000-4000-8000-00000000215a',
    'Howrah – Sealdah – Ultadanga – Salt Lake Karunamoyee',
    'bus',
    22,
    22,
    12,
    'Howrah – Sealdah – Ultadanga – Salt Lake Karunamoyee'
  ),
  (
    '56000000-0000-4000-8000-000000000161',
    'bus_s12',
    'Bus S12',
    '56000000-0000-4000-8000-000000000512',
    'Howrah Maidan – Esplanade – Park Circus – Jadavpur 8B',
    'bus',
    20,
    22,
    15,
    'Howrah Maidan – Esplanade – Park Circus – Jadavpur 8B'
  ),
  (
    '56000000-0000-4000-8000-000000000162',
    'bus_47b',
    'Bus 47B',
    '56000000-0000-4000-8000-00000000047b',
    'Shyambazar – Ultadanga – Ballygunge – Tollygunge',
    'bus',
    20,
    20,
    15,
    'Shyambazar – Ultadanga – Ballygunge – Tollygunge'
  ),
  (
    '56000000-0000-4000-8000-000000000163',
    'train_howrah_local',
    'Howrah–Bandel Local',
    NULL,
    'Bally – Belur – Liluah – Salkia – Howrah Jn',
    'train',
    5,
    42,
    12,
    'Suburban Rail: Bally – Belur – Liluah – Salkia – Howrah Jn'
  ),
  (
    '56000000-0000-4000-8000-000000000164',
    'train_sealdah_south',
    'Sealdah South Local',
    NULL,
    'Sealdah – Park Circus – Ballygunge – Jadavpur',
    'train',
    5,
    40,
    10,
    'Suburban Rail: Sealdah – Park Circus – Ballygunge – Jadavpur'
  ),
  (
    '56000000-0000-4000-8000-000000000165',
    'metro_blue_line',
    'Metro Blue Line',
    NULL,
    'Dakshineswar – Shyambazar – Esplanade – Tollygunge',
    'metro',
    20,
    34,
    6,
    'Dakshineswar – Shyambazar – Esplanade – Tollygunge'
  )
ON CONFLICT (slug) DO UPDATE
SET route_name = EXCLUDED.route_name,
    bus_id = EXCLUDED.bus_id,
    direction = EXCLUDED.direction,
    transport_type = EXCLUDED.transport_type,
    fare = EXCLUDED.fare,
    avg_speed_kmh = EXCLUDED.avg_speed_kmh,
    frequency_min = EXCLUDED.frequency_min,
    description = EXCLUDED.description;

-- 4. SEED ROUTE STOPS IN EXACT ORDER ------------------------------------------
WITH route_stop_map(route_slug, stop_slug, stop_order) AS (
  VALUES
    -- Bus 56
    ('bus_56', 'salkia_school', 1),
    ('bus_56', 'golabari', 2),
    ('bus_56', 'howrah_maidan_bus', 3),
    ('bus_56', 'howrah_station_bus', 4),
    ('bus_56', 'howrah_bridge', 5),
    ('bus_56', 'burrabazar', 6),
    ('bus_56', 'bbd_bag', 7),
    ('bus_56', 'esplanade_bus', 8),
    ('bus_56', 'park_street_bus', 9),
    -- Bus 230
    ('bus_230', 'bally_khal', 1),
    ('bus_230', 'dakshineswar_bus', 2),
    ('bus_230', 'dunlop_bus', 3),
    ('bus_230', 'baranagar_bus', 4),
    ('bus_230', 'shyambazar_bus', 5),
    ('bus_230', 'mg_road_bus', 6),
    ('bus_230', 'central_bus', 7),
    ('bus_230', 'esplanade_bus', 8),
    -- Bus 12C
    ('bus_12c', 'howrah_station_bus', 1),
    ('bus_12c', 'howrah_bridge', 2),
    ('bus_12c', 'bbd_bag', 3),
    ('bus_12c', 'esplanade_bus', 4),
    ('bus_12c', 'park_street_bus', 5),
    ('bus_12c', 'park_circus_bus', 6),
    ('bus_12c', 'ballygunge_bus', 7),
    ('bus_12c', 'gariahat_bus', 8),
    -- Bus 30C
    ('bus_30c', 'salkia_school', 1),
    ('bus_30c', 'golabari', 2),
    ('bus_30c', 'shyambazar_bus', 3),
    ('bus_30c', 'sealdah_bus', 4),
    ('bus_30c', 'esplanade_bus', 5),
    -- Bus 215A
    ('bus_215a', 'howrah_station_bus', 1),
    ('bus_215a', 'burrabazar', 2),
    ('bus_215a', 'mg_road_bus', 3),
    ('bus_215a', 'sealdah_bus', 4),
    ('bus_215a', 'ultadanga_bus', 5),
    ('bus_215a', 'karunamoyee_bus', 6),
    -- Bus S12
    ('bus_s12', 'howrah_maidan_bus', 1),
    ('bus_s12', 'howrah_station_bus', 2),
    ('bus_s12', 'esplanade_bus', 3),
    ('bus_s12', 'park_circus_bus', 4),
    ('bus_s12', 'jadavpur_bus', 5),
    -- Bus 47B
    ('bus_47b', 'shyambazar_bus', 1),
    ('bus_47b', 'ultadanga_bus', 2),
    ('bus_47b', 'park_circus_bus', 3),
    ('bus_47b', 'ballygunge_bus', 4),
    ('bus_47b', 'gariahat_bus', 5),
    ('bus_47b', 'tollygunge_bus', 6),
    -- Howrah-Bandel Local
    ('train_howrah_local', 'bally_rail', 1),
    ('train_howrah_local', 'belur_rail', 2),
    ('train_howrah_local', 'liluah_rail', 3),
    ('train_howrah_local', 'salkia_rail_halt', 4),
    ('train_howrah_local', 'howrah_rail', 5),
    -- Sealdah South Local
    ('train_sealdah_south', 'sealdah_rail', 1),
    ('train_sealdah_south', 'park_circus_rail', 2),
    ('train_sealdah_south', 'ballygunge_rail', 3),
    ('train_sealdah_south', 'jadavpur_rail', 4),
    -- Metro Blue Line
    ('metro_blue_line', 'dakshineswar_metro', 1),
    ('metro_blue_line', 'baranagar_metro', 2),
    ('metro_blue_line', 'noapara_metro', 3),
    ('metro_blue_line', 'dum_dum_metro', 4),
    ('metro_blue_line', 'shyambazar_metro', 5),
    ('metro_blue_line', 'shovabazar_metro', 6),
    ('metro_blue_line', 'girish_park_metro', 7),
    ('metro_blue_line', 'mg_road_metro', 8),
    ('metro_blue_line', 'central_metro', 9),
    ('metro_blue_line', 'chandni_chowk_metro', 10),
    ('metro_blue_line', 'esplanade_metro', 11),
    ('metro_blue_line', 'park_street_metro', 12),
    ('metro_blue_line', 'maidan_metro', 13),
    ('metro_blue_line', 'rabindra_sadan_metro', 14),
    ('metro_blue_line', 'kalighat_metro', 15),
    ('metro_blue_line', 'tollygunge_metro', 16)
)
INSERT INTO public.route_stops (route_id, stop_id, stop_order)
SELECT br.id, bs.id, rsm.stop_order
FROM route_stop_map rsm
JOIN public.bus_routes br ON br.slug = rsm.route_slug
JOIN public.bus_stops bs ON bs.slug = rsm.stop_slug
ON CONFLICT (route_id, stop_order) DO UPDATE
SET stop_id = EXCLUDED.stop_id;

-- 5. SAMPLE OFFICIAL SERVICE NOTICE -------------------------------------------
INSERT INTO public.disruptions (id, route_id, bus_id, title, description, severity, source, is_active)
VALUES (
  '56000000-0000-4000-8000-000000000901',
  '56000000-0000-4000-8000-000000000156',
  '56000000-0000-4000-8000-000000000056',
  'Peak-hour congestion near Howrah Bridge',
  'Morning lane maintenance on Rabindra Setu may add 5–8 minutes for buses heading toward BBD Bag and Esplanade.',
  'warning',
  'official',
  true
)
ON CONFLICT (id) DO NOTHING;
