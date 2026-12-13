import { useState } from "react";
import { FiCrosshair, FiMapPin, FiSearch } from "react-icons/fi";
import MapView from "./MapView";

const NOMINATIM = "https://nominatim.openstreetmap.org";

function errorMessage(error) {
  if (!error) return "";
  if (error.code === 1) return "Location permission denied. Type an address or pick a point on the map instead.";
  if (error.code === 2) return "Your location is unavailable. Type an address or pick a point on the map.";
  if (error.code === 3) return "Location request timed out. Try again or select manually.";
  return error.message || "Could not read your location.";
}

/**
 * Address search + map picker used for pickup and destination points.
 * Falls back to manual entry when GPS is unavailable (HTTP LAN, denied
 * permission, or a device without geolocation).
 */
export default function LocationPicker({
  label = "Location",
  value = {},
  onChange,
  placeholder = "Search an address or landmark…",
  savedLocations = [],
  required = false,
  hint = "",
}) {
  const [query, setQuery] = useState(value.address || "");
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState("");

  const update = (next) => onChange?.({ ...value, ...next });

  const search = async (event) => {
    event?.preventDefault();
    const term = query.trim();
    if (term.length < 3) {
      setError("Type at least 3 characters to search.");
      return;
    }
    setSearching(true);
    setError("");
    try {
      const response = await fetch(
        `${NOMINATIM}/search?format=jsonv2&limit=5&addressdetails=0&q=${encodeURIComponent(term)}`
      );
      if (!response.ok) throw new Error("Search service unavailable");
      const data = await response.json();
      setResults(Array.isArray(data) ? data : []);
      if (!data?.length) setError("No places found. Try a different search or pick a point on the map.");
    } catch {
      setError("Address search is unavailable right now. You can still type the address manually.");
    } finally {
      setSearching(false);
    }
  };

  const reverseGeocode = async (lat, lng) => {
    try {
      const response = await fetch(`${NOMINATIM}/reverse?format=jsonv2&lat=${lat}&lon=${lng}`);
      if (!response.ok) throw new Error("reverse failed");
      const data = await response.json();
      return data?.display_name || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
    } catch {
      return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
    }
  };

  const choosePoint = async ({ lat, lng }, address) => {
    const nextAddress = address || (await reverseGeocode(lat, lng));
    setQuery(nextAddress);
    update({ address: nextAddress, lat, lng });
    setResults([]);
    setError("");
  };

  const locate = () => {
    if (!navigator.geolocation) {
      setError("This browser does not support geolocation. Select the point on the map instead.");
      return;
    }
    setLocating(true);
    setError("");
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        await choosePoint({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
        setLocating(false);
      },
      (geoError) => {
        setError(errorMessage(geoError));
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 }
    );
  };

  const marker =
    Number.isFinite(value.lat) && Number.isFinite(value.lng)
      ? [{ lat: value.lat, lng: value.lng, label: value.address || label, type: "pickup" }]
      : [];

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
        <button
          type="button"
          onClick={locate}
          disabled={locating}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-600 transition hover:border-indigo-300 hover:text-indigo-700 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
        >
          <FiCrosshair size={12} /> {locating ? "Locating…" : "Use my location"}
        </button>
      </div>

      <form onSubmit={search} className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <FiSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
          <input
            type="text"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              update({ address: event.target.value, lat: undefined, lng: undefined });
            }}
            placeholder={placeholder}
            aria-label={label}
            className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </div>
        <button
          type="submit"
          disabled={searching}
          className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-slate-950 px-3.5 text-xs font-bold text-white transition hover:bg-slate-800 disabled:opacity-50 dark:bg-white dark:text-slate-950"
        >
          {searching ? "Searching…" : "Search"}
        </button>
      </form>

      {error && (
        <p role="status" className="rounded-lg bg-amber-50 px-3 py-2 text-[11px] font-medium leading-4 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
          {error}
        </p>
      )}

      {results.length > 0 && (
        <ul className="max-h-44 space-y-1 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 dark:border-slate-700 dark:bg-slate-900">
          {results.map((result) => (
            <li key={result.place_id}>
              <button
                type="button"
                onClick={() => choosePoint({ lat: Number(result.lat), lng: Number(result.lon) }, result.display_name)}
                className="flex w-full items-start gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <FiMapPin className="mt-0.5 shrink-0 text-indigo-500" size={13} />
                <span className="line-clamp-2">{result.display_name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {savedLocations.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {savedLocations.map((location) => (
            <button
              key={location._id}
              type="button"
              onClick={() => choosePoint({ lat: location.lat, lng: location.lng }, location.address)}
              className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-600 transition hover:border-indigo-300 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
            >
              <FiMapPin size={11} /> {location.label}
            </button>
          ))}
        </div>
      )}

      <MapView
        center={marker[0] || { lat: 31.5204, lng: 74.3587 }}
        zoom={marker.length ? 15 : 11}
        markers={marker}
        height="200px"
        onMapClick={(point) => choosePoint(point)}
        fitToMarkers={marker.length > 0}
        ariaLabel={`${label} map picker`}
      />

      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1">
          <FiMapPin size={11} />
          {Number.isFinite(value.lat) && Number.isFinite(value.lng)
            ? `${value.lat.toFixed(4)}, ${value.lng.toFixed(4)}`
            : "No map point selected yet"}
        </span>
        {hint && <span className="text-slate-400">· {hint}</span>}
      </div>
    </div>
  );
}
