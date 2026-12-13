import { useEffect, useState } from "react";
import { FiHeart, FiMapPin, FiPlus, FiTrash2 } from "react-icons/fi";
import { toast } from "react-toastify";
import {
  createSavedLocation,
  deleteSavedLocation,
  listFavourites,
  listSavedLocations,
  removeFavourite,
} from "../../services/riderExtrasService";

const cardClass =
  "relative mt-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-3d-sm dark:border-slate-800 dark:bg-slate-900";

export function SavedLocationsCard() {
  const [locations, setLocations] = useState([]);
  const [form, setForm] = useState({ label: "", address: "" });
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      const data = await listSavedLocations();
      setLocations(data.locations || []);
    } catch {
      setLocations([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const add = async (event) => {
    event.preventDefault();
    if (!form.label.trim() || !form.address.trim()) {
      toast.error("Add a label and an address.");
      return;
    }
    setSaving(true);
    try {
      let coords = {};
      try {
        if (navigator.geolocation) {
          const position = await new Promise((resolve, reject) =>
            navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 6000 })
          );
          coords = { lat: position.coords.latitude, lng: position.coords.longitude };
        }
      } catch {
        // Coordinates are optional; the address still saves.
      }
      await createSavedLocation({ ...form, ...coords });
      setForm({ label: "", address: "" });
      toast.success("Location saved for faster booking.");
      await load();
    } catch (error) {
      toast.error(error?.response?.data?.message || "Could not save this location.");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id) => {
    try {
      await deleteSavedLocation(id);
      setLocations((current) => current.filter((item) => item._id !== id));
      toast.success("Saved location removed.");
    } catch {
      toast.error("Could not remove the location.");
    }
  };

  return (
    <section className={cardClass}>
      <div className="flex items-center gap-2 text-lg font-extrabold text-slate-950 dark:text-white">
        <span className="rounded-lg bg-emerald-50 p-2 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"><FiMapPin size={16} /></span>
        Saved locations
      </div>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
        Reuse your home, office or favourite pickup points when booking.
      </p>

      <form onSubmit={add} className="mt-4 grid gap-2 sm:grid-cols-[8rem_1fr_auto]">
        <input
          value={form.label}
          onChange={(event) => setForm((current) => ({ ...current, label: event.target.value }))}
          maxLength={80}
          placeholder="Label (Home)"
          aria-label="Location label"
          className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
        />
        <input
          value={form.address}
          onChange={(event) => setForm((current) => ({ ...current, address: event.target.value }))}
          maxLength={300}
          placeholder="Address or landmark"
          aria-label="Location address"
          className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
        />
        <button type="submit" disabled={saving} className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-slate-950 px-3.5 text-xs font-bold text-white disabled:opacity-50 dark:bg-white dark:text-slate-950">
          <FiPlus size={13} /> {saving ? "Saving…" : "Add"}
        </button>
      </form>

      <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
        {loading ? (
          <li className="py-3 text-xs text-slate-400">Loading saved locations…</li>
        ) : locations.length === 0 ? (
          <li className="py-3 text-xs text-slate-400">No saved locations yet.</li>
        ) : (
          locations.map((location) => (
            <li key={location._id} className="flex items-center gap-2 py-2.5">
              <FiMapPin className="shrink-0 text-emerald-500" size={13} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-slate-800 dark:text-slate-100">{location.label}</p>
                <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{location.address}</p>
              </div>
              <button type="button" onClick={() => remove(location._id)} aria-label={`Remove ${location.label}`} className="grid h-8 w-8 place-items-center rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10">
                <FiTrash2 size={13} />
              </button>
            </li>
          ))
        )}
      </ul>
    </section>
  );
}

export function FavouritesCard() {
  const [favourites, setFavourites] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    listFavourites()
      .then((data) => setFavourites(data.favourites || []))
      .catch(() => setFavourites([]))
      .finally(() => setLoading(false));
  }, []);

  const remove = async (carId) => {
    try {
      await removeFavourite(carId);
      setFavourites((current) => current.filter((item) => String(item.car?._id) !== String(carId)));
      toast.success("Removed from favourites.");
    } catch {
      toast.error("Could not remove this car.");
    }
  };

  return (
    <section className={cardClass}>
      <div className="flex items-center gap-2 text-lg font-extrabold text-slate-950 dark:text-white">
        <span className="rounded-lg bg-rose-50 p-2 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300"><FiHeart size={16} /></span>
        Favourite cars
      </div>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
        Cars you saved while browsing. Tap the heart on any car to add it.
      </p>
      {loading ? (
        <p className="mt-4 text-xs text-slate-400">Loading favourites…</p>
      ) : favourites.length === 0 ? (
        <p className="mt-4 text-xs text-slate-400">No favourite cars yet.</p>
      ) : (
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {favourites.map((favourite) => {
            const car = favourite.car;
            if (!car) return null;
            return (
              <li key={favourite._id} className="flex items-center gap-2 rounded-xl border border-slate-200 p-2.5 dark:border-slate-700">
                {car.images?.[0]?.url ? (
                  <img src={car.images[0].url} alt="" className="h-10 w-14 shrink-0 rounded-lg object-cover" loading="lazy" />
                ) : (
                  <span className="grid h-10 w-14 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-400 dark:bg-slate-800"><FiHeart size={14} /></span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-slate-800 dark:text-slate-100">{car.brand} {car.model}</p>
                  <p className="truncate text-[10px] text-slate-400">{car.location} · ${Number(car.pricePerDay || 0).toLocaleString()}/day</p>
                </div>
                <button type="button" onClick={() => remove(car._id)} aria-label={`Remove ${car.brand} ${car.model} from favourites`} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10">
                  <FiTrash2 size={13} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
