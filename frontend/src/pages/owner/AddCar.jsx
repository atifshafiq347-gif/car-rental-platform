import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import {
  FiArrowLeft,
  FiArrowRight,
  FiCheck,
  FiCheckCircle,
  FiImage,
  FiInfo,
  FiMapPin,
  FiTag,
  FiUploadCloud,
} from "react-icons/fi";
import { MdDirectionsCar } from "react-icons/md";
import Button from "../../components/common/Button";
import Input from "../../components/common/Input";
import ownerService from "../../services/ownerService";
import { PageHeader, Surface } from "../../components/panel/PanelPrimitives";

const initial = {
  brand: "",
  model: "",
  year: String(new Date().getFullYear()),
  category: "Sedan",
  pricePerDay: "",
  location: "",
  description: "",
  transmission: "Automatic",
  fuelType: "Petrol",
  seats: "5",
};

const fieldsByStep = [
  ["brand", "model", "year", "category"],
  ["pricePerDay", "location", "transmission", "fuelType", "seats"],
  ["description"],
];

const labels = {
  brand: "Brand",
  model: "Model",
  year: "Year",
  category: "Category",
  pricePerDay: "Price per day (USD)",
  location: "Pickup location",
  description: "Description",
  transmission: "Transmission",
  fuelType: "Fuel type",
  seats: "Seats",
};

const selectClass =
  "h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-900 shadow-sm outline-none transition hover:border-slate-400 focus:border-blue-600 focus:ring-4 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:focus:ring-blue-900/40";

const steps = [
  { title: "Vehicle details", description: "Make, model and category", icon: MdDirectionsCar },
  { title: "Rental setup", description: "Pricing and specifications", icon: FiTag },
  { title: "Photos & publish", description: "Description and gallery", icon: FiImage },
];

