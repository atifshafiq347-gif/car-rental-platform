import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const MARKER_TONES = {
  driver: { color: "#047857", fill: "#10b981", radius: 10 },
  pickup: { color: "#1d4ed8", fill: "#3b82f6", radius: 8 },
  destination: { color: "#be123c", fill: "#f43f5e", radius: 8 },
  customer: { color: "#6d28d9", fill: "#8b5cf6", radius: 8 },
  default: { color: "#4338ca", fill: "#6366f1", radius: 7 },
};

function labelNode(text, font = "600 12px/1.4 Inter,system-ui,sans-serif") {
  // Leaflet renders string content with innerHTML. Use a DOM node with
  // textContent so driver/car names can never become markup (stored XSS).
  const node = document.createElement("div");
  node.style.font = font;
  node.textContent = String(text ?? "");
  return node;
}

/**
 * Leaflet + OpenStreetMap map that works without API keys. Uses circle
 * markers so no image asset paths can break in production builds.
 */
export default function MapView({
  center = { lat: 31.5204, lng: 74.3587 },
  zoom = 13,
  markers = [],
  route = [],
  onMapClick,
  className = "",
  height = "320px",
  interactive = true,
  fitToMarkers = true,
  follow = true,
  ariaLabel = "Map",
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const overlaysRef = useRef(null);
  const clickRef = useRef(onMapClick);
  const lastFitKeyRef = useRef("");

  useEffect(() => {
    clickRef.current = onMapClick;
  }, [onMapClick]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return undefined;
    const map = L.map(containerRef.current, {
      zoomControl: interactive,
      dragging: interactive,
      scrollWheelZoom: interactive,
      doubleClickZoom: interactive,
      attributionControl: true,
    }).setView([center.lat, center.lng], zoom);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);
    overlaysRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const resize = () => map.invalidateSize({ animate: false });
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
    observer?.observe(containerRef.current);
    const timer = window.setTimeout(resize, 120);

    return () => {
      window.clearTimeout(timer);
      observer?.disconnect();
      map.remove();
      mapRef.current = null;
      overlaysRef.current = null;
    };
    // The map is created once; marker/center updates are handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return undefined;
    const handler = (event) => clickRef.current?.({ lat: event.latlng.lat, lng: event.latlng.lng });
    map.on("click", handler);
    return () => map.off("click", handler);
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const overlays = overlaysRef.current;
    if (!map || !overlays) return;

    overlays.clearLayers();
    const points = [];

    for (const marker of markers) {
      const lat = Number(marker.lat);
      const lng = Number(marker.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
      const tone = MARKER_TONES[marker.type] || MARKER_TONES.default;
      const circle = L.circleMarker([lat, lng], {
        radius: marker.radius || tone.radius,
        color: tone.color,
        fillColor: tone.fill,
        fillOpacity: 0.92,
        weight: 3,
      }).addTo(overlays);
      if (marker.label) {
        circle.bindPopup(labelNode(marker.label));
      }
      if (marker.type === "driver") {
        circle.bindTooltip(labelNode(marker.label || "Driver"), { permanent: false, direction: "top" });
      }
      points.push([lat, lng]);
    }

    const routePoints = route
      .map((point) => [Number(point.lat), Number(point.lng)])
      .filter(([lat, lng]) => Number.isFinite(lat) && Number.isFinite(lng));
    if (routePoints.length > 1) {
      L.polyline(routePoints, {
        color: "#4f46e5",
        weight: 5,
        opacity: 0.72,
        lineCap: "round",
      }).addTo(overlays);
      points.push(...routePoints);
    }

    if (fitToMarkers && points.length) {
      const fitKey = `${points.length}:${markers.map((marker) => marker.type).join(",")}`;
      if (fitKey !== lastFitKeyRef.current) {
        lastFitKeyRef.current = fitKey;
        map.fitBounds(L.latLngBounds(points), { padding: [34, 34], maxZoom: 16 });
      } else if (follow) {
        map.panTo(points[0], { animate: true, duration: 0.6 });
      }
    } else {
      map.setView([center.lat, center.lng], zoom);
    }
  }, [markers, route, center, zoom, fitToMarkers, follow]);

  return (
    <div
      ref={containerRef}
      role="application"
      aria-label={ariaLabel}
      className={`relative z-0 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800 ${className}`}
      style={{ height, minHeight: height }}
    />
  );
}
