import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { escapeHtml } from '../utils/sanitize';

/**
 * Interactive Leaflet map displaying bus route polyline, ordered stops, and
 * smoothly animated, heading-rotated bus marker in strict purple-on-black theme.
 */
export default function MapView({
  stops,
  routePath,
  busPosition,
  heading = 0,
  selectedStopId,
  onSelectStop,
  busStatus = 'Live',
  busNumber = 'Bus 56',
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const haloPolylineRef = useRef(null);
  const polylineRef = useRef(null);
  const busMarkerRef = useRef(null);
  const stopMarkersRef = useRef([]);
  const prevPosRef = useRef(busPosition);
  const animFrameRef = useRef(null);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return undefined;

    const initialCenter = busPosition || routePath?.[0] || [22.585, 88.347];
    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: 13,
      zoomControl: true,
      zoomAnimation: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const haloPolyline = L.polyline(routePath || [], {
      color: '#C084FC',
      weight: 10,
      opacity: 0.24,
      lineJoin: 'round',
    }).addTo(map);

    const polyline = L.polyline(routePath || [], {
      color: '#A855F7',
      weight: 5,
      opacity: 0.92,
      lineJoin: 'round',
    }).addTo(map);

    if (routePath && routePath.length > 0) {
      map.fitBounds(polyline.getBounds(), { padding: [36, 36], animate: false });
    }

    if (busPosition) {
      const busMarker = L.marker(busPosition, {
        icon: createBusIcon(busStatus, heading, busNumber),
        zIndexOffset: 1000,
      })
        .addTo(map)
        .bindPopup(`<strong>${escapeHtml(busNumber)}</strong><br/>Tracking corridor`);
      busMarkerRef.current = busMarker;
    }

    mapRef.current = map;
    haloPolylineRef.current = haloPolyline;
    polylineRef.current = polyline;
    prevPosRef.current = busPosition;

    const resizeTimer = setTimeout(() => {
      if (mapRef.current) {
        map.invalidateSize(false);
      }
    }, 150);

    return () => {
      clearTimeout(resizeTimer);
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      map.stop();
      map.remove();
      mapRef.current = null;
      haloPolylineRef.current = null;
      polylineRef.current = null;
      busMarkerRef.current = null;
      stopMarkersRef.current = [];
    };
  }, []);

  // Update polyline and fit bounds when switching bus routes
  useEffect(() => {
    const map = mapRef.current;
    const polyline = polylineRef.current;
    const haloPolyline = haloPolylineRef.current;
    if (!map || !polyline) return;

    if (routePath && routePath.length > 0) {
      haloPolyline?.setLatLngs(routePath);
      polyline.setLatLngs(routePath);
      map.fitBounds(polyline.getBounds(), { padding: [36, 36], animate: false });
    } else {
      haloPolyline?.setLatLngs([]);
      polyline.setLatLngs([]);
    }
  }, [routePath]);

  // Render / update stop markers when stops or selectedStopId changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    stopMarkersRef.current.forEach((marker) => marker.remove());
    stopMarkersRef.current = [];

    stops.forEach((stop, index) => {
      const orderNum = stop.order || index + 1;
      const isSelected = stop.id === selectedStopId;
      const isFirst = orderNum === 1;
      const isLast = orderNum === stops.length;
      const coords = stop.coords || [stop.lat, stop.lng];

      const stopIcon = L.divIcon({
        className: 'custom-stop-marker',
        iconSize: [28, 28],
        iconAnchor: [14, 14],
        html: `<div style="
          width: 26px;
          height: 26px;
          border-radius: 9999px;
          background: ${isSelected ? '#A855F7' : isLast ? '#C084FC' : '#120F1C'};
          color: ${isSelected || isLast ? '#0B0912' : '#F5F0FF'};
          border: 2.5px solid ${isSelected ? '#F5F0FF' : isLast ? '#F5F0FF' : '#A855F7'};
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 11px;
          font-weight: 800;
          box-shadow: 0 2px 10px rgba(168, 85, 247, 0.45);
        ">${orderNum}</div>`,
      });

      const marker = L.marker(coords, { icon: stopIcon }).addTo(map);
      marker.bindPopup(
        `<div style="font-family: DM Sans, sans-serif; min-width: 150px;">
          <div style="font-weight: 700; color: #F5F0FF;">${orderNum}. ${escapeHtml(stop.name)}</div>
          <div style="font-size: 12px; color: rgba(245, 240, 255, 0.72); margin-top: 2px;">${escapeHtml(stop.area || '')}</div>
          <div style="font-size: 12px; color: #C084FC; margin-top: 4px; font-weight: 600;">
            ${isFirst ? 'Origin Stop' : isLast ? 'Destination Terminus' : `Scheduled: ${escapeHtml(stop.scheduledTime || '')}`}
          </div>
        </div>`
      );

      marker.on('click', () => {
        if (onSelectStop) {
          onSelectStop(stop.id);
        }
      });

      stopMarkersRef.current.push(marker);
    });
  }, [stops, selectedStopId, onSelectStop]);

  // Smoothly animate bus marker between previous position and new position, rotating by heading
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!busPosition) {
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
      }
      if (busMarkerRef.current) {
        busMarkerRef.current.remove();
        busMarkerRef.current = null;
      }
      prevPosRef.current = null;
      return;
    }

    if (!busMarkerRef.current) {
      busMarkerRef.current = L.marker(busPosition, {
        icon: createBusIcon(busStatus, heading, busNumber),
        zIndexOffset: 1000,
      })
        .addTo(map)
        .bindPopup(`<strong>${escapeHtml(busNumber)}</strong><br/>Tracking corridor`);
      prevPosRef.current = busPosition;
      return;
    }

    const marker = busMarkerRef.current;
    marker.setIcon(createBusIcon(busStatus, heading, busNumber));
    marker.setPopupContent(`<strong>${escapeHtml(busNumber)}</strong><br/>Tracking corridor`);

    const startPos = prevPosRef.current || busPosition;
    const endPos = busPosition;

    if (startPos[0] === endPos[0] && startPos[1] === endPos[1]) {
      marker.setLatLng(endPos);
      return;
    }

    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
    }

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const isLowEndDevice =
      typeof navigator !== 'undefined' &&
      ((typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency <= 4) ||
        (typeof navigator.deviceMemory === 'number' && navigator.deviceMemory <= 4));

    if (prefersReducedMotion || isLowEndDevice) {
      marker.setLatLng(endPos);
      prevPosRef.current = endPos;
      return;
    }

    const durationMs = 850;
    const startTime = performance.now();

    const step = (now) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      const lat = startPos[0] + (endPos[0] - startPos[0]) * eased;
      const lng = startPos[1] + (endPos[1] - startPos[1]) * eased;
      marker.setLatLng([lat, lng]);

      if (t < 1) {
        animFrameRef.current = requestAnimationFrame(step);
      } else {
        prevPosRef.current = endPos;
      }
    };

    animFrameRef.current = requestAnimationFrame(step);
  }, [busPosition, busStatus, heading, busNumber]);

  return (
    <div
      role="region"
      aria-label={`Interactive live map for ${busNumber}`}
      className="relative w-full h-full min-h-[340px] rounded-2xl overflow-hidden border border-[rgba(168,85,247,0.3)] bg-[#0B0912] shadow-[0_18px_48px_-14px_rgba(5,3,10,0.9)]"
    >
      <div ref={containerRef} className="w-full h-full min-h-[340px]" />
    </div>
  );
}

