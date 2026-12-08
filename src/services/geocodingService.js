/**
 * OpenStreetMap Nominatim Geocoding Service
 * ---------------------------------------------------------------------------
 * Free geocoding without API keys.
 * Enforces Nominatim's usage policy: max 1 request per second.
 */

const NOMINATIM_BASE = 'https://nominatim.openstreetmap.org';
let lastRequestTimestamp = 0;

async function waitForRateLimit() {
  const now = Date.now();
  const elapsed = now - lastRequestTimestamp;
  const minIntervalMs = 1000;
  if (elapsed < minIntervalMs) {
    await new Promise((resolve) => setTimeout(resolve, minIntervalMs - elapsed));
  }
  lastRequestTimestamp = Date.now();
}

export async function searchLocations(query, signal) {
  const trimmed = (query || '').trim();
  if (trimmed.length < 2) {
    return [];
  }

  await waitForRateLimit();

  // Bias search slightly toward Kolkata / Howrah region while allowing any India query
  const params = new URLSearchParams({
    format: 'json',
    addressdetails: '1',
    limit: '5',
    countrycodes: 'in',
    q: `${trimmed}, Kolkata`,
  });

  const response = await fetch(`${NOMINATIM_BASE}/search?${params.toString()}`, {
    signal,
    headers: {
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error('Location search service is temporarily unavailable. Please try again.');
  }

  const data = await response.json();
  if (!Array.isArray(data)) {
    return [];
  }

  return data.map((item) => {
    const shortName =
      item.name ||
      item.address?.suburb ||
      item.address?.neighbourhood ||
      item.address?.road ||
      item.display_name.split(',')[0];

    return {
      id: `nom_${item.place_id}`,
      name: shortName,
      displayName: item.display_name,
      lat: parseFloat(item.lat),
      lng: parseFloat(item.lon),
    };
  });
}

export async function reverseGeocode(lat, lng) {
  await waitForRateLimit();

  const params = new URLSearchParams({
    format: 'json',
    lat: String(lat),
    lon: String(lng),
  });

  const response = await fetch(`${NOMINATIM_BASE}/reverse?${params.toString()}`, {
    headers: {
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error('Unable to identify address for selected map coordinates.');
  }

  const data = await response.json();
  const shortName =
    data.name ||
    data.address?.suburb ||
    data.address?.neighbourhood ||
    data.address?.road ||
    data.display_name?.split(',')[0] ||
    `Map Pin (${lat.toFixed(4)}, ${lng.toFixed(4)})`;

  return {
    name: shortName,
    displayName: data.display_name || shortName,
    lat: Number(lat),
    lng: Number(lng),
  };
}
