import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { FiArrowLeft, FiCheckCircle, FiCreditCard, FiLock, FiShield, FiUserCheck, FiZap } from "react-icons/fi";
import { toast } from "react-toastify";
import carService from "../../services/carService";
import bookingService from "../../services/bookingService";
import Loader from "../../components/common/Loader";
import Button from "../../components/common/Button";
import Input from "../../components/common/Input";
import LocationPicker from "../../components/map/LocationPicker";
import TiltCard from "../../components/three/TiltCard";
import { formatMoney } from "../../lib/cardUtils";
import { listSavedLocations } from "../../services/riderExtrasService";
import { useI18n } from "../../context/I18nContext";

const today = new Date();
const todayString = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
const fallbackImage =
  "https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?auto=format&fit=crop&w=1000&q=80";

// Kept in sync with the server-side promo table; the server still recalculates
// the discount, so a client can never change the final price.
const PROMO_CODES = { DRIVE10: 0.1, WELCOME20: 0.2, SAVE15: 0.15, EASY5: 0.05 };

export default function BookingPage() {
  const { t } = useI18n();
  const { carId } = useParams();
  const navigate = useNavigate();
  const [car, setCar] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [startDate, setStartDate] = useState(todayString);
  const [endDate, setEndDate] = useState("");
  const [pickupLocation, setPickupLocation] = useState("");
  const [dropoffLocation, setDropoffLocation] = useState("");
  const [pickupPoint, setPickupPoint] = useState({});
  const [destinationPoint, setDestinationPoint] = useState({});
  const [savedLocations, setSavedLocations] = useState([]);
  const [bookingType, setBookingType] = useState("self_drive");
  const [quote, setQuote] = useState(null);
  const selfDrive = bookingType === "self_drive";
  const [promoInput, setPromoInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState("");

  useEffect(() => {
    listSavedLocations()
      .then((data) => setSavedLocations(data.locations || []))
      .catch(() => setSavedLocations([]));
  }, []);

  useEffect(() => {
    let active = true;
    carService
      .getCarById(carId)
      .then((data) => {
        if (active) {
          setCar(data.car);
          setPickupLocation(data.car?.location || "");
          setDropoffLocation(data.car?.location || "");
          setPickupPoint({ address: data.car?.location || "" });
          setDestinationPoint({ address: data.car?.location || "" });
        }
      })
      .catch((error) => {
        if (active) toast.error(error.response?.data?.message || "Could not load the car.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [carId]);

  const totalDays = useMemo(() => {
    if (!startDate || !endDate) return 0;
    const difference =
      new Date(`${endDate}T00:00:00`).getTime() - new Date(`${startDate}T00:00:00`).getTime();
    return difference > 0 ? Math.ceil(difference / 86400000) : 0;
  }, [startDate, endDate]);

  const localSubtotal = totalDays * Number(car?.pricePerDay || 0);
  const discountRate = appliedPromo ? PROMO_CODES[appliedPromo] || 0 : 0;
  const localDiscount = Math.round(localSubtotal * discountRate * 100) / 100;
  // The server quote is the source of truth for every displayed amount. Local
  // values are only a fallback while the quote request is in flight.
  const subtotal = Number(quote?.subtotal ?? localSubtotal);
  const discountAmount = Number(quote?.discountAmount ?? localDiscount);
  const driverFee = Number(quote?.driverFee || 0);
  const totalPrice = Number(quote?.totalPrice ?? localSubtotal - localDiscount + driverFee);
  const currency = quote?.currency || "USD";

  // Server-calculated quote keeps the driver fee and promo validation in one
  // source of truth instead of duplicating pricing rules in the browser.
  useEffect(() => {
    if (!car?._id || !totalDays) {
      setQuote(null);
      return undefined;
    }
    let active = true;
    const timer = window.setTimeout(() => {
      bookingService
        .estimateBooking({ carId, startDate, endDate, promoCode: appliedPromo, bookingType })
        .then((data) => {
          if (active) setQuote(data.quote || null);
        })
        .catch(() => {
          if (active) setQuote(null);
        });
    }, 350);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [car?._id, carId, startDate, endDate, appliedPromo, bookingType, totalDays]);

  const applyPromo = () => {
    const code = promoInput.trim().toUpperCase();
    if (!code) {
      setAppliedPromo("");
      return;
    }
    if (!PROMO_CODES[code]) {
      setAppliedPromo("");
      toast.error("That promo code is invalid or has expired.");
      return;
    }
    setAppliedPromo(code);
    setPromoInput(code);
    toast.success(`Promo ${code} applied — ${Math.round(PROMO_CODES[code] * 100)}% off.`);
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!totalDays) {
      toast.error("Return date must be after pickup date.");
      return;
    }
    if (!pickupLocation.trim() || !dropoffLocation.trim()) {
      toast.error("Enter both the pickup and drop-off locations.");
      return;
    }
    if (bookingType === "with_driver" && (!pickupPoint.address || !destinationPoint.address)) {
      toast.error("Choose a pickup point and destination for your driver.");
      return;
    }
    setSubmitting(true);
    try {
      const data = await bookingService.createBooking({
        carId,
        startDate,
        endDate,
        pickupLocation: pickupLocation.trim(),
        dropoffLocation: dropoffLocation.trim(),
        pickupPoint,
        destinationPoint,
        bookingType,
        selfDrive,
        promoCode: appliedPromo,
      });
      const booking = data.booking;
      if (!booking?._id) throw new Error("Booking was created but no booking ID was returned.");
      toast.success("Booking created. Continue to payment when ready.");
      navigate(`/payment/${booking._id}`, { state: { booking } });
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || "Could not create booking.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <Loader fullScreen label="Loading booking details…" />;
  if (!car) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-black text-slate-900 dark:text-white">
          Car unavailable
        </h1>
        <Link to="/cars" className="mt-4 inline-block">
          <Button variant="secondary">Browse cars</Button>
        </Link>
      </main>
    );
  }

  return (
    <main className="min-h-[70vh] overflow-hidden">
      <div className="relative mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="orb -left-24 top-16 h-64 w-64 bg-blue-300/50 dark:bg-blue-700/20" />
        <div className="orb -right-20 top-40 h-72 w-72 bg-violet-300/40 dark:bg-violet-700/20" />

        <Link
          to={`/cars/${carId}`}
          className="relative inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-blue-700 dark:text-slate-400 dark:hover:text-blue-300"
        >
          <FiArrowLeft /> Back to car
        </Link>

        <div className="relative mt-4">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-black uppercase tracking-[0.18em]">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-700 px-3 py-1 text-white shadow-md shadow-blue-600/25">
              1 · Dates
            </span>
            <span className="h-px w-5 bg-slate-300 dark:bg-slate-700" />
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
              2 · Payment
            </span>
          </div>
          <h1 className="mt-3 font-display text-3xl font-black tracking-tight text-slate-950 dark:text-white sm:text-4xl">
            {t("page.booking.title")}
          </h1>
          <p className="mt-2 text-slate-600 dark:text-slate-400">
            Choose your pickup and drop-off points, dates and options. The final amount is
            calculated by the server.
          </p>
        </div>

        <div className="relative mt-8 grid gap-7 lg:grid-cols-[1fr_.82fr]">
          <form
            onSubmit={submit}
            className="glass-panel space-y-5 rounded-[2rem] p-6"
          >
            <div className="grid gap-4">
              <LocationPicker
                label="Pickup location"
                value={pickupPoint}
                onChange={(point) => {
                  setPickupPoint(point);
                  setPickupLocation(point.address || "");
                }}
                savedLocations={savedLocations}
                required
                placeholder="Where will you collect the car?"
              />
              <LocationPicker
                label={bookingType === "with_driver" ? "Destination" : "Drop-off location"}
                value={destinationPoint}
                onChange={(point) => {
                  setDestinationPoint(point);
                  setDropoffLocation(point.address || "");
                }}
                savedLocations={savedLocations}
                required
                placeholder={bookingType === "with_driver" ? "Where are you going?" : "Where will you return the car?"}
              />
            </div>

            <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Booking type">
              {[
                { value: "self_drive", title: "Self-drive", description: "You drive the car yourself.", icon: FiCreditCard },
                { value: "with_driver", title: "With driver", description: "A verified driver takes you.", icon: FiUserCheck },
              ].map((option) => {
                const active = bookingType === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setBookingType(option.value)}
                    className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-left transition ${
                      active
                        ? "border-emerald-400 bg-emerald-50 ring-2 ring-emerald-500/20 dark:border-emerald-500/40 dark:bg-emerald-500/10"
                        : "border-slate-200 bg-white/70 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900/60"
                    }`}
                  >
                    <option.icon className={active ? "mt-0.5 text-emerald-600 dark:text-emerald-300" : "mt-0.5 text-slate-400"} size={16} />
                    <span>
                      <span className="block text-sm font-bold text-slate-900 dark:text-white">{option.title}</span>
                      <span className="block text-[11px] text-slate-500 dark:text-slate-400">{option.description}</span>
                    </span>
                  </button>
                );
              })}
            </div>
            {bookingType === "with_driver" && (
              <p className="rounded-xl bg-indigo-50 px-3 py-2 text-[11px] leading-5 text-indigo-800 dark:bg-indigo-500/10 dark:text-indigo-200">
                A driver is assigned by the owner or an admin after your booking is confirmed and paid. You will be
                able to track, chat and verify pickup from your active trip page.
              </p>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Pickup date"
                type="date"
                min={todayString}
                value={startDate}
                onChange={(event) => {
                  setStartDate(event.target.value);
                  if (endDate && event.target.value >= endDate) setEndDate("");
                }}
                required
              />
              <Input
                label="Return date"
                type="date"
                min={startDate || todayString}
                value={endDate}
                onChange={(event) => setEndDate(event.target.value)}
                required
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
              <Input
                label="Promo code"
                value={promoInput}
                onChange={(event) => setPromoInput(event.target.value.toUpperCase())}
                placeholder="e.g. DRIVE10"
              />
              <div className="flex items-end">
                <Button type="button" variant="secondary" onClick={applyPromo} className="h-[46px] w-full sm:w-auto">
                  Apply code
                </Button>
              </div>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Available codes: DRIVE10 (10%), WELCOME20 (20%), SAVE15 (15%), EASY5 (5%).
            </p>

            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-950 via-blue-950 to-indigo-950 p-5 text-white shadow-3d-sm ring-1 ring-white/10">
              <div className="absolute -right-8 -top-10 h-32 w-32 rounded-full bg-blue-500/30 blur-2xl" />
              <div className="relative">
                <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-blue-200">
                  <FiZap size={12} /> Live estimate
                </p>
                <p className="mt-2 font-display text-3xl font-black tracking-tight">
                  {formatMoney(totalPrice, currency)}
                </p>
                <p className="mt-1 text-[11px] font-semibold text-slate-300">
                  {totalDays > 0
                    ? `${totalDays} day${totalDays === 1 ? "" : "s"} × ${formatMoney(car.pricePerDay, currency)} per day`
                    : "Choose a return date after pickup to calculate your total."}
                </p>
                {totalDays > 0 && (
                  <div className="mt-3 space-y-1.5 border-t border-white/10 pt-3 text-[11px] text-slate-300">
                    <div className="flex justify-between">
                      <span>Rental subtotal</span>
                      <span className="font-semibold text-white">{formatMoney(subtotal, currency)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>{appliedPromo ? `Promo ${appliedPromo}` : "Discount"}</span>
                      <span className={discountAmount ? "font-semibold text-emerald-400" : "text-slate-400"}>
                        {discountAmount ? `− ${formatMoney(discountAmount, currency)}` : "—"}
                      </span>
                    </div>
                    {bookingType === "with_driver" && (
                      <div className="flex justify-between">
                        <span>Driver service</span>
                        <span className="font-semibold text-white">{formatMoney(driverFee, currency)}</span>
                      </div>
                    )}
                    <div className="flex justify-between border-t border-white/10 pt-1.5 text-sm font-black text-white">
                      <span>Total amount</span>
                      <span>{formatMoney(totalPrice, currency)}</span>
                    </div>
                  </div>
                )}
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[10px] font-semibold text-slate-400">
                  <span className="flex items-center gap-1"><FiShield className="text-emerald-400" /> Free cancellation</span>
                  <span className="flex items-center gap-1"><FiLock className="text-emerald-400" /> No charge yet</span>
                </div>
              </div>
            </div>

            <Button
              type="submit"
              loading={submitting}
              disabled={!totalDays}
              className="btn-3d w-full rounded-xl py-3.5"
            >
              <FiCreditCard /> Create booking and continue
            </Button>
            <p className="text-[11px] leading-5 text-slate-500 dark:text-slate-400">
              Creating a booking does not charge your card. Payment happens on the next
              screen, where every card detail is validated first.
            </p>

            <div className="grid gap-2 border-t border-slate-100 pt-4 text-[11px] text-slate-500 dark:border-slate-800 sm:grid-cols-2">
              <p className="flex items-center gap-2"><FiShield className="text-emerald-500" /> Free cancellation before approval</p>
              <p className="flex items-center gap-2"><FiCheckCircle className="text-emerald-500" /> Instant booking request</p>
            </div>
          </form>

          <aside>
            <TiltCard intensity={5} lift={5}>
              <div className="overflow-hidden rounded-[2rem] border border-slate-200/80 bg-white shadow-3d-sm dark:border-slate-800 dark:bg-slate-900">
                <div className="relative">
                  <img
                    loading="lazy"
                    src={car.images?.[0]?.url || car.images?.[0] || fallbackImage}
                    alt={`${car.brand} ${car.model}`}
                    className="h-48 w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent" />
                  <div className="absolute bottom-4 left-5 text-white">
                    <p className="text-[10px] font-black uppercase tracking-[0.18em] text-blue-200">
                      {car.category}
                    </p>
                    <h2 className="font-display text-xl font-black">
                      {car.brand} {car.model}
                    </h2>
                  </div>
                </div>
                <div className="p-5">
                  <p className="text-[11px] font-semibold text-slate-500">
                    {car.location} · {car.year}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    {pickupLocation || car.location} → {dropoffLocation || car.location}
                    {selfDrive ? " · Self-drive" : " · With driver"}
                  </p>
                  <div className="mt-5 space-y-3 border-b border-slate-100 pb-4 text-sm dark:border-slate-800">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Price per day</span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {formatMoney(car.pricePerDay, currency)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Duration</span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {totalDays || "—"} day{totalDays === 1 ? "" : "s"}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Rental subtotal</span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {formatMoney(subtotal, currency)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">
                        Discount{appliedPromo ? ` · ${appliedPromo}` : ""}
                      </span>
                      <span className={discountAmount ? "font-semibold text-emerald-600 dark:text-emerald-400" : "font-semibold text-slate-400"}>
                        {discountAmount ? `− ${formatMoney(discountAmount, currency)}` : "—"}
                      </span>
                    </div>
                    {bookingType === "with_driver" && (
                      <div className="flex justify-between">
                        <span className="text-slate-500">Driver service</span>
                        <span className="font-semibold text-slate-900 dark:text-white">{formatMoney(driverFee, currency)}</span>
                      </div>
                    )}
                  </div>
                  <div className="mt-4 flex items-end justify-between">
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      Total amount
                    </span>
                    <span className="font-display text-2xl font-black text-blue-700 dark:text-blue-400">
                      {formatMoney(totalPrice, currency)}
                    </span>
                  </div>
                  <div className="mt-4 flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
                    <FiCheckCircle /> No charge until you pay
                  </div>
                </div>
              </div>
            </TiltCard>
          </aside>
        </div>
      </div>
    </main>
  );
}
