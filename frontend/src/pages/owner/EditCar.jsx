import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import { FiAlertCircle, FiArrowLeft, FiCheckCircle, FiImage, FiUploadCloud } from "react-icons/fi";
import Button from "../../components/common/Button";
import Input from "../../components/common/Input";
import Loader from "../../components/common/Loader";
import ownerService from "../../services/ownerService";
import { PageHeader, Surface } from "../../components/panel/PanelPrimitives";

const selectClass =
  "h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-900 shadow-sm outline-none transition hover:border-slate-400 focus:border-blue-600 focus:ring-4 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:focus:ring-blue-900/40";

const fields = [
  ["brand", "Brand"],
  ["model", "Model"],
  ["year", "Year"],
  ["category", "Category"],
  ["pricePerDay", "Price per day (USD)"],
  ["location", "Pickup location"],
  ["seats", "Seats"],
];

function imageUrl(image) {
  if (!image) return "";
  return typeof image === "string" ? image : image.url || "";
}

export default function EditCar() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [files, setFiles] = useState([]);
  const [form, setForm] = useState(null);
  const [existingImages, setExistingImages] = useState([]);

  useEffect(() => {
    let active = true;
    ownerService.getMyCars()
      .then((cars) => {
        const car = cars.find((item) => item._id === id);
        if (!car) throw new Error("Car not found in your listings.");
        if (!active) return;
        setForm({
          brand: car.brand || "",
          model: car.model || "",
          year: car.year || "",
          category: car.category || "",
          pricePerDay: car.pricePerDay ?? "",
          location: car.location || "",
          description: car.description || "",
          transmission: car.transmission || "Automatic",
          fuelType: car.fuelType || "Petrol",
          seats: car.seats || 5,
          isAvailable: car.isAvailable !== false,
        });
        setExistingImages(car.images || []);
      })
      .catch((error) => toast.error(error.response?.data?.message || "Could not load car details."))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const newPreviews = useMemo(
    () => files.map((file) => ({ name: file.name, url: URL.createObjectURL(file) })),
    [files],
  );

  const change = (key, value) => setForm((old) => ({ ...old, [key]: value }));

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const body = new FormData();
      Object.entries(form).forEach(([key, value]) => body.append(key, value));
      files.forEach((file) => body.append("images", file));
      await ownerService.updateCar(id, body);
      toast.success("Car updated and sent back for approval.");
      navigate("/owner/cars");
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not update this car.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Loader label="Loading vehicle details…" />;

  if (!form) {
    return (
      <div className="mx-auto max-w-xl">
        <Surface className="p-6 text-center">
          <FiAlertCircle className="mx-auto h-8 w-8 text-amber-500" />
          <p className="mt-3 text-sm font-bold text-slate-900 dark:text-white">Car details could not be loaded.</p>
          <button
            type="button"
            onClick={() => navigate("/owner/cars")}
            className="mt-4 inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-xs font-bold text-white"
          >
            <FiArrowLeft size={13} /> Back to My cars
          </button>
        </Surface>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Edit listing"
        title={`${form.brand || "Car"} ${form.model || ""}`.trim()}
        description="Update vehicle details and availability. Saving changes sends the listing back to admin review."
      >
        <button
          type="button"
          onClick={() => navigate("/owner/cars")}
          className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-200 hover:text-blue-700 hover:shadow-md dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <FiArrowLeft size={14} /> Back to fleet
        </button>
      </PageHeader>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <form onSubmit={submit} className="space-y-5">
          <Surface className="p-4 sm:p-6">
            <div className="mb-5 flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300">
                <FiCheckCircle className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm font-black text-slate-950 dark:text-white">Vehicle specifications</h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Keep the listing accurate for renters.</p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {fields.map(([key, label]) => (
                <Input
                  key={key}
                  label={label}
                  type={["year", "pricePerDay", "seats"].includes(key) ? "number" : "text"}
                  min={key === "year" ? 1950 : key === "pricePerDay" ? 0 : key === "seats" ? 1 : undefined}
                  value={form[key]}
                  onChange={(event) => change(key, event.target.value)}
                  required
                />
              ))}

              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-200">Transmission</span>
                <select className={selectClass} value={form.transmission} onChange={(event) => change("transmission", event.target.value)}>
                  <option>Automatic</option>
                  <option>Manual</option>
                </select>
              </label>

              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-200">Fuel type</span>
                <select className={selectClass} value={form.fuelType} onChange={(event) => change("fuelType", event.target.value)}>
                  {["Petrol", "Diesel", "Hybrid", "Electric", "Other"].map((option) => (
                    <option key={option}>{option}</option>
                  ))}
                </select>
              </label>
            </div>

            <label className="mt-4 block">
              <span className="mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-200">Description</span>
              <textarea
                rows={4}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 hover:border-slate-400 focus:border-blue-600 focus:ring-4 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:focus:ring-blue-900/40"
                value={form.description}
                onChange={(event) => change("description", event.target.value)}
                placeholder="Describe the vehicle, comfort and included features…"
              />
            </label>

            <label className="mt-4 flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/40">
              <span>
                <span className="block text-sm font-bold text-slate-800 dark:text-slate-200">Available for booking</span>
                <span className="mt-0.5 block text-[11px] text-slate-500 dark:text-slate-400">Turn this off to pause new reservations.</span>
              </span>
              <span className="relative inline-flex shrink-0">
                <input
                  type="checkbox"
                  checked={Boolean(form.isAvailable)}
                  onChange={(event) => change("isAvailable", event.target.checked)}
                  className="peer sr-only"
                />
                <span className="h-6 w-11 rounded-full bg-slate-300 transition peer-checked:bg-emerald-500 peer-focus-visible:ring-4 peer-focus-visible:ring-emerald-500/20 dark:bg-slate-600" />
                <span className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition peer-checked:translate-x-5" />
              </span>
            </label>
          </Surface>

          <Surface className="p-4 sm:p-6">
            <div className="mb-4 flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300">
                <FiImage className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm font-black text-slate-950 dark:text-white">Vehicle photos</h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Replace the gallery or keep the current images.</p>
              </div>
            </div>

            {existingImages.length > 0 && (
              <div className="mb-4">
                <p className="mb-2 text-[10px] font-black uppercase tracking-[0.14em] text-slate-400">Current photos</p>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                  {existingImages.map((image, index) => (
                    <div key={`${imageUrl(image)}-${index}`} className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800">
                      <img loading="lazy" src={imageUrl(image)} alt="" className="h-20 w-full object-cover" />
                    </div>
                  ))}
                </div>
              </div>
            )}

            <label className="group block cursor-pointer rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/60 p-5 text-center transition hover:border-blue-400 hover:bg-blue-50/50 dark:border-slate-700 dark:bg-slate-800/30 dark:hover:border-blue-500/50">
              <FiUploadCloud className="mx-auto h-8 w-8 text-slate-400 transition group-hover:text-blue-500" />
              <span className="mt-2 block text-sm font-bold text-slate-800 dark:text-slate-200">Upload replacement photos</span>
              <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">Optional · up to 5 images · max 5 MB each</span>
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={(event) => setFiles(Array.from(event.target.files || []).slice(0, 5))}
                className="sr-only"
              />
            </label>

            {newPreviews.length > 0 && (
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
                {newPreviews.map((preview) => (
                  <div key={preview.url} className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800">
                    <img loading="lazy" src={preview.url} alt={preview.name} className="h-20 w-full object-cover" />
                    <p className="truncate px-2 py-1.5 text-[10px] text-slate-500 dark:text-slate-400">{preview.name}</p>
                  </div>
                ))}
              </div>
            )}
          </Surface>

          <div className="flex flex-wrap items-center justify-end gap-3">
            <Button variant="secondary" onClick={() => navigate("/owner/cars")}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save changes <FiCheckCircle size={15} />
            </Button>
          </div>
        </form>

        <aside className="space-y-4">
          <div className="rounded-[1.35rem] border border-amber-200 bg-amber-50 p-5 dark:border-amber-500/20 dark:bg-amber-500/10">
            <p className="flex items-center gap-2 text-xs font-black text-amber-900 dark:text-amber-200">
              <FiAlertCircle className="h-4 w-4" /> Review required
            </p>
            <p className="mt-2 text-xs leading-5 text-amber-800 dark:text-amber-200/80">
              Saving changes returns this listing to <strong>pending</strong> status. It will be hidden from customers until an admin approves it again.
            </p>
          </div>

          <Surface className="p-5">
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-blue-600 dark:text-blue-300">Tips for approval</p>
            <ul className="mt-3 space-y-2.5 text-xs leading-5 text-slate-600 dark:text-slate-300">
              <li>• Keep pricing and location accurate.</li>
              <li>• Use recent, high-quality photos.</li>
              <li>• Mention important features in the description.</li>
              <li>• Turn off availability only when the car cannot be rented.</li>
            </ul>
          </Surface>
        </aside>
      </div>
    </div>
  );
}
