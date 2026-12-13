/** Distance, ETA and optional OSRM routing shared by tracking screens. */

const EARTH_RADIUS_KM = 6371;
const toRad = (value) => (value * Math.PI) / 180;

// Point this at a self-hosted OSRM instance for fully offline LAN routing.
const ROUTING_BASE_URL = (
  import.meta.env.VITE_ROUTING_URL || "https://router.project-osrm.org"
).replace(/\/+$/, "");
// Straight-line distance underestimates real roads; this factor keeps the
// offline estimate honest without pretending to be turn-by-turn routing.
const ROAD_FACTOR = Math.max(1, Number(import.meta.env.VITE_ROAD_FACTOR || 1.3));

export function haversineKm(from, to) {
  if (!from || !to || !Number.isFinite(from.lat) || !Number.isFinite(to.lat)) return 0;
  const dLat = toRad(to.lat - from.lat);
  const dLng = toRad(to.lng - from.lng);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(from.lat)) * Math.cos(toRad(to.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

export function estimateEtaMinutes(distanceKm, averageSpeedKmh = 28) {
  if (!distanceKm || distanceKm <= 0) return 0;
  return Math.max(1, Math.round((distanceKm / averageSpeedKmh) * 60));
}

export function formatDistance(km) {
  const value = Number(km || 0);
  if (value < 1) return `${Math.round(value * 1000)} m`;
  return `${value.toFixed(1)} km`;
}

export function formatDuration(minutes) {
  const total = Math.max(0, Math.round(Number(minutes) || 0));
  if (total < 60) return `${total} min`;
  const hours = Math.floor(total / 60);
  return `${hours} h ${total % 60} min`;
}

/** Straight-line fallback with a road factor when routing is unreachable. */
export function fallbackRoute(from, to) {
  const distanceKm = haversineKm(from, to) * ROAD_FACTOR;
  return {
    points: [from, to].filter(Boolean),
    distanceKm,
    durationMinutes: estimateEtaMinutes(distanceKm),
    estimated: true,
  };
}

/**
 * Fetches a real driving route from the public OSRM demo server. Returns null
 * when offline or rate-limited so callers can fall back to a straight line and
 * the locally estimated distance.
 */
export async function fetchDrivingRoute(from, to, { signal } = {}) {
  if (!from || !to) return null;
  if (![from.lat, from.lng, to.lat, to.lng].every(Number.isFinite)) return null;
  try {
    const url = `${ROUTING_BASE_URL}/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson`;
    const response = await fetch(url, { signal });
    if (!response.ok) return null;
    const data = await response.json();
    const route = data?.routes?.[0];
    if (!route?.geometry?.coordinates?.length) return null;
    return {
      distanceKm: route.distance / 1000,
      durationMinutes: route.duration / 60,
      points: route.geometry.coordinates.map(([lng, lat]) => ({ lat, lng })),
    };
  } catch {
    return null;
  }
}
