import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { escapeHtml } from '../utils/sanitize';

const legPalette = ['#A855F7', '#C084FC'];

/**
 * Multi-leg Leaflet map for Route Details screen.
 * Draws each transit leg in neon purple accents and walking legs as dashed lines,
 * with markers for origin, boarding stops, changing points, and destination.
 */
export default function RouteLegMap({ journey }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || !journey || !journey.legs || journey.legs.length === 0) {
      return undefined;
    }

    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
    }

    const map = L.map(containerRef.current, {
      center: [22.58, 88.35],
      zoom: 13,
      zoomControl: true,
      zoomAnimation: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const allCoords = [];
    let transitColorIdx = 0;

    journey.legs.forEach((leg, index) => {
      const coords =
        leg.stops && leg.stops.length >= 2
          ? leg.stops.map((s) => [s.lat, s.lng])
          : [
              [leg.from.lat, leg.from.lng],
              [leg.to.lat, leg.to.lng],
            ];

      coords.forEach((c) => allCoords.push(c));

      const isWalk = leg.mode === 'walk';
      const color = isWalk
        ? 'rgba(245, 240, 255, 0.52)'
        : legPalette[transitColorIdx % legPalette.length];
      if (!isWalk) transitColorIdx += 1;

      if (!isWalk) {
        L.polyline(coords, {
          color: '#C084FC',
          weight: 9,
          opacity: 0.22,
          lineJoin: 'round',
        }).addTo(map);
      }

      L.polyline(coords, {
        color,
        weight: isWalk ? 4 : 5,
        opacity: isWalk ? 0.8 : 0.95,
        dashArray: isWalk ? '6, 8' : undefined,
        lineJoin: 'round',
      })
        .addTo(map)
        .bindPopup(
          `<strong>${isWalk ? 'Walking' : escapeHtml(leg.routeName)}</strong><br/>${escapeHtml(leg.from.name)} → ${escapeHtml(leg.to.name)}<br/>${Number(leg.durationMin)} mins`
        );

      // Add intermediate stop dots for transit legs
      if (!isWalk && leg.stops && leg.stops.length > 2) {
        leg.stops.slice(1, -1).forEach((stop) => {
          L.circleMarker([stop.lat, stop.lng], {
            radius: 4.5,
            color: '#C084FC',
            fillColor: '#120F1C',
            fillOpacity: 1,
            weight: 2,
          })
            .addTo(map)
            .bindTooltip(escapeHtml(stop.name));
        });
      }

      // Highlight boarding and changing stops
      if (!isWalk) {
        const isTransfer = journey.legs.slice(0, index).some((prev) => prev.mode !== 'walk');
        const label = isTransfer ? 'Change' : 'Board';
        const markerBg = isTransfer ? '#231C33' : '#A855F7';
        const markerInk = isTransfer ? '#C084FC' : '#0B0912';

        L.marker([leg.from.lat, leg.from.lng], {
          icon: createStopBadgeIcon(label, markerBg, markerInk),
        })
          .addTo(map)
          .bindPopup(
            `<strong>${isTransfer ? 'Changing Stop' : 'Boarding Stop'}:</strong> ${escapeHtml(leg.from.name)}<br/>Take ${escapeHtml(leg.routeName)}`
          );
      }
    });

    // Origin & Destination markers
    const firstLeg = journey.legs[0];
    const lastLeg = journey.legs[journey.legs.length - 1];

    if (firstLeg?.from) {
      L.marker([firstLeg.from.lat, firstLeg.from.lng], {
        icon: createStopBadgeIcon('Start', '#120F1C', '#F5F0FF'),
      })
        .addTo(map)
        .bindPopup(`<strong>Start:</strong> ${escapeHtml(firstLeg.from.name)}`);
    }

    if (lastLeg?.to) {
      L.marker([lastLeg.to.lat, lastLeg.to.lng], {
        icon: createStopBadgeIcon('End', '#C084FC', '#0B0912'),
      })
        .addTo(map)
        .bindPopup(`<strong>Destination:</strong> ${escapeHtml(lastLeg.to.name)}`);
    }

    if (allCoords.length > 0) {
      const bounds = L.latLngBounds(allCoords);
      map.fitBounds(bounds, { padding: [42, 42], animate: false });
    }

    mapRef.current = map;
    const timer = setTimeout(() => {
      if (mapRef.current) {
        map.invalidateSize(false);
      }
    }, 150);

    return () => {
      clearTimeout(timer);
      map.stop();
      map.remove();
      mapRef.current = null;
    };
  }, [journey]);

  return (
    <div
      role="region"
      aria-label="Interactive multi-leg route map"
      className="w-full h-[320px] sm:h-[420px] lg:h-[480px] rounded-2xl overflow-hidden border border-[rgba(168,85,247,0.28)] bg-[#0B0912]"
    >
      <div ref={containerRef} className="w-full h-full" />
    </div>
  );
}

function createStopBadgeIcon(text, bg, ink) {
  return L.divIcon({
    className: 'custom-stop-marker',
    iconSize: [58, 26],
    iconAnchor: [29, 13],
    html: `<div style="
      padding: 3px 8px;
      border-radius: 8px;
      background: ${bg};
      color: ${ink};
      border: 2px solid #C084FC;
      font-family: Plus Jakarta Sans, sans-serif;
      font-size: 11px;
      font-weight: 800;
      text-align: center;
      box-shadow: 0 4px 12px rgba(11, 9, 18, 0.75);
      white-space: nowrap;
    ">${text}</div>`,
  });
}
