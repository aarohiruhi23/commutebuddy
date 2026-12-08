import { useEffect, useRef } from 'react';
import L from 'leaflet';

/**
 * Interactive Leaflet map displaying Bus 56 route polyline, 8 stops, and simulated live bus marker.
 * PHASE 2 INTEGRATION (GPS & Mapbox/OSM): Feed real-time bus coordinates via props from WebSocket/Supabase.
 */
export default function MapView({
  stops,
  routePath,
  busPosition,
  selectedStopId,
  onSelectStop,
  busStatus = 'On time',
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const busMarkerRef = useRef(null);
  const stopMarkersRef = useRef([]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return undefined;

    const map = L.map(containerRef.current, {
      center: busPosition || [22.6486, 88.365],
      zoom: 12,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    // Draw route polyline
    const polyline = L.polyline(routePath, {
      color: '#2563EB',
      weight: 5,
      opacity: 0.85,
      lineJoin: 'round',
    }).addTo(map);

    map.fitBounds(polyline.getBounds(), { padding: [36, 36] });

    // Create Bus 56 live marker
    const busIcon = createBusIcon(busStatus);
    const busMarker = L.marker(busPosition, {
      icon: busIcon,
      zIndexOffset: 1000,
    })
      .addTo(map)
      .bindPopup('<strong>Bus 56 (Demo)</strong><br/>Moving toward Esplanade');

    mapRef.current = map;
    busMarkerRef.current = busMarker;

    // Ensure proper sizing after mount
    const resizeTimer = setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      busMarkerRef.current = null;
      stopMarkersRef.current = [];
    };
  }, []);

  // Render / update stop markers when selectedStopId changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    stopMarkersRef.current.forEach((marker) => marker.remove());
    stopMarkersRef.current = [];

    stops.forEach((stop) => {
      const isSelected = stop.id === selectedStopId;
      const isFirst = stop.order === 1;
      const isLast = stop.order === stops.length;

      const stopIcon = L.divIcon({
        className: 'custom-stop-marker',
        iconSize: [28, 28],
        iconAnchor: [14, 14],
        html: `<div style="
          width: 26px;
          height: 26px;
          border-radius: 9999px;
          background: ${isSelected ? '#2563EB' : isLast ? '#16A34A' : '#FFFFFF'};
          color: ${isSelected || isLast ? '#FFFFFF' : '#1E293B'};
          border: 2.5px solid ${isSelected ? '#1D4ED8' : isLast ? '#15803D' : '#2563EB'};
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 11px;
          font-weight: 700;
          box-shadow: 0 2px 6px rgba(15, 23, 42, 0.25);
        ">${stop.order}</div>`,
      });

      const marker = L.marker(stop.coords, { icon: stopIcon }).addTo(map);
      marker.bindPopup(
        `<div style="font-family: DM Sans, sans-serif; min-width: 150px;">
          <div style="font-weight: 700; color: #0F172A;">${stop.order}. ${stop.name}</div>
          <div style="font-size: 12px; color: #475569; margin-top: 2px;">${stop.area}</div>
          <div style="font-size: 12px; color: #2563EB; margin-top: 4px; font-weight: 600;">
            ${isFirst ? 'Origin Stop' : isLast ? 'Destination Terminus' : `Scheduled: ${stop.scheduledTime}`}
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

  // Move live bus marker smoothly when busPosition or status updates
  useEffect(() => {
    const marker = busMarkerRef.current;
    if (!marker || !busPosition) return;
    marker.setLatLng(busPosition);
    marker.setIcon(createBusIcon(busStatus));
  }, [busPosition, busStatus]);

  return (
    <div className="relative w-full h-full min-h-[340px] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900">
      <div ref={containerRef} className="w-full h-full min-h-[340px]" />
    </div>
  );
}

function createBusIcon(status) {
  const bg = status === 'Delayed' ? '#EA580C' : '#2563EB';
  return L.divIcon({
    className: 'custom-bus-marker',
    iconSize: [44, 44],
    iconAnchor: [22, 22],
    html: `<div style="
      width: 42px;
      height: 42px;
      border-radius: 14px;
      background: ${bg};
      color: #FFFFFF;
      border: 3px solid #FFFFFF;
      box-shadow: 0 6px 16px rgba(15, 23, 42, 0.35);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      font-family: Plus Jakarta Sans, sans-serif;
      font-weight: 800;
      font-size: 11px;
      line-height: 1;
    ">
      <span style="font-size: 9px; opacity: 0.9;">BUS</span>
      <span style="font-size: 13px;">56</span>
    </div>`,
  });
}