export default function AddCar() {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState(initial);
  const [files, setFiles] = useState([]);
  const [saving, setSaving] = useState(false);
  const navigate = useNavigate();

  const previews = useMemo(
    () => files.map((file) => ({ name: file.name, url: URL.createObjectURL(file) })),
    [files],
  );

  const update = (key, value) => setForm((old) => ({ ...old, [key]: value }));

  const validateStep = () => {
    const required = fieldsByStep[step].filter((key) =>
      ["brand", "model", "year", "category", "pricePerDay", "location"].includes(key),
    );
    if (required.some((key) => !String(form[key]).trim())) {
      toast.error("Please complete the required fields before continuing.");
      return false;
    }
    if (step === 1 && Number(form.pricePerDay) < 0) {
      toast.error("Price must be zero or greater.");
      return false;
    }
    return true;
  };

  const next = () => {
    if (validateStep()) setStep((current) => Math.min(2, current + 1));
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!files.length) return toast.error("Upload at least one car image.");
    if (files.length > 5) return toast.error("You can upload up to five images.");
    if (files.some((file) => file.size > 5 * 1024 * 1024)) return toast.error("Each image must be 5 MB or smaller.");

    const body = new FormData();
    Object.entries(form).forEach(([key, value]) => body.append(key, value));
    files.forEach((file) => body.append("images", file));

    setSaving(true);
    try {
      await ownerService.createCar(body);
      toast.success("Car submitted! It will appear publicly after admin approval.");
      navigate("/owner/cars");
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not submit the car.");
    } finally {
      setSaving(false);
    }
  };

  const renderInput = (key) => {
    if (["category", "transmission", "fuelType"].includes(key)) {
      const options =
        key === "category"
          ? ["Sedan", "SUV", "Hatchback", "Coupe", "Van", "Luxury", "Other"]
          : key === "transmission"
            ? ["Automatic", "Manual"]
            : ["Petrol", "Diesel", "Hybrid", "Electric", "Other"];

      return (
        <label key={key} className="block">
          <span className="mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-200">{labels[key]}</span>
          <select
            value={form[key]}
            onChange={(event) => update(key, event.target.value)}
            required
            className={selectClass}
          >
            {options.map((option) => (
              <option key={option} value={option}>{option}</option>
            ))}
          </select>
        </label>
      );
    }

    return (
      <Input
        key={key}
        label={labels[key]}
        type={key === "year" || key === "pricePerDay" || key === "seats" ? "number" : "text"}
        min={key === "year" ? 1950 : key === "pricePerDay" ? 0 : key === "seats" ? 1 : undefined}
        value={form[key]}
        onChange={(event) => update(key, event.target.value)}
        required
      />
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="New listing"
        title="Add a car"
        description="Create a polished listing in three steps. Every new vehicle is reviewed by an administrator before publishing."
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <Surface className="overflow-hidden">
          <div className="border-b border-slate-100 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-800/30 sm:p-5">
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              {steps.map(({ title, description, icon: Icon }, index) => {
                const active = index === step;
                const complete = index < step;
                return (
                  <button
                    key={title}
                    type="button"
                    onClick={() => {
                      if (index < step) setStep(index);
                    }}
                    disabled={index > step}
                    aria-current={active ? "step" : undefined}
                    className={`flex min-w-0 flex-col items-start gap-1 rounded-xl border p-2.5 text-left transition sm:flex-row sm:items-center sm:gap-2.5 sm:p-3 ${
                      active
                        ? "border-blue-200 bg-white shadow-sm dark:border-blue-500/30 dark:bg-slate-900"
                        : complete
                          ? "border-transparent bg-transparent hover:bg-white/70 dark:hover:bg-slate-800/60"
                          : "cursor-default border-transparent opacity-50"
                    }`}
                  >
                    <span
                      className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg text-xs font-black ${
                        complete
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                          : active
                            ? "bg-blue-600 text-white shadow-md shadow-blue-600/25"
                            : "bg-slate-200 text-slate-500 dark:bg-slate-700 dark:text-slate-400"
                      }`}
                    >
                      {complete ? <FiCheck size={14} /> : <Icon className="h-4 w-4" />}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[10px] font-black uppercase tracking-wider text-slate-400 sm:text-[9px]">Step {index + 1}</span>
                      <span className="mt-0.5 block truncate text-[11px] font-bold text-slate-800 dark:text-slate-200 sm:text-xs">{title}</span>
                      <span className="hidden truncate text-[10px] text-slate-400 lg:block">{description}</span>
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-700">
              <div
                className="h-full rounded-full bg-gradient-to-r from-blue-600 to-cyan-500 transition-all duration-500"
                style={{ width: `${((step + 1) / steps.length) * 100}%` }}
              />
            </div>
          </div>

          <form onSubmit={submit} className="space-y-5 p-4 sm:p-6">
            {step < 2 ? (
              <div className="grid gap-4 sm:grid-cols-2">
                {fieldsByStep[step].map(renderInput)}
              </div>
            ) : (
              <div className="space-y-5">
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/50">
                  <p className="text-[10px] font-black uppercase tracking-[0.16em] text-slate-400">Listing preview</p>
                  <div className="mt-2 flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-black text-slate-950 dark:text-white">{form.brand || "Brand"} {form.model || "Model"}</h3>
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                        <FiMapPin size={12} /> {form.location || "Pickup location"}
                      </p>
                    </div>
                    <p className="text-lg font-black text-slate-950 dark:text-white">
                      ${Number(form.pricePerDay || 0).toLocaleString()}
                      <span className="text-xs font-medium text-slate-500"> / day</span>
                    </p>
                  </div>
                </div>

                <label className="block">
                  <span className="mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-200">Description</span>
                  <textarea
                    rows={4}
                    value={form.description}
                    onChange={(event) => update("description", event.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 hover:border-slate-400 focus:border-blue-600 focus:ring-4 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-500 dark:focus:ring-blue-900/40"
                    placeholder="Describe the condition, comfort and included features…"
                  />
                </label>

                <label className="group block cursor-pointer rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/60 p-5 text-center transition hover:border-blue-400 hover:bg-blue-50/50 dark:border-slate-700 dark:bg-slate-800/30 dark:hover:border-blue-500/50">
                  <FiUploadCloud className="mx-auto h-8 w-8 text-slate-400 transition group-hover:text-blue-500" />
                  <span className="mt-2 block text-sm font-bold text-slate-800 dark:text-slate-200">Upload car photos</span>
                  <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">1–5 images · JPG or PNG · max 5 MB each</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={(event) => setFiles(Array.from(event.target.files || []).slice(0, 5))}
                    className="sr-only"
                  />
                  <span className="mt-3 inline-flex min-h-8 items-center rounded-lg border border-slate-200 bg-white px-3 text-[11px] font-bold text-slate-600 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                    Choose files
                  </span>
                </label>

                {previews.length > 0 && (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                    {previews.map((preview) => (
                      <div key={preview.url} className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800">
                        <img loading="lazy" src={preview.url} alt={preview.name} className="h-24 w-full object-cover" />
                        <p className="truncate px-2 py-1.5 text-[10px] font-medium text-slate-500 dark:text-slate-400">{preview.name}</p>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex items-start gap-2.5 rounded-xl border border-blue-200 bg-blue-50 p-4 text-blue-900 dark:border-blue-500/20 dark:bg-blue-500/10 dark:text-blue-200">
                  <FiInfo className="mt-0.5 h-4 w-4 shrink-0" />
                  <p className="text-xs leading-5">
                    After submission your listing status will be <strong>pending</strong> until an administrator reviews it. You can track the status from <strong>My cars</strong>.
                  </p>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5 dark:border-slate-800">
              {step > 0 ? (
                <Button variant="secondary" onClick={() => setStep((current) => current - 1)}>
                  <FiArrowLeft size={15} /> Back
                </Button>
              ) : (
                <span />
              )}
              {step < 2 ? (
                <Button onClick={next}>
                  Continue <FiArrowRight size={15} />
                </Button>
              ) : (
                <Button type="submit" loading={saving}>
                  Submit for approval <FiCheckCircle size={15} />
                </Button>
              )}
            </div>
          </form>
        </Surface>

        <aside className="space-y-4">
          <Surface className="p-5">
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-blue-600 dark:text-blue-300">Listing checklist</p>
            <ul className="mt-3 space-y-3">
              {[
                "Use the exact make, model and year.",
                "Add a clear pickup location customers can find.",
                "Upload bright, recent photos from different angles.",
                "Set a competitive daily price in USD.",
              ].map((tip) => (
                <li key={tip} className="flex gap-2.5 text-xs leading-5 text-slate-600 dark:text-slate-300">
                  <FiCheckCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                  {tip}
                </li>
              ))}
            </ul>
          </Surface>

          <div className="relative overflow-hidden rounded-[1.35rem] bg-gradient-to-br from-slate-950 via-blue-950 to-indigo-950 p-5 text-white shadow-xl">
            <div className="aurora absolute inset-0 opacity-70" />
            <div className="relative">
              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-blue-300">Good to know</p>
              <p className="mt-2 text-sm font-black">Fast approval makes a difference</p>
              <p className="mt-2 text-xs leading-5 text-slate-400">
                Complete and accurate listings are usually easier to review, helping your car go live sooner.
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