function createBusIcon(status, heading = 0, busNumber = 'Bus 56') {
  const isWarning = status === 'Delayed' || status === 'Delayed signal';
  const isOffline = status === 'Tracking unavailable' || status === 'Not operating';
  const bg = isOffline ? '#120F1C' : isWarning ? '#231C33' : '#A855F7';
  const fg = isOffline ? '#F5F0FF' : isWarning ? '#C084FC' : '#0B0912';
  const border = isOffline ? 'rgba(168,85,247,0.45)' : isWarning ? '#C084FC' : '#F5F0FF';
  const rotation = typeof heading === 'number' && !Number.isNaN(heading) ? heading : 0;
  const shortCode = escapeHtml(
    String(busNumber)
      .replace(/^Bus\s+/i, '')
      .slice(0, 4) || '56'
  );

  return L.divIcon({
    className: 'custom-bus-marker',
    iconSize: [48, 48],
    iconAnchor: [24, 24],
    html: `<div style="position: relative; width: 48px; height: 48px; display: flex; align-items: center; justify-content: center;">
      <div style="
        position: absolute;
        inset: 0;
        transform: rotate(${rotation}deg);
        transition: transform 0.4s ease-out;
        display: flex;
        justify-content: center;
      ">
        <div style="
          width: 0;
          height: 0;
          border-left: 6px solid transparent;
          border-right: 6px solid transparent;
          border-bottom: 8px solid ${border};
          margin-top: -2px;
        "></div>
      </div>
      <div style="
        width: 38px;
        height: 38px;
        border-radius: 12px;
        background: ${bg};
        color: ${fg};
        border: 2.5px solid ${border};
        box-shadow: 0 0 20px rgba(168, 85, 247, 0.72);
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        font-family: Plus Jakarta Sans, sans-serif;
        font-weight: 800;
        line-height: 1;
      ">
        <span style="font-size: 8px; opacity: 0.9;">BUS</span>
        <span style="font-size: 12px;">${shortCode}</span>
      </div>
    </div>`,
  });
}
