import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  FiArrowRight,
  FiAward,
  FiCheckCircle,
  FiClock,
  FiCreditCard,
  FiGlobe,
  FiHeadphones,
  FiLock,
  FiMapPin,
  FiSearch,
  FiShield,
  FiStar,
  FiTrendingUp,
  FiUsers,
  FiZap,
} from "react-icons/fi";
import { MdDirectionsCar } from "react-icons/md";
import { toast } from "react-toastify";
import Button from "../../components/common/Button";
import Loader from "../../components/common/Loader";
import CarCard from "../../components/cars/CarCard";
import FleetShowcase from "../../components/three/FleetShowcase";
import Reveal from "../../components/three/Reveal";
import TiltCard from "../../components/three/TiltCard";
import carService from "../../services/carService";
import { useI18n } from "../../context/I18nContext";

const steps = [
  {
    number: "01",
    title: "Find your car",
    text: "Filter approved listings by location, category, brand and budget — every car is inspected before it goes live.",
    icon: FiMapPin,
  },
  {
    number: "02",
    title: "Choose your dates",
    text: "Pick your pickup and return dates and see the full price before you commit. No surprise fees.",
    icon: FiClock,
  },
  {
    number: "03",
    title: "Pay & drive",
    text: "Check out with a card or wallet. Every detail is validated, then your booking is confirmed instantly.",
    icon: FiCreditCard,
  },
];

const stats = [
  { value: "500+", label: "Verified cars", icon: MdDirectionsCar },
  { value: "24/7", label: "Customer support", icon: FiHeadphones },
  { value: "4.9/5", label: "Average rating", icon: FiStar },
  { value: "100%", label: "Secure payments", icon: FiShield },
];

const features = [
  {
    title: "Verified owners only",
    text: "Every host is reviewed and every listing is approved by our team before a single booking.",
    icon: FiShield,
    tone: "from-blue-600 to-cyan-500",
    span: "lg:col-span-2",
  },
  {
    title: "Transparent pricing",
    text: "The price you see is the price you pay. Taxes and service fees are always included.",
    icon: FiCreditCard,
    tone: "from-violet-600 to-fuchsia-500",
  },
  {
    title: "Instant confirmation",
    text: "Payments are verified in seconds, so your car is held the moment checkout completes.",
    icon: FiZap,
    tone: "from-amber-500 to-orange-500",
  },
  {
    title: "Flexible cancellation",
    text: "Plans change. Cancel free of charge before the owner approves your trip.",
    icon: FiClock,
    tone: "from-emerald-600 to-teal-500",
  },
  {
    title: "Real support, real people",
    text: "Our team is available around the clock for pickups, payments and everything between.",
    icon: FiHeadphones,
    tone: "from-rose-600 to-pink-500",
    span: "lg:col-span-2",
  },
];

const testimonials = [
  {
    name: "Ayesha Khan",
    role: "Weekend trip · Lahore",
    quote:
      "The 3D fleet view made it so easy to compare cars. Checkout took less than a minute and the receipt landed in my inbox instantly.",
    stars: 5,
  },
  {
    name: "Daniel Brooks",
    role: "Business travel · Dubai",
    quote:
      "I typed my card wrong the first time and the form told me exactly which digit was off. Fixed it, paid, and the booking was confirmed.",
    stars: 5,
  },
  {
    name: "Sana Malik",
    role: "Family holiday · Islamabad",
    quote:
      "Transparent pricing and a real cancellation policy. The car was spotless and the owner was waiting with the keys.",
    stars: 5,
  },
];

const marqueeItems = [
  "BMW", "Mercedes-Benz", "Audi", "Porsche", "Tesla", "Toyota", "Honda", "Range Rover", "Lexus", "Ford",
];

