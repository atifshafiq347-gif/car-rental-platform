import { useCallback, useEffect, useRef, useState } from "react";

const ERROR_MESSAGES = {
  1: "Location permission was denied. You can still type a location manually.",
  2: "Your location is unavailable right now. Try again or enter it manually.",
  3: "Getting your location timed out. Try again or enter it manually.",
};

/**
 * Browser geolocation with permission-aware errors. Works over HTTPS or
 * localhost, which is why LAN deployments should use the documented HTTPS
 * setup for GPS features.
 */
export default function useGeolocation({ watch = false, enabled = true } = {}) {
  const [position, setPosition] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const watchIdRef = useRef(null);
  const supported = typeof navigator !== "undefined" && "geolocation" in navigator;

  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  useEffect(() => {
    if (!enabled) return undefined;
    if (!supported) {
      setError("Geolocation is not supported by this browser. Enter the location manually.");
      return undefined;
    }
    setLoading(true);
    setError(null);

    const onSuccess = (result) => {
      setLoading(false);
      setPosition({
        lat: result.coords.latitude,
        lng: result.coords.longitude,
        accuracy: result.coords.accuracy,
        heading: result.coords.heading,
        speed: result.coords.speed,
        timestamp: result.timestamp,
      });
    };
    const onError = (geoError) => {
      setLoading(false);
      setError(ERROR_MESSAGES[geoError.code] || geoError.message || "Could not read your location.");
      setPosition(null);
    };
    const options = { enableHighAccuracy: true, timeout: 15000, maximumAge: watch ? 5000 : 30000 };

    if (watch) {
      watchIdRef.current = navigator.geolocation.watchPosition(onSuccess, onError, options);
    } else {
      navigator.geolocation.getCurrentPosition(onSuccess, onError, options);
    }

    return () => {
      if (watchIdRef.current != null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, [watch, enabled, supported, attempt]);

  return { position, error, loading, supported, retry };
}
