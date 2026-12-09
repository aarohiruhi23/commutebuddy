import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { getCachedStops, loadTransitDataset } from '../services/transitProvider';
import { escapeHtml } from '../utils/sanitize';

/**
 * Interactive Leaflet map for picking From or To coordinates by tapping.
 */
export default function MapLocationPicker({ activeTarget, fromPoint, toPoint, onPickLocation }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);
  const onPickRef = useRef(onPickLocation);
  const activeTargetRef = useRef(activeTarget);

  useEffect(() => {
    onPickRef.current = onPickLocation;
  }, [onPickLocation]);

  useEffect(() => {
    activeTargetRef.current = activeTarget;
  }, [activeTarget]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return undefined;

    const map = L.map(containerRef.current, {
      center: [22.578, 88.352],
      zoom: 12,
      zoomControl: true,
      zoomAnimation: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const stopLayer = L.layerGroup().addTo(map);
    const drawStops = (stops) => {
      stopLayer.clearLayers();
      stops.forEach((stop) => {
        L.circleMarker([stop.lat, stop.lng], {
          radius: 4,
          color: '#C084FC',
          fillColor: '#120F1C',
          fillOpacity: 0.95,
          weight: 1.5,
        })
          .addTo(stopLayer)
          .bindTooltip(`${escapeHtml(stop.name)} (${escapeHtml(stop.type)})`);
      });
    };

    drawStops(getCachedStops());
    let active = true;
    loadTransitDataset().then((dataset) => {
      if (active && dataset?.stops?.length) {
        drawStops(dataset.stops);
      }
    });

    map.on('click', (event) => {
      const { lat, lng } = event.latlng;
      if (onPickRef.current) {
        onPickRef.current(activeTargetRef.current, lat, lng);
      }
    });

    mapRef.current = map;
    const timer = setTimeout(() => {
      if (mapRef.current) {
        map.invalidateSize(false);
      }
    }, 120);

    return () => {
      active = false;
      clearTimeout(timer);
      map.stop();
      map.remove();
      mapRef.current = null;
      markersRef.current = [];
    };
  }, []);

  // Update From & To pins
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    if (fromPoint?.lat != null && fromPoint?.lng != null) {
      const fromMarker = L.marker([fromPoint.lat, fromPoint.lng], {
        icon: createPinIcon('From', '#A855F7', '#0B0912'),
      })
        .addTo(map)
        .bindPopup(`<strong>From:</strong> ${escapeHtml(fromPoint.name)}`);
      markersRef.current.push(fromMarker);
    }

    if (toPoint?.lat != null && toPoint?.lng != null) {
      const toMarker = L.marker([toPoint.lat, toPoint.lng], {
        icon: createPinIcon('To', '#C084FC', '#0B0912'),
      })
        .addTo(map)
        .bindPopup(`<strong>To:</strong> ${escapeHtml(toPoint.name)}`);
      markersRef.current.push(toMarker);
    }
  }, [fromPoint, toPoint]);

  return (
    <div
      role="region"
      aria-label="Interactive map location picker"
      className="w-full h-72 sm:h-80 rounded-2xl overflow-hidden border border-[rgba(168,85,247,0.28)] bg-[#0B0912]"
    >
      <div ref={containerRef} className="w-full h-full" />
    </div>
  );
}

function createPinIcon(label, bg, ink) {
  return L.divIcon({
    className: 'custom-stop-marker',
    iconSize: [52, 28],
    iconAnchor: [26, 14],
    html: `<div style="
      padding: 4px 8px;
      border-radius: 10px;
      background: ${bg};
      color: ${ink};
      border: 2px solid #F5F0FF;
      font-family: Plus Jakarta Sans, sans-serif;
      font-size: 11px;
      font-weight: 800;
      text-align: center;
      box-shadow: 0 4px 14px rgba(168, 85, 247, 0.55);
    ">${label}</div>`,
  });
}
