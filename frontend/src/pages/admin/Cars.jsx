import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import {
  FiCheck,
  FiChevronLeft,
  FiChevronRight,
  FiEdit2,
  FiMapPin,
  FiPlus,
  FiRefreshCw,
  FiSearch,
  FiTrash2,
  FiUser,
  FiX,
} from "react-icons/fi";
import { MdDirectionsCar } from "react-icons/md";
import adminService from "../../services/adminService";
import { useCurrency } from "../../hooks/useCurrency";
import Loader from "../../components/common/Loader";
import Modal from "../../components/common/Modal";
import Button from "../../components/common/Button";
import Input from "../../components/common/Input";
import {
  EmptyState,
  FilterTabs,
  PageHeader,
  StatCard,
  StatusPill,
  Surface,
} from "../../components/panel/PanelPrimitives";
import { formatMoney } from "../../lib/format";

function imageUrl(car) {
  const first = car.images?.[0];
  if (!first) return "";
  return typeof first === "string" ? first : first.url || "";
}

const emptyForm = {
  owner: "",
  brand: "",
  model: "",
  year: String(new Date().getFullYear()),
  category: "Sedan",
  location: "",
  pricePerDay: "",
  seats: "5",
  transmission: "Automatic",
  fuelType: "Petrol",
  description: "",
  images: "",
  status: "approved",
  isAvailable: true,
};

const categories = ["Sedan", "SUV", "Hatchback", "Luxury", "Sports", "Van", "Electric"];
const selectClass =
  "w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-sm text-slate-900 shadow-sm outline-none transition hover:border-slate-400 focus:border-blue-600 focus:ring-4 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:ring-blue-900/40";

