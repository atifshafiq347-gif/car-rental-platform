import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  FiArrowLeft,
  FiCalendar,
  FiCheckCircle,
  FiDroplet,
  FiHeart,
  FiMapPin,
  FiSettings,
  FiShield,
  FiStar,
  FiUsers,
  FiZap,
} from "react-icons/fi";
import { toast } from "react-toastify";
import carService from "../../services/carService";
import bookingService from "../../services/bookingService";
import reviewService from "../../services/reviewService";
import { addFavourite, listFavourites, removeFavourite } from "../../services/riderExtrasService";
import Loader from "../../components/common/Loader";
import Button from "../../components/common/Button";
import TiltCard from "../../components/three/TiltCard";
import Reveal from "../../components/three/Reveal";
import { useAuth } from "../../context/AuthContext";
import { useI18n } from "../../context/I18nContext";

const fallbackImage =
  "https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?auto=format&fit=crop&w=1200&q=80";
const carImage = (image) => image?.url || image || fallbackImage;

export default function CarDetail() {
  const { t } = useI18n();
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [car, setCar] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [selectedImage, setSelectedImage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [userBookings, setUserBookings] = useState([]);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewBookingId, setReviewBookingId] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewMessage, setReviewMessage] = useState("");
  const [isFavourite, setIsFavourite] = useState(false);
  const [favouriteBusy, setFavouriteBusy] = useState(false);

  useEffect(() => {
    if (!user) {
      setIsFavourite(false);
      return;
    }
    listFavourites()
      .then((data) =>
        setIsFavourite(
          (data.favourites || []).some((item) => String(item.car?._id) === String(id))
        )
      )
      .catch(() => {});
  }, [id, user]);

  const toggleFavourite = async () => {
    if (!user) {
      toast.info("Log in to save favourite cars.");
      return;
    }
    setFavouriteBusy(true);
    try {
      if (isFavourite) {
        await removeFavourite(id);
        setIsFavourite(false);
        toast.success("Removed from favourites.");
      } else {
        await addFavourite(id);
        setIsFavourite(true);
        toast.success("Saved to your favourite cars.");
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not update favourites.");
    } finally {
      setFavouriteBusy(false);
    }
  };

  useEffect(() => {
    if (!user) return undefined;
    let active = true;
    bookingService
      .getMyBookings()
      .then((data) => {
        if (!active) return;
        const completed = (data.bookings || []).filter(
          (booking) =>
            String(booking.car?._id || booking.car) === String(id) &&
            booking.status === "completed"
        );
        setUserBookings(completed);
        if (completed.length) setReviewBookingId(completed[0]._id);
      })
      .catch(() => {
        /* Non-blocking. */
      });
    return () => {
      active = false;
    };
  }, [id, user]);

  useEffect(() => {
    let active = true;
    carService
      .getCarById(id)
      .then((data) => {
        if (active) {
          setCar(data.car);
          setReviews(data.reviews || []);
        }
      })
      .catch((error) => {
        if (active) toast.error(error.response?.data?.message || "Could not load this car.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const rating = useMemo(() => {
    if (!reviews.length) return null;
    const total = reviews.reduce((sum, review) => sum + Number(review.rating || 0), 0);
    return (total / reviews.length).toFixed(1);
  }, [reviews]);

  if (loading) return <Loader fullScreen label="Loading car details…" />;
  if (!car) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-black text-slate-900 dark:text-white">
          {t("page.carDetail.notFound")}
        </h1>
        <Link to="/cars" className="mt-5 inline-block">
          <Button variant="secondary">{t("page.carDetail.backToCars")}</Button>
        </Link>
      </main>
    );
  }

  const images = car.images?.length ? car.images : [null];
  const specs = [
    { label: "Year", value: car.year, icon: FiCalendar },
    { label: "Seats", value: car.seats || "—", icon: FiUsers },
    { label: "Transmission", value: car.transmission || "—", icon: FiSettings },
    { label: "Fuel", value: car.fuelType || "—", icon: FiDroplet },
    { label: "Category", value: car.category, icon: FiZap },
    { label: "Owner", value: car.owner?.name || "Verified owner", icon: FiShield },
  ];

  const startBooking = () => {
    if (!user) {
      toast.info("Log in to book this car.");
      navigate("/login", { state: { from: `/cars/${id}` } });
      return;
    }
    if (user.role !== "user") {
      toast.info("Only renter accounts can book cars.");
      return;
    }
    navigate(`/booking/${id}`);
  };

  const submitReview = async (event) => {
    event.preventDefault();
    if (!reviewBookingId) {
      toast.info("You can review this car after completing a booking.");
      return;
    }
    setSubmittingReview(true);
    setReviewMessage("");
    try {
      await reviewService.createReview({
        bookingId: reviewBookingId,
        rating: reviewRating,
        comment: reviewComment.trim(),
      });
      setReviewComment("");
      setReviewMessage("Thanks! Your review was submitted and will appear once an admin approves it.");
      toast.success("Review submitted for moderation.");
    } catch (error) {
      const message = error.response?.data?.message || "Could not post your review.";
      setReviewMessage(message);
      toast.error(message);
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <main className="min-h-[70vh] overflow-hidden">
      <div className="relative mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="orb -left-24 top-20 h-64 w-64 bg-blue-300/50 dark:bg-blue-700/20" />
        <div className="orb -right-16 top-40 h-72 w-72 bg-violet-300/40 dark:bg-violet-700/20" />

        <Link
          to="/cars"
          className="relative inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-blue-700 dark:text-slate-400 dark:hover:text-blue-300"
        >
          <FiArrowLeft className="rtl-flip" /> {t("page.carDetail.backToCars")}
        </Link>

        <div className="relative mt-5 grid gap-8 lg:grid-cols-[1.25fr_.75fr]">
          <section>
            <TiltCard intensity={4} lift={4}>
              <div className="group relative overflow-hidden rounded-[2rem] border border-slate-200/80 bg-slate-100 shadow-3d dark:border-slate-800 dark:bg-slate-900">
                <img
                  loading="lazy"
                  src={carImage(images[selectedImage])}
                  alt={`${car.brand} ${car.model}`}
                  className="h-72 w-full object-cover transition duration-700 group-hover:scale-[1.03] sm:h-[470px]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-slate-950/5 to-transparent" />
                <div className="sheen absolute inset-0" />
                <div className="absolute left-5 top-5 flex flex-wrap gap-2">
                  <span className="rounded-full border border-white/40 bg-white/90 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-blue-700 shadow-sm backdrop-blur">
                    {car.category}
                  </span>
                  {car.isAvailable !== false && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/90 px-3 py-1 text-[10px] font-black text-white shadow-sm backdrop-blur">
                      <FiCheckCircle size={11} /> Available now
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={toggleFavourite}
                  disabled={favouriteBusy}
                  aria-pressed={isFavourite}
                  aria-label={isFavourite ? "Remove from favourites" : "Save to favourites"}
                  className={`absolute right-5 top-5 grid h-10 w-10 place-items-center rounded-full shadow-sm backdrop-blur transition hover:scale-105 disabled:opacity-60 ${
                    isFavourite ? "bg-rose-500 text-white" : "bg-white/90 text-slate-600 hover:text-rose-500"
                  }`}
                >
                  <FiHeart size={17} fill={isFavourite ? "currentColor" : "none"} />
                </button>
                <div className="absolute inset-x-5 bottom-5 flex items-end justify-between gap-3 text-white">
                  <div>
                    <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-blue-200">
                      <FiMapPin size={11} /> {car.location}
                    </p>
                    <h1 className="mt-1 font-display text-2xl font-black tracking-tight sm:text-4xl">
                      {car.brand} {car.model}
                    </h1>
                  </div>
                  <span className="flex shrink-0 items-center gap-1 rounded-full bg-black/40 px-3 py-1.5 text-xs font-bold backdrop-blur">
                    <FiStar className="fill-current text-amber-300" /> {rating || "New"}
                  </span>
                </div>
              </div>
            </TiltCard>

            {images.length > 1 && (
              <div className="mt-3 grid grid-cols-4 gap-3">
                {images.slice(0, 4).map((image, index) => (
                  <button
                    key={image?._id || image?.publicId || index}
                    onClick={() => setSelectedImage(index)}
                    className={`overflow-hidden rounded-2xl border-2 transition hover:-translate-y-0.5 ${
                      selectedImage === index
                        ? "border-blue-600 shadow-lg shadow-blue-600/20"
                        : "border-transparent opacity-75 hover:opacity-100"
                    }`}
                    aria-label={`View image ${index + 1}`}
                  >
                    <img loading="lazy" src={carImage(image)} alt="" className="h-20 w-full object-cover" />
                  </button>
                ))}
              </div>
            )}

            <div className="mt-8">
              <p className="text-[11px] font-black uppercase tracking-[0.24em] text-blue-700 dark:text-blue-400">
                {car.category} · {car.year}
              </p>
              <p className="mt-3 max-w-3xl leading-7 text-slate-600 dark:text-slate-400">
                {car.description || "A great option for your next trip."}
              </p>

              <h2 className="mt-9 font-display text-xl font-black text-slate-950 dark:text-white">
                {t("page.carDetail.vehicleDetails")}
              </h2>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {specs.map(({ label, value, icon: Icon }) => (
                  <TiltCard key={label} intensity={5} lift={4}>
                    <div className="group rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition hover:border-blue-200 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
                      <span className="inline-flex rounded-lg bg-blue-50 p-2 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">
                        <Icon size={14} />
                      </span>
                      <p className="mt-2 text-[10px] font-black uppercase tracking-[0.14em] text-slate-400">
                        {label}
                      </p>
                      <p className="mt-1 truncate text-sm font-bold text-slate-900 dark:text-white">
                        {value}
                      </p>
                    </div>
                  </TiltCard>
                ))}
              </div>

              {car.features?.length > 0 && (
                <>
                  <h2 className="mt-9 font-display text-xl font-black text-slate-950 dark:text-white">
                    {t("page.carDetail.features")}
                  </h2>
                  <ul className="mt-4 flex flex-wrap gap-2">
                    {car.features.map((feature) => (
                      <li
                        key={feature}
                        className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-700 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
                      >
                        <FiZap className="text-blue-700 dark:text-blue-400" /> {feature}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </section>

          <aside>
            <div className="lg:sticky lg:top-24">
              <TiltCard intensity={4} lift={4}>
                <div className="relative overflow-hidden rounded-[2rem] border border-slate-200/80 bg-white/90 p-6 shadow-3d backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
                  <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-blue-100/70 blur-2xl dark:bg-blue-500/10" />
                  <div className="relative">
                    <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-400">
                      Rental price
                    </p>
                    <p className="mt-1 flex items-end gap-1">
                      <span className="bg-gradient-to-r from-blue-700 to-violet-600 bg-clip-text font-display text-4xl font-black text-transparent dark:from-blue-400 dark:to-violet-400">
                        ${Number(car.pricePerDay).toLocaleString()}
                      </span>
                      <span className="pb-1 text-sm font-medium text-slate-500">/ day</span>
                    </p>
                    <Button className="btn-3d mt-5 w-full rounded-xl py-3" onClick={startBooking}>
                      <FiCalendar /> {t("page.carDetail.book")}
                    </Button>
                    <p className="mt-3 text-center text-[11px] text-slate-500">
                      Your total is calculated from your selected dates.
                    </p>

                    <div className="mt-6 space-y-2 border-t border-slate-100 pt-5 text-[12px] dark:border-slate-800">
                      <p className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
                        <FiShield className="text-emerald-500" /> Free cancellation before approval
                      </p>
                      <p className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
                        <FiCheckCircle className="text-emerald-500" /> Secure encrypted checkout
                      </p>
                      <p className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
                        <FiStar className="text-amber-500" /> {rating ? `Rated ${rating} by renters` : "No ratings yet"}
                      </p>
                    </div>

                    <div className="mt-5 flex items-center gap-3 rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/60">
                      <span className="grid h-10 w-10 place-items-center rounded-full bg-gradient-to-br from-blue-600 to-violet-600 font-black text-white">
                        {(car.owner?.name || "C").charAt(0).toUpperCase()}
                      </span>
                      <div>
                        <p className="text-sm font-bold text-slate-900 dark:text-white">
                          Hosted by {car.owner?.name || "Car owner"}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Contact details are shared through the booking process.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </TiltCard>
            </div>
          </aside>
        </div>

        <section className="relative mt-12">
          <h2 className="font-display text-2xl font-black text-slate-950 dark:text-white">
            {t("page.carDetail.guestReviews")}{" "}
            <span className="font-semibold text-slate-400">({reviews.length})</span>
          </h2>
          {user && userBookings.length > 0 && (
            <form
              onSubmit={submitReview}
              className="mb-6 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <p className="text-sm font-black text-slate-950 dark:text-white">Share your experience</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Only completed bookings can be reviewed. Your review helps other renters.
              </p>
              {userBookings.length > 1 && (
                <label className="mt-3 block text-xs font-bold text-slate-600 dark:text-slate-300">
                  Booking
                  <select
                    value={reviewBookingId}
                    onChange={(event) => setReviewBookingId(event.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  >
                    {userBookings.map((booking) => (
                      <option key={booking._id} value={booking._id}>
                        {new Date(booking.startDate).toLocaleDateString()} – {new Date(booking.endDate).toLocaleDateString()}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <div className="mt-3 flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setReviewRating(value)}
                    aria-label={`Rate ${value} stars`}
                    className={`grid h-9 w-9 place-items-center rounded-lg transition ${
                      value <= reviewRating
                        ? "bg-amber-50 text-amber-500 dark:bg-amber-500/15"
                        : "text-slate-300 hover:text-amber-400 dark:text-slate-600"
                    }`}
                  >
                    <FiStar className={value <= reviewRating ? "fill-current" : ""} />
                  </button>
                ))}
                <span className="ml-2 text-sm font-bold text-slate-700 dark:text-slate-200">{reviewRating}/5</span>
              </div>
              <textarea
                value={reviewComment}
                onChange={(event) => setReviewComment(event.target.value)}
                rows={3}
                maxLength={2000}
                placeholder="What did you like? Anything to improve?"
                className="mt-3 w-full resize-none rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
              {reviewMessage && (
                <p className="mt-2 text-xs font-semibold text-slate-500 dark:text-slate-400">{reviewMessage}</p>
              )}
              <button
                type="submit"
                disabled={submittingReview}
                className="mt-3 inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2 text-sm font-bold text-white transition hover:bg-blue-800 disabled:opacity-60"
              >
                {submittingReview ? "Posting…" : "Post review"}
              </button>
            </form>
          )}

          {reviews.length ? (
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {reviews.map((review, index) => (
                <Reveal key={review._id} delay={Math.min(index * 60, 240)}>
                  <article className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-bold text-slate-900 dark:text-white">
                        {review.user?.name || "Renter"}
                      </p>
                      <span className="flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-sm font-semibold text-amber-600 dark:bg-amber-500/10">
                        <FiStar className="fill-current" /> {review.rating}/5
                      </span>
                    </div>
                    <p className="mt-3 leading-6 text-slate-600 dark:text-slate-400">
                      {review.comment || "No written comment."}
                    </p>
                  </article>
                </Reveal>
              ))}
            </div>
          ) : (
            <p className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-white p-5 text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
              {t("page.carDetail.noReviews")}
            </p>
          )}
        </section>
      </div>
    </main>
  );
}
