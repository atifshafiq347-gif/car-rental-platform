import { useEffect, useState } from "react";
import { FiSearch, FiRotateCcw } from "react-icons/fi";
import Button from "../common/Button";
import Input from "../common/Input";

const initialFilters = {
  search: "",
  brand: "",
  priceMin: "",
  priceMax: "",
  location: "",
  category: "",
  transmission: "",
  pickupDate: "",
  returnDate: "",
};

const categories = ["Sedan", "SUV", "Hatchback", "Luxury", "Sports", "Van", "Electric"];
const transmissions = ["Automatic", "Manual"];

const selectClass =
  "w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-sm text-slate-900 shadow-sm outline-none transition hover:border-slate-400 focus:border-blue-600 focus:ring-4 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:ring-blue-900/40";

export default function CarFilter({ onApply, onReset, initialValues = initialFilters }) {
  const [filters, setFilters] = useState({ ...initialFilters, ...initialValues });
  const update = (event) => setFilters((current) => ({ ...current, [event.target.name]: event.target.value }));
  const submit = (event) => { event.preventDefault(); onApply?.(filters); };
  const reset = () => { setFilters(initialFilters); onReset?.(initialFilters); };

  // The home page search bar and category cards link here with query params.
  useEffect(() => {
    setFilters({ ...initialFilters, ...initialValues });
  }, [initialValues]);

  return (
    <form
      onSubmit={submit}
      className="relative rounded-3xl border border-slate-200 bg-white/90 p-5 shadow-3d-sm backdrop-blur dark:border-slate-800 dark:bg-slate-900/80"
    >
      <div className="mb-4 flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
        <span className="rounded-lg bg-gradient-to-br from-blue-600 to-violet-600 p-2 text-white shadow-md shadow-blue-600/25">
          <FiSearch size={15} />
        </span>
        Refine your search
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Input
          label="Search by name or keyword"
          name="search"
          value={filters.search}
          onChange={update}
          placeholder="e.g. Corolla or airport"
        />
        <Input label="Location" name="location" value={filters.location} onChange={update} placeholder="City or area" />
        <div className="space-y-1.5">
          <label htmlFor="car-category" className="block text-sm font-semibold text-slate-700 dark:text-slate-200">Car type</label>
          <select id="car-category" name="category" value={filters.category} onChange={update} className={selectClass}>
            <option value="">All types</option>
            {categories.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="car-transmission" className="block text-sm font-semibold text-slate-700 dark:text-slate-200">Transmission</label>
          <select id="car-transmission" name="transmission" value={filters.transmission} onChange={update} className={selectClass}>
            <option value="">Any transmission</option>
            {transmissions.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
        </div>

        <Input label="Pickup date" name="pickupDate" type="date" value={filters.pickupDate} onChange={update} />
        <Input
          label="Return date"
          name="returnDate"
          type="date"
          min={filters.pickupDate || undefined}
          value={filters.returnDate}
          onChange={update}
        />
        <Input label="Min price / day" name="priceMin" type="number" min="0" value={filters.priceMin} onChange={update} placeholder="0" />
        <Input label="Max price / day" name="priceMax" type="number" min="0" value={filters.priceMax} onChange={update} placeholder="Any" />
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Input label="Brand" name="brand" value={filters.brand} onChange={update} placeholder="e.g. Toyota" />
        <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-3">
          <Button type="submit" className="flex-1"><FiSearch /> Apply filters</Button>
          <Button type="button" variant="secondary" onClick={reset} aria-label="Reset filters"><FiRotateCcw /></Button>
        </div>
      </div>
    </form>
  );
}