export default function Cars() {
  const currency = useCurrency();
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [status, setStatus] = useState("pending");
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [owners, setOwners] = useState([]);
  const [modal, setModal] = useState({ open: false, mode: "create", car: null });
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminService.getCars({
        status: status || undefined,
        search: appliedSearch || undefined,
        page,
        limit: 6,
      });
      setRows(data.cars || []);
      setPagination(data.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not load car listings.");
    } finally {
      setLoading(false);
    }
  }, [status, appliedSearch, page]);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);

  useEffect(() => {
    adminService
      .getOwners({ limit: 100 })
      .then((data) => setOwners(data.owners || []))
      .catch(() => setOwners([]));
  }, []);

  const decide = async (car, approved) => {
    setBusy(car._id);
    try {
      await adminService.decideCar(car._id, approved);
      toast.success(`Car ${approved ? "approved" : "rejected"}.`);
      await load();
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not update this car.");
    } finally {
      setBusy("");
    }
  };

  const remove = async (car) => {
    if (!window.confirm(`Delete ${car.brand} ${car.model}? This cannot be undone.`)) return;
    setBusy(car._id);
    try {
      await adminService.deleteCar(car._id);
      setRows((items) => items.filter((item) => item._id !== car._id));
      toast.success("Car deleted.");
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not delete this car.");
    } finally {
      setBusy("");
    }
  };

  const openCreate = () => {
    setForm({ ...emptyForm, owner: owners[0]?._id || "" });
    setModal({ open: true, mode: "create", car: null });
  };

  const openEdit = (car) => {
    setForm({
      owner: car.owner?._id || "",
      brand: car.brand || "",
      model: car.model || "",
      year: String(car.year || ""),
      category: car.category || "Sedan",
      location: car.location || "",
      pricePerDay: String(car.pricePerDay ?? ""),
      seats: String(car.seats ?? 5),
      transmission: car.transmission || "Automatic",
      fuelType: car.fuelType || "Petrol",
      description: car.description || "",
      images: (car.images || []).map((image) => image?.url || image).filter(Boolean).join("\n"),
      status: car.status || "approved",
      isAvailable: car.isAvailable !== false,
    });
    setModal({ open: true, mode: "edit", car });
  };

  const update = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));

  const saveCar = async (event) => {
    event.preventDefault();
    if (!form.brand.trim() || !form.model.trim() || !form.location.trim() || !form.pricePerDay) {
      toast.error("Brand, model, location and price per day are required.");
      return;
    }
    if (modal.mode === "create" && !form.owner) {
      toast.error("Select the owner this car belongs to.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        brand: form.brand.trim(),
        model: form.model.trim(),
        year: Number(form.year),
        category: form.category,
        location: form.location.trim(),
        pricePerDay: Number(form.pricePerDay),
        seats: Number(form.seats) || 5,
        transmission: form.transmission,
        fuelType: form.fuelType,
        description: form.description.trim(),
        status: form.status,
        isAvailable: form.isAvailable,
        images: form.images
          .split(/[\n,]/)
          .map((url) => url.trim())
          .filter(Boolean),
      };
      if (modal.mode === "create") {
        await adminService.createCar({ ...payload, owner: form.owner });
        toast.success("Car added to the platform.");
      } else {
        await adminService.updateCar(modal.car._id, payload);
        toast.success("Car updated.");
      }
      setModal({ open: false, mode: "create", car: null });
      await load();
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not save this car.");
    } finally {
      setSaving(false);
    }
  };

  const approvedCount = rows.filter((car) => car.status === "approved").length;
  const rejectedCount = rows.filter((car) => car.status === "rejected").length;
  const rangeLabel = useMemo(() => {
    if (!pagination.total) return "0 cars";
    const start = (pagination.page - 1) * (pagination.limit || 6) + 1;
    const end = Math.min(pagination.total, start + rows.length - 1);
    return `${start}–${end} of ${pagination.total} cars`;
  }, [pagination, rows.length]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Marketplace inventory"
        title="Car listings"
        description="Approve quality vehicles, edit listings, add new cars and keep the marketplace trustworthy."
      >
        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-200 hover:text-indigo-700 hover:shadow-md disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <FiRefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh
        </button>
        <Button type="button" onClick={openCreate} className="min-h-10 rounded-xl px-3.5 py-0 text-xs">
          <FiPlus size={14} /> Add new car
        </Button>
      </PageHeader>

      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <StatCard label="In view" value={pagination.total || rows.length} icon={MdDirectionsCar} tone="indigo" hint="Matching listings" />
        <StatCard label="Approved" value={approvedCount} icon={FiCheck} tone="emerald" hint="On this page" />
        <StatCard label="Rejected" value={rejectedCount} icon={FiX} tone="rose" hint="On this page" />
      </div>

      <Surface className="p-3 sm:p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <FilterTabs
            label="Listing status"
            value={status}
            onChange={(value) => {
              setLoading(true);
              setPage(1);
              setStatus(value);
            }}
            options={[
              { value: "", label: "All listings" },
              { value: "pending", label: "Pending" },
              { value: "approved", label: "Approved" },
              { value: "rejected", label: "Rejected" },
            ]}
          />
          <form
            onSubmit={(event) => {
              event.preventDefault();
              setPage(1);
              setAppliedSearch(search.trim());
            }}
            className="flex items-center gap-2"
          >
            <label className="relative block w-full sm:w-64">
              <span className="sr-only">Search cars</span>
              <FiSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search brand, model or city"
                className="h-10 w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 outline-none transition focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </label>
            <button type="submit" className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-slate-950 px-3.5 text-xs font-bold text-white dark:bg-white dark:text-slate-950">
              Search
            </button>
          </form>
        </div>
      </Surface>

      {loading ? (
        <Loader label="Loading car listings…" />
      ) : !rows.length ? (
        <EmptyState
          icon={MdDirectionsCar}
          title="No car listings here"
          description="There are no vehicles matching this search and status. Try another filter."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {rows.map((car) => {
            const src = imageUrl(car);
            return (
              <article
                key={car._id}
                className="group flex min-w-0 flex-col overflow-hidden rounded-[1.35rem] border border-slate-200/80 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:border-indigo-200 hover:shadow-xl hover:shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
              >
                <div className="relative h-40 overflow-hidden bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 sm:h-44">
                  <div className="absolute inset-0 grid place-items-center text-white/20">
                    <MdDirectionsCar className="h-16 w-16" />
                  </div>
                  {src && (
                    <img
                      loading="lazy"
                      src={src}
                      alt={`${car.brand || "Car"} ${car.model || ""}`}
                      className="relative h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                      onError={(event) => {
                        event.currentTarget.style.display = "none";
                      }}
                    />
                  )}
                  <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-slate-950/80 to-transparent" />
                  <div className="absolute left-3 top-3">
                    <StatusPill status={car.status} />
                  </div>
                  <div className="absolute bottom-3 left-3 rounded-lg bg-white/95 px-2.5 py-1 text-xs font-black text-slate-950 shadow-sm backdrop-blur">
                    {formatMoney(car.pricePerDay, currency)} <span className="text-[10px] font-semibold text-slate-500">/ day</span>
                  </div>
                  <div className="absolute bottom-3 right-3 rounded-lg bg-black/35 px-2 py-1 text-[10px] font-bold text-white backdrop-blur">
                    {car.year || "—"}
                  </div>
                </div>

                <div className="flex flex-1 flex-col p-4 sm:p-5">
                  <div className="min-w-0">
                    <h3 className="truncate text-base font-black tracking-tight text-slate-950 dark:text-white">
                      {car.brand} {car.model}
                    </h3>
                    <div className="mt-2 space-y-1.5">
                      <p className="flex items-center gap-1.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                        <FiUser size={12} className="shrink-0 text-slate-400" />
                        {car.owner?.name || car.owner?.email || "Owner not available"}
                      </p>
                      <p className="flex items-center gap-1.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                        <FiMapPin size={12} className="shrink-0 text-slate-400" />
                        {car.location || "Location not specified"}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                    <button
                      type="button"
                      disabled={busy === car._id || car.status === "approved"}
                      onClick={() => decide(car, true)}
                      className="inline-flex min-h-8 flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-[11px] font-bold text-white shadow-sm transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-35"
                    >
                      <FiCheck size={13} /> Approve
                    </button>
                    <button
                      type="button"
                      disabled={busy === car._id}
                      onClick={() => openEdit(car)}
                      className="inline-flex min-h-8 flex-1 items-center justify-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 text-[11px] font-bold text-indigo-700 transition hover:bg-indigo-100 dark:border-indigo-500/20 dark:bg-indigo-500/10 dark:text-indigo-300"
                    >
                      <FiEdit2 size={13} /> Edit
                    </button>
                    <button
                      type="button"
                      disabled={busy === car._id || car.status === "rejected"}
                      onClick={() => decide(car, false)}
                      className="inline-flex min-h-8 items-center justify-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 text-[11px] font-bold text-amber-700 transition hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-35 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300"
                    >
                      <FiX size={13} />
                    </button>
                    <button
                      type="button"
                      disabled={busy === car._id}
                      onClick={() => remove(car)}
                      aria-label={`Delete ${car.brand} ${car.model}`}
                      className="inline-flex min-h-8 items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 text-[11px] font-bold text-rose-600 transition hover:bg-rose-50 disabled:opacity-40 dark:border-rose-500/20 dark:bg-slate-900 dark:text-rose-300 dark:hover:bg-rose-500/10"
                    >
                      <FiTrash2 size={13} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs dark:border-slate-800 dark:bg-slate-900">
        <p className="font-semibold text-slate-500 dark:text-slate-400">{rangeLabel}</p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={pagination.page <= 1 || loading}
            onClick={() => setPage((current) => Math.max(1, current - 1))}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 font-bold text-slate-700 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200"
          >
            <FiChevronLeft size={14} /> Previous
          </button>
          <span className="px-2 font-black text-slate-700 dark:text-slate-200">
            Page {pagination.page} of {pagination.totalPages || 1}
          </span>
          <button
            type="button"
            disabled={pagination.page >= (pagination.totalPages || 1) || loading}
            onClick={() => setPage((current) => current + 1)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 font-bold text-slate-700 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200"
          >
            Next <FiChevronRight size={14} />
          </button>
        </div>
      </div>

      <Modal
        isOpen={modal.open}
        onClose={() => setModal({ open: false, mode: "create", car: null })}
        title={modal.mode === "create" ? "Add a new car" : `Edit ${modal.car?.brand || ""} ${modal.car?.model || ""}`}
        size="max-w-2xl"
      >
        <form onSubmit={saveCar} className="space-y-4">
          {modal.mode === "create" && (
            <div className="space-y-1.5">
              <label htmlFor="car-owner" className="block text-sm font-semibold text-slate-700">Owner</label>
              <select id="car-owner" name="owner" value={form.owner} onChange={update} className={selectClass} required>
                <option value="">Select an owner</option>
                {owners.map((owner) => (
                  <option key={owner._id} value={owner._id}>
                    {owner.name || owner.email} {owner.email ? `· ${owner.email}` : ""}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Brand" name="brand" value={form.brand} onChange={update} required />
            <Input label="Model" name="model" value={form.model} onChange={update} required />
            <Input label="Year" name="year" type="number" min="1950" max="2100" value={form.year} onChange={update} required />
            <div className="space-y-1.5">
              <label htmlFor="car-category" className="block text-sm font-semibold text-slate-700">Category</label>
              <select id="car-category" name="category" value={form.category} onChange={update} className={selectClass}>
                {categories.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </div>
            <Input label="Location" name="location" value={form.location} onChange={update} required />
            <Input label="Price per day (USD)" name="pricePerDay" type="number" min="0" value={form.pricePerDay} onChange={update} required />
            <Input label="Seats" name="seats" type="number" min="1" max="60" value={form.seats} onChange={update} />
            <div className="space-y-1.5">
              <label htmlFor="car-transmission" className="block text-sm font-semibold text-slate-700">Transmission</label>
              <select id="car-transmission" name="transmission" value={form.transmission} onChange={update} className={selectClass}>
                {["Automatic", "Manual"].map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </div>
            <Input label="Fuel type" name="fuelType" value={form.fuelType} onChange={update} />
            <div className="space-y-1.5">
              <label htmlFor="car-status" className="block text-sm font-semibold text-slate-700">Status</label>
              <select id="car-status" name="status" value={form.status} onChange={update} className={selectClass}>
                {["approved", "pending", "rejected"].map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </div>
          </div>

          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold text-slate-700">Description</span>
            <textarea
              name="description"
              value={form.description}
              onChange={update}
              rows={3}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold text-slate-700">Image URLs (one per line)</span>
            <textarea
              name="images"
              value={form.images}
              onChange={update}
              rows={3}
              placeholder="https://…"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </label>

          <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={form.isAvailable}
              onChange={(event) => setForm((current) => ({ ...current, isAvailable: event.target.checked }))}
              className="h-4 w-4 rounded border-slate-300 text-blue-600"
            />
            Available for booking
          </label>

          <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="secondary" onClick={() => setModal({ open: false, mode: "create", car: null })}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {modal.mode === "create" ? "Add car" : "Save changes"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