const carCategories = [
  {
    name: "Economy",
    blurb: "Compact, fuel-friendly city cars",
    image: "https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?auto=format&fit=crop&w=900&q=80",
    fallbackFrom: 35,
  },
  {
    name: "SUV",
    blurb: "Room for the whole family",
    image: "https://images.unsplash.com/photo-1519641471654-76ce0107ad1b?auto=format&fit=crop&w=900&q=80",
    fallbackFrom: 70,
  },
  {
    name: "Luxury",
    blurb: "Premium marques, premium comfort",
    image: "https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=900&q=80",
    fallbackFrom: 140,
  },
];

export default function Home() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [cars, setCars] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState({ search: "", location: "", pickupDate: "", returnDate: "" });

  useEffect(() => {
    let active = true;
    carService
      .getCars({ page: 1, limit: 8 })
      .then((data) => {
        if (active) setCars(data.cars || []);
      })
      .catch((error) => {
        if (active) toast.error(error.response?.data?.message || "Could not load featured cars.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const featured = cars.slice(0, 3);

  const categoryFrom = (name) => {
    const matching = cars.filter((car) => String(car.category || "").toLowerCase() === name.toLowerCase());
    const prices = matching.map((car) => Number(car.pricePerDay)).filter((price) => Number.isFinite(price) && price > 0);
    const fallback = carCategories.find((item) => item.name === name)?.fallbackFrom || 0;
    return prices.length ? Math.min(...prices) : fallback;
  };

  const submitSearch = (event) => {
    event.preventDefault();
    const params = new URLSearchParams();
    Object.entries(search).forEach(([key, value]) => {
      if (value) params.set(key, value);
    });
    navigate(`/cars${params.toString() ? `?${params.toString()}` : ""}`);
  };

  const updateSearch = (event) => setSearch((current) => ({ ...current, [event.target.name]: event.target.value }));

  return (
    <main className="overflow-hidden">
      {/* ============================== HERO ============================== */}
      <section className="relative isolate overflow-hidden bg-[#04070f] text-white">
        <div className="hero-grid absolute inset-0 opacity-80" />
        <div className="grid-floor opacity-70" />
        <div className="stage-beam absolute inset-x-0 bottom-0 h-[60%]" />
        <div className="orb -left-24 top-10 h-80 w-80 bg-blue-600" />
        <div className="orb right-0 top-0 h-96 w-96 bg-violet-600" />
        <div className="orb bottom-0 left-1/3 h-72 w-72 bg-cyan-500" />
        <div className="noise absolute inset-0 opacity-20" />

        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 pb-10 pt-16 sm:px-6 md:grid-cols-[1.02fr_.98fr] md:pb-16 md:pt-24 lg:px-8">
          <div className="animate-fade-up">
            <p className="inline-flex items-center gap-2 rounded-full border border-blue-400/30 bg-blue-500/10 px-4 py-2 text-[10px] font-black uppercase tracking-[0.24em] text-blue-200 backdrop-blur">
              <FiZap className="text-cyan-300" /> {t("page.home.badge")}
            </p>

            <h1 className="mt-6 max-w-2xl font-display text-[2.6rem] font-black leading-[0.98] tracking-tightest sm:text-6xl lg:text-[4.6rem]">
              {t("page.home.titleStart")}
              <span className="block holo-text">{t("page.home.titleHighlight")}</span>
            </h1>

            <p className="mt-6 max-w-xl text-[15px] leading-7 text-slate-300 sm:text-lg sm:leading-8">
              {t("page.home.subtitle")}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link to="/cars">
                <Button className="btn-3d rounded-full px-7 py-3.5 shadow-glow">
                  {t("page.home.explore")} <FiArrowRight />
                </Button>
              </Link>
              <a
                href="#how-it-works"
                className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-6 py-3.5 text-sm font-bold text-white backdrop-blur transition hover:-translate-y-0.5 hover:border-white/30 hover:bg-white/10"
              >
                {t("page.home.howItWorks")}
              </a>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3 text-[12px] font-semibold text-slate-300">
              <span className="flex items-center gap-2">
                <FiCheckCircle className="text-emerald-300" /> Verified listings
              </span>
              <span className="flex items-center gap-2">
                <FiShield className="text-emerald-300" /> Encrypted checkout
              </span>
              <span className="flex items-center gap-2">
                <FiStar className="text-amber-300" /> 4.9 from 2,400+ trips
              </span>
            </div>

            <div className="mt-9 flex items-center gap-4">
              <div className="flex -space-x-3">
                {["AK", "DB", "SM", "JR"].map((initials, index) => (
                  <span
                    key={initials}
                    className={`grid h-10 w-10 place-items-center rounded-full border-2 border-[#04070f] bg-gradient-to-br text-[11px] font-black text-white ${
                      ["from-blue-500 to-cyan-500", "from-violet-500 to-fuchsia-500", "from-emerald-500 to-teal-500", "from-amber-500 to-orange-500"][index]
                    }`}
                  >
                    {initials}
                  </span>
                ))}
              </div>
              <div>
                <p className="text-sm font-black text-white">2,400+ happy drivers</p>
                <p className="text-[11px] text-slate-400">Booked a car with DriveEasy this year</p>
              </div>
            </div>
          </div>

          {/* 3D car stage */}
          <div className="perspective-2000 relative mx-auto w-full max-w-xl">
            <div className="relative aspect-[5/4] preserve-3d">
              <div className="pointer-events-none absolute inset-8 rounded-full bg-blue-500/25 blur-[90px]" />
              <div className="pointer-events-none absolute inset-x-16 bottom-4 h-32 rounded-[50%] bg-violet-600/25 blur-3xl" />

              {/* Orbiting rings */}
              <div className="orbit-ring animate-orbit" style={{ inset: "7%", borderColor: "rgba(96,165,250,0.28)" }} />
              <div
                className="orbit-ring animate-orbit-reverse"
                style={{ inset: "17%", borderColor: "rgba(167,139,250,0.26)" }}
              />
              <div
                className="orbit-ring animate-orbit"
                style={{ inset: "27%", borderColor: "rgba(34,211,238,0.22)", animationDuration: "24s" }}
              />
              <span className="orbit-dot left-[18%] top-[38%] animate-float" />
              <span className="orbit-dot right-[12%] top-[52%] bg-violet-300 [animation-delay:1.2s]" />

              {/* Floating car card */}
              <div className="absolute inset-x-0 top-[8%] animate-float">
                <div className="tilt-right relative mx-auto max-w-[430px] overflow-hidden rounded-[2rem] border border-white/20 bg-white/10 p-2.5 shadow-3d-lg backdrop-blur-xl">
                  <div className="relative overflow-hidden rounded-[1.55rem]">
                    <img
                      loading="eager"
                      src="https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=1400&q=90"
                      alt="Premium sports car ready for a road trip"
                      className="h-56 w-full object-cover sm:h-72"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/15 to-transparent" />
                    <div className="absolute inset-x-4 top-4 flex items-center justify-between">
                      <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[9px] font-black uppercase tracking-[0.18em] backdrop-blur">
                        Featured ride
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/20 px-2.5 py-1 text-[10px] font-bold text-emerald-200 ring-1 ring-emerald-300/30">
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-300" />
                        Available now
                      </span>
                    </div>
                    <div className="absolute inset-x-4 bottom-4 flex items-end justify-between gap-3">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-blue-200">
                          Porsche 911 Carrera
                        </p>
                        <p className="mt-0.5 font-display text-2xl font-black">From $199 / day</p>
                      </div>
                      <Link
                        to="/cars"
                        className="grid h-11 w-11 place-items-center rounded-full bg-white text-slate-950 shadow-lg transition hover:scale-105"
                        aria-label="Browse cars"
                      >
                        <FiArrowRight />
                      </Link>
                    </div>
                  </div>
                </div>
              </div>

              {/* Depth badges */}
              <div className="glass absolute -left-2 top-[16%] hidden animate-float-slow rounded-2xl p-3.5 shadow-3d-sm sm:block">
                <div className="flex items-center gap-2.5">
                  <span className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-400/20 text-emerald-300">
                    <FiShield size={17} />
                  </span>
                  <div>
                    <p className="text-[10px] text-slate-300">Protected booking</p>
                    <p className="text-xs font-black text-white">Free cancellation</p>
                  </div>
                </div>
              </div>
              <div className="glass absolute -right-2 bottom-[16%] hidden animate-float rounded-2xl p-3.5 shadow-3d-sm sm:block [animation-delay:.9s]">
                <div className="flex items-center gap-2.5">
                  <span className="grid h-9 w-9 place-items-center rounded-xl bg-blue-400/20 text-blue-300">
                    <FiCreditCard size={17} />
                  </span>
                  <div>
                    <p className="text-[10px] text-slate-300">Checkout</p>
                    <p className="text-xs font-black text-white">Instant &amp; encrypted</p>
                  </div>
                </div>
              </div>

              <div className="glass-dark absolute bottom-[4%] left-1/2 hidden -translate-x-1/2 items-center gap-3 rounded-full px-4 py-2 text-[10px] font-bold text-white/80 backdrop-blur sm:flex">
                <span className="flex items-center gap-1"><FiLock className="text-emerald-300" /> 256-bit TLS</span>
                <span className="h-3 w-px bg-white/20" />
                <span className="flex items-center gap-1"><FiAward className="text-amber-300" /> Verified hosts</span>
              </div>
            </div>
          </div>
        </div>

        {/* Stats glass bar */}
        <div className="relative mx-auto max-w-7xl px-4 pb-12 sm:px-6 lg:px-8">
          <div className="glass grid grid-cols-2 gap-4 rounded-[1.6rem] p-5 sm:grid-cols-4 sm:p-6">
            {stats.map(({ value, label, icon: Icon }) => (
              <div key={label} className="flex items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/10 text-blue-200">
                  <Icon size={17} />
                </span>
                <div>
                  <p className="font-display text-xl font-black text-white sm:text-2xl">{value}</p>
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                    {label}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Brand marquee */}
        <div className="relative border-t border-white/10 py-5">
          <div className="marquee-mask">
            <div className="marquee gap-12 px-6 text-[11px] font-black uppercase tracking-[0.28em] text-white/35">
              {[...marqueeItems, ...marqueeItems].map((brand, index) => (
                <span key={`${brand}-${index}`} className="flex shrink-0 items-center gap-12">
                  {brand}
                  <span className="h-1 w-1 rounded-full bg-blue-400/40" />
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ======================= SEARCH & CATEGORIES ======================= */}
      <section id="find-a-car" className="relative overflow-hidden border-b border-slate-200/70 bg-white py-12 dark:border-slate-800 dark:bg-slate-950 sm:py-16">
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Reveal className="mx-auto max-w-3xl">
            <h2 className="text-center font-display text-2xl font-black tracking-tight text-slate-950 dark:text-white sm:text-3xl">
              Find the right car, right now
            </h2>
            <p className="mt-2 text-center text-sm text-slate-600 dark:text-slate-400">
              Search by car name, city or pickup date — we only show cars that are actually available.
            </p>

            <form
              onSubmit={submitSearch}
              className="mt-6 grid gap-3 rounded-[1.6rem] border border-slate-200 bg-white p-4 shadow-3d-sm dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr_auto]"
            >
              <label className="relative block">
                <span className="sr-only">Search cars</span>
                <FiSearch className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  name="search"
                  value={search.search}
                  onChange={updateSearch}
                  placeholder="Car name or keyword"
                  className="h-12 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3 text-sm text-slate-900 outline-none transition focus:border-blue-600 focus:ring-4 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:ring-blue-900/40"
                />
              </label>
              <label className="relative block">
                <span className="sr-only">City or pickup location</span>
                <FiMapPin className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  name="location"
                  value={search.location}
                  onChange={updateSearch}
                  placeholder="City or pickup location"
                  className="h-12 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3 text-sm text-slate-900 outline-none transition focus:border-blue-600 focus:ring-4 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:ring-blue-900/40"
                />
              </label>
              <label className="block">
                <span className="sr-only">Pickup date</span>
                <input
                  type="date"
                  name="pickupDate"
                  value={search.pickupDate}
                  onChange={updateSearch}
                  className="h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-blue-600 focus:ring-4 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:ring-blue-900/40"
                />
              </label>
              <label className="block">
                <span className="sr-only">Return date</span>
                <input
                  type="date"
                  name="returnDate"
                  value={search.returnDate}
                  min={search.pickupDate || undefined}
                  onChange={updateSearch}
                  className="h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-blue-600 focus:ring-4 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:ring-blue-900/40"
                />
              </label>
              <Button type="submit" className="h-12 rounded-xl px-6">
                Search cars
              </Button>
            </form>
          </Reveal>

          <div className="mt-10">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-[11px] font-black uppercase tracking-[0.24em] text-blue-700 dark:text-blue-400">
                  Browse by category
                </p>
                <h3 className="mt-1 font-display text-xl font-black text-slate-950 dark:text-white">
                  Popular car categories
                </h3>
              </div>
              <Link
                to="/cars"
                className="inline-flex items-center gap-2 text-sm font-black text-blue-700 hover:underline dark:text-blue-400"
              >
                View all cars <FiArrowRight />
              </Link>
            </div>

            <div className="mt-5 grid gap-5 md:grid-cols-3">
              {carCategories.map((category, index) => (
                <Reveal key={category.name} delay={index * 90}>
                  <article className="group overflow-hidden rounded-[1.6rem] border border-slate-200 bg-white shadow-3d-sm transition hover:-translate-y-1 hover:shadow-3d dark:border-slate-800 dark:bg-slate-900">
                    <div className="relative h-40 overflow-hidden">
                      <img
                        src={category.image}
                        alt={`${category.name} cars`}
                        loading="lazy"
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 to-transparent" />
                      <div className="absolute inset-x-4 bottom-3 flex items-end justify-between text-white">
                        <div>
                          <p className="font-display text-lg font-black">{category.name}</p>
                          <p className="text-[11px] text-slate-200">{category.blurb}</p>
                        </div>
                        <p className="rounded-full bg-white/15 px-3 py-1 text-[11px] font-black backdrop-blur">
                          from ${categoryFrom(category.name)}/day
                        </p>
                      </div>
                    </div>
                    <div className="p-4">
                      <Link
                        to={`/cars?category=${encodeURIComponent(category.name)}`}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-black text-white transition hover:bg-blue-700 dark:bg-white dark:text-slate-950 dark:hover:bg-blue-100"
                      >
                        View Cars <FiArrowRight size={14} />
                      </Link>
                    </div>
                  </article>
                </Reveal>
              ))}
            </div>

            <Reveal className="mt-6">
              <div className="flex flex-col gap-4 rounded-[1.6rem] border border-blue-200 bg-gradient-to-r from-blue-600 to-violet-600 p-6 text-white shadow-glow sm:flex-row sm:items-center sm:justify-between dark:border-blue-500/30">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-[0.24em] text-blue-100">
                    Promoted category
                  </p>
                  <h4 className="mt-1 font-display text-2xl font-black">Luxury cars — from ${categoryFrom("Luxury")}/day</h4>
                  <p className="mt-1 max-w-xl text-sm text-blue-50">
                    Turn heads on your next trip with our promoted premium collection, fully insured and delivered on time.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link
                    to="/cars?category=Luxury"
                    className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-black text-blue-700 transition hover:bg-blue-50"
                  >
                    Explore Luxury <FiArrowRight size={14} />
                  </Link>
                  <Link
                    to="/contact"
                    className="inline-flex items-center gap-2 rounded-full border border-white/40 bg-white/10 px-5 py-2.5 text-sm font-black text-white backdrop-blur transition hover:bg-white/20"
                  >
                    Contact Us
                  </Link>
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>


      <section className="relative overflow-hidden bg-[#04070f] py-16 text-white sm:py-20">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-gradient-to-b from-slate-950 to-transparent" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Reveal className="mx-auto max-w-2xl text-center">
            <p className="text-[11px] font-black uppercase tracking-[0.26em] text-blue-300">
              Step inside the fleet
            </p>
            <h2 className="mt-3 font-display text-3xl font-black tracking-tight sm:text-5xl">
              Explore in <span className="holo-text">three dimensions</span>
            </h2>
            <p className="mt-3 text-sm leading-7 text-slate-400 sm:text-base">
              Rotate through live listings. Each card is a real, approved car you can book today.
            </p>
          </Reveal>

          <div className="mt-8">
            {loading ? (
              <Loader label="Loading the fleet…" />
            ) : cars.length ? (
              <FleetShowcase cars={cars} />
            ) : (
              <div className="mx-auto max-w-md rounded-3xl border border-white/10 bg-white/5 p-8 text-center">
                <p className="font-bold text-white">The fleet is being prepared</p>
                <p className="mt-2 text-sm text-slate-400">
                  Cars appear here as soon as owners publish approved listings.
                </p>
                <Link to="/cars" className="mt-5 inline-block">
                  <Button variant="secondary">Browse cars</Button>
                </Link>
              </div>
            )}
          </div>

          {cars.length > 0 && (
            <div className="mt-2 flex justify-center">
              <Link
                to="/cars"
                className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-5 py-2.5 text-xs font-bold text-white backdrop-blur transition hover:-translate-y-0.5 hover:bg-white/10"
              >
                View all {cars.length}+ cars <FiArrowRight />
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* ========================== FEATURED CARS ========================== */}
      <section className="relative overflow-hidden py-16 sm:py-24">
        <div className="orb -left-32 top-10 h-72 w-72 bg-blue-300/40 dark:bg-blue-700/20" />
        <div className="orb -right-20 bottom-0 h-80 w-80 bg-violet-300/40 dark:bg-violet-700/20" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Reveal className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-black uppercase tracking-[0.24em] text-blue-700 dark:text-blue-400">
                Handpicked for you
              </p>
              <h2 className="mt-2 font-display text-3xl font-black tracking-tight text-slate-950 dark:text-white sm:text-4xl">
                Featured cars
              </h2>
              <p className="mt-2 max-w-lg text-slate-600 dark:text-slate-400">
                Popular rides from verified owners, ready for your next trip.
              </p>
            </div>
            <Link
              to="/cars"
              className="group inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/80 px-4 py-2.5 text-sm font-black text-blue-700 shadow-sm backdrop-blur transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md dark:border-slate-800 dark:bg-slate-900/80 dark:text-blue-400"
            >
              Browse all cars
              <FiArrowRight className="transition group-hover:translate-x-0.5" />
            </Link>
          </Reveal>

          {loading ? (
            <Loader label="Loading featured cars…" />
          ) : featured.length ? (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {featured.map((car, index) => (
                <Reveal key={car._id} delay={index * 90}>
                  <CarCard car={car} />
                </Reveal>
              ))}
            </div>
          ) : (
            <div className="rounded-[2rem] border border-dashed border-slate-300 bg-white/70 p-12 text-center shadow-sm dark:border-slate-700 dark:bg-slate-900/70">
              <h3 className="font-display text-lg font-black text-slate-900 dark:text-white">
                No featured cars just yet
              </h3>
              <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                Check back soon or browse all available listings.
              </p>
              <Link to="/cars" className="mt-5 inline-block">
                <Button variant="secondary">Browse cars</Button>
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* ========================== HOW IT WORKS ========================== */}
      <section
        id="how-it-works"
        className="relative overflow-hidden bg-gradient-to-b from-slate-100/80 via-white to-blue-50/70 py-16 dark:from-slate-900 dark:via-slate-950 dark:to-slate-900 sm:py-24"
      >
        <div className="hero-grid absolute inset-0 opacity-40" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Reveal className="mx-auto max-w-2xl text-center">
            <p className="text-[11px] font-black uppercase tracking-[0.24em] text-blue-700 dark:text-blue-400">
              Simple by design
            </p>
            <h2 className="mt-2 font-display text-3xl font-black tracking-tight text-slate-950 dark:text-white sm:text-4xl">
              Three steps to your next drive
            </h2>
            <p className="mt-3 text-slate-600 dark:text-slate-400">
              From browsing to keys in hand — with a checkout that tells you exactly what went wrong if something does.
            </p>
          </Reveal>

          <div className="relative mt-12 grid gap-6 md:grid-cols-3">
            <div className="pointer-events-none absolute left-[16%] right-[16%] top-16 hidden border-t border-dashed border-slate-300 dark:border-slate-700 md:block" />
            {steps.map((item, index) => (
              <Reveal key={item.number} delay={index * 120}>
                <TiltCard intensity={7} lift={7} className="h-full">
                  <article className="group relative h-full overflow-hidden rounded-[1.8rem] border border-white/70 bg-white/85 p-7 shadow-3d-sm backdrop-blur transition group-hover:border-blue-200 group-hover:shadow-3d dark:border-slate-700/80 dark:bg-slate-900/80">
                    <div className="absolute -right-8 -top-8 h-28 w-28 rounded-full bg-blue-100/80 blur-2xl transition group-hover:bg-blue-200/90 dark:bg-blue-500/10" />
                    <div className="relative flex items-center justify-between">
                      <span className="inline-flex rounded-2xl bg-gradient-to-br from-blue-600 to-violet-600 p-3 text-white shadow-lg shadow-blue-600/25">
                        <item.icon size={22} />
                      </span>
                      <span className="font-display text-5xl font-black text-slate-200/80 transition group-hover:text-blue-200 dark:text-slate-700">
                        {item.number}
                      </span>
                    </div>
                    <h3 className="relative mt-6 font-display text-xl font-black text-slate-950 dark:text-white">
                      {item.title}
                    </h3>
                    <p className="relative mt-2 text-sm leading-7 text-slate-600 dark:text-slate-400">
                      {item.text}
                    </p>
                  </article>
                </TiltCard>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ============================ FEATURES ============================ */}
      <section className="relative overflow-hidden py-16 sm:py-24">
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Reveal className="mx-auto max-w-2xl text-center">
            <p className="text-[11px] font-black uppercase tracking-[0.24em] text-blue-700 dark:text-blue-400">
              Built on trust
            </p>
            <h2 className="mt-2 font-display text-3xl font-black tracking-tight text-slate-950 dark:text-white sm:text-4xl">
              Everything a rental should be
            </h2>
          </Reveal>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature, index) => (
              <Reveal
                key={feature.title}
                delay={index * 70}
                className={feature.span || ""}
              >
                <TiltCard intensity={5} lift={5} className="h-full">
                  <article className="group relative flex h-full flex-col overflow-hidden rounded-[1.6rem] border border-slate-200/80 bg-white p-6 shadow-3d-sm transition hover:border-blue-200 hover:shadow-3d dark:border-slate-800 dark:bg-slate-900">
                    <span
                      className={`inline-flex w-fit rounded-2xl bg-gradient-to-br ${feature.tone} p-3 text-white shadow-lg`}
                    >
                      <feature.icon size={19} />
                    </span>
                    <h3 className="mt-4 font-display text-lg font-black text-slate-950 dark:text-white">
                      {feature.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-6 text-slate-600 dark:text-slate-400">
                      {feature.text}
                    </p>
                    <span className="pointer-events-none absolute -right-10 -bottom-10 h-32 w-32 rounded-full bg-blue-500/5 blur-2xl transition group-hover:bg-blue-500/10" />
                  </article>
                </TiltCard>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* =========================== TESTIMONIALS =========================== */}
      <section className="relative overflow-hidden bg-[#04070f] py-16 text-white sm:py-24">
        <div className="hero-grid absolute inset-0 opacity-60" />
        <div className="orb left-1/4 top-0 h-72 w-72 bg-blue-600/60" />
        <div className="orb right-10 bottom-0 h-72 w-72 bg-violet-600/50" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Reveal className="mx-auto max-w-2xl text-center">
            <p className="text-[11px] font-black uppercase tracking-[0.24em] text-blue-300">
              From the road
            </p>
            <h2 className="mt-2 font-display text-3xl font-black tracking-tight sm:text-4xl">
              Drivers who booked with confidence
            </h2>
          </Reveal>

          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {testimonials.map((item, index) => (
              <Reveal key={item.name} delay={index * 100}>
                <TiltCard intensity={6} lift={6} className="h-full">
                  <figure className="glass relative flex h-full flex-col rounded-[1.6rem] p-6">
                    <div className="flex gap-0.5 text-amber-300">
                      {Array.from({ length: item.stars }).map((_, starIndex) => (
                        <FiStar key={starIndex} className="fill-current" size={13} />
                      ))}
                    </div>
                    <blockquote className="mt-3 flex-1 text-sm leading-7 text-slate-200">
                      “{item.quote}”
                    </blockquote>
                    <figcaption className="mt-5 flex items-center gap-3 border-t border-white/10 pt-4">
                      <span className="grid h-10 w-10 place-items-center rounded-full bg-gradient-to-br from-blue-500 to-violet-600 text-xs font-black">
                        {item.name.split(" ").map((part) => part[0]).join("")}
                      </span>
                      <span>
                        <span className="block text-sm font-black text-white">{item.name}</span>
                        <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          {item.role}
                        </span>
                      </span>
                    </figcaption>
                  </figure>
                </TiltCard>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ============================== CTA ============================== */}
      <section className="relative overflow-hidden bg-slate-950 py-16 text-white sm:py-24">
        <div className="aurora absolute inset-0" />
        <div className="hero-grid absolute inset-0 opacity-40" />
        <div className="pointer-events-none absolute left-1/2 top-1/2 h-[520px] w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-blue-400/20" />
        <div className="pointer-events-none absolute left-1/2 top-1/2 h-[380px] w-[380px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-violet-400/20" />
        <div className="relative mx-auto max-w-4xl px-4 text-center sm:px-6">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-blue-500 to-violet-600 shadow-[0_0_50px_rgba(59,130,246,0.55)]">
            <MdDirectionsCar size={26} />
          </span>
          <p className="mt-5 text-[11px] font-black uppercase tracking-[0.26em] text-blue-300">
            Ready when you are
          </p>
          <h2 className="mt-3 font-display text-3xl font-black tracking-tight sm:text-5xl">
            Your next drive starts here.
          </h2>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-7 text-slate-300">
            Join thousands of drivers who book smarter, safer and faster with DriveEasy.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link to="/cars">
              <Button className="btn-3d rounded-full px-7 py-3.5 shadow-glow">
                Find your car <FiArrowRight />
              </Button>
            </Link>
            <Link
              to="/register"
              className="inline-flex items-center justify-center rounded-full border border-white/20 bg-white/5 px-6 py-3.5 text-sm font-bold text-white backdrop-blur transition hover:-translate-y-0.5 hover:bg-white/10"
            >
              Create an account
            </Link>
          </div>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[11px] font-semibold text-slate-400">
            <span className="flex items-center gap-1.5"><FiGlobe className="text-blue-300" /> Cars in 20+ cities</span>
            <span className="flex items-center gap-1.5"><FiTrendingUp className="text-emerald-300" /> 98% would book again</span>
            <span className="flex items-center gap-1.5"><FiUsers className="text-violet-300" /> 2,400+ drivers</span>
          </div>
        </div>
      </section>
    </main>
  );
}
