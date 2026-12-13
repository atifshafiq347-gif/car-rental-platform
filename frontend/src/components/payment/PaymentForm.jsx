import { useMemo, useRef, useState } from "react";
import { toast } from "react-toastify";
import {
  FiAlertTriangle,
  FiCheck,
  FiChevronDown,
  FiCreditCard,
  FiLock,
  FiMail,
  FiShield,
  FiX,
  FiZap,
} from "react-icons/fi";
import {
  SiAmericanexpress,
  SiApplepay,
  SiDiscover,
  SiGooglepay,
  SiMastercard,
  SiVisa,
} from "react-icons/si";
import bookingService from "../../services/bookingService";
import {
  SANDBOX_CARD,
  TEST_CARDS,
  detectBrand,
  formatCardNumber,
  formatExpiry,
  formatMoney,
  onlyDigits,
  validateCard,
  validateCardField,
} from "../../lib/cardUtils";
import ProcessingOverlay from "./ProcessingOverlay";

const brandIcons = {
  visa: SiVisa,
  mastercard: SiMastercard,
  amex: SiAmericanexpress,
  discover: SiDiscover,
};

const ERROR_TITLES = {
  insufficient_funds: "Card declined · insufficient funds",
  card_declined: "Your card was declined",
  generic_decline: "Your card was declined",
  do_not_honor: "Your bank declined the payment",
  incorrect_cvc: "Security code is incorrect",
  invalid_cvc: "Security code is incorrect",
  expired_card: "This card has expired",
  processing_error: "The payment processor is busy",
  incorrect_number: "Card number is incorrect",
  invalid_number: "Card number is incorrect",
  card_not_supported: "Card type not supported",
  authentication_required: "Bank verification required",
  invalid_postal_code: "Billing postal code is invalid",
  rate_limited: "Too many payment attempts",
  network_error: "We couldn't reach the payment gateway",
};

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function CardInput({
  id,
  label,
  icon: Icon,
  error,
  hint,
  inputRef,
  right,
  className = "",
  inputClassName = "",
  ...props
}) {
  return (
    <div className={`min-w-0 ${className}`}>
      <label
        htmlFor={id}
        className="mb-1.5 flex items-center gap-1.5 text-[11px] font-black uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400"
      >
        {Icon ? <Icon size={12} className="text-blue-600 dark:text-blue-400" /> : null}
        {label}
      </label>
      <div
        className={`field-3d relative flex items-center rounded-xl border bg-white/90 dark:bg-slate-950/60 ${
          error
            ? "is-invalid border-rose-400 dark:border-rose-500/70"
            : "border-slate-200 focus-within:border-blue-500 dark:border-slate-700 dark:focus-within:border-blue-400"
        }`}
      >
        <input
          id={id}
          ref={inputRef}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
          className={`h-12 w-full min-w-0 rounded-xl bg-transparent px-3.5 text-[15px] font-semibold tracking-wide text-slate-900 outline-none placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-400 dark:text-white dark:placeholder:text-slate-500 ${inputClassName}`}
          {...props}
        />
        {right ? <span className="mr-3 shrink-0">{right}</span> : null}
      </div>
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-1.5 flex items-start gap-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
          <FiAlertTriangle className="mt-0.5 shrink-0" size={11} /> {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-[11px] text-slate-400 dark:text-slate-500">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export default function PaymentForm({
  booking,
  amount,
  currency = "USD",
  user,
  onPaid,
  onCardChange,
  onFocusChange,
}) {
  const [method, setMethod] = useState("card");
  const [card, setCard] = useState({
    number: "",
    expiry: "",
    cvc: "",
    name: user?.name || "",
    postalCode: "",
    email: user?.email || "",
    country: "Pakistan",
  });
  const [touched, setTouched] = useState({});
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [processingLabel, setProcessingLabel] = useState("Card");
  const [agree, setAgree] = useState(false);
  const [agreeError, setAgreeError] = useState("");

  const numberRef = useRef(null);
  const expiryRef = useRef(null);
  const cvcRef = useRef(null);
  const nameRef = useRef(null);
  const postalRef = useRef(null);
  const bannerRef = useRef(null);

  const brand = detectBrand(card.number);
  const BrandIcon = brand ? brandIcons[brand.key] : null;
  const cvcLength = brand?.cvcLength || 3;

  const amountLabel = useMemo(() => formatMoney(amount, currency), [amount, currency]);

  const updateCard = (patch, focusField) => {
    const next = { ...card, ...patch };
    setCard(next);
    onCardChange?.(next);
    if (focusField) onFocusChange?.(focusField);

    if (Object.keys(touched).some((key) => touched[key])) {
      setErrors((current) => {
        const nextErrors = { ...current };
        Object.keys(patch).forEach((key) => {
          if (!touched[key]) return;
          const message = validateCardField(key, next);
          if (message) nextErrors[key] = message;
          else delete nextErrors[key];
        });
        return nextErrors;
      });
    }
    if (serverError?.param && patch[serverError.param] !== undefined) {
      setServerError(null);
    }
  };

  const blurField = (field) => {
    setTouched((current) => ({ ...current, [field]: true }));
    const message = validateCardField(field, card);
    setErrors((current) => ({ ...current, [field]: message }));
  };

  const focusField = (field) => (event) => {
    onFocusChange?.(field);
    const input = event?.currentTarget;
    if (input?.setSelectionRange && field !== "cvc") {
      const end = input.value.length;
      requestAnimationFrame(() => input.setSelectionRange(end, end));
    }
  };

  const handleNumber = (event) => {
    const formatted = formatCardNumber(event.target.value);
    const digits = onlyDigits(formatted);
    const detected = detectBrand(digits);
    const complete = detected?.lengths?.includes(digits.length);
    updateCard({ number: formatted });
    if (complete) expiryRef.current?.focus();
  };

  const handleExpiry = (event) => {
    const formatted = formatExpiry(event.target.value);
    updateCard({ expiry: formatted });
    if (onlyDigits(formatted).length === 4) cvcRef.current?.focus();
  };

  const handleCvc = (event) => {
    const value = onlyDigits(event.target.value).slice(0, cvcLength);
    updateCard({ cvc: value });
    if (value.length === cvcLength) nameRef.current?.focus();
  };

  const fillTestCard = (number) => {
    const next = {
      ...card,
      number,
      expiry: card.expiry || "12/34",
      cvc: card.cvc || "123",
      name: card.name || user?.name || "DriveEasy Customer",
      postalCode: card.postalCode || "54000",
    };
    setCard(next);
    onCardChange?.(next);
    setErrors({});
    setServerError(null);
    numberRef.current?.focus();
  };

  const applyServerError = (error) => {
    const status = error?.response?.status;
    const data = error?.response?.data || {};
    const code = data.declineCode || data.code || (status === 429 ? "rate_limited" : "payment_error");
    const isDecline = status === 402;

    const friendly = {
      title: ERROR_TITLES[code] || (isDecline ? "Your card was declined" : "Payment could not be completed"),
      message:
        data.message ||
        (status === 429
          ? "Too many attempts. Wait a moment before trying again."
          : "The payment gateway didn't respond as expected. Please try again."),
      code,
      param: data.param,
      fatal: status === 409 || status === 403,
      retry: true,
    };

    if (!error?.response) {
      friendly.title = ERROR_TITLES.network_error;
      friendly.message =
        "We couldn't reach the payment gateway. Your card was not charged — check your connection and try again.";
      friendly.code = "network_error";
      friendly.param = null;
    }

    setServerError(friendly);

    if (data.param) {
      setErrors((current) => ({ ...current, [data.param]: data.message }));
      setTouched((current) => ({ ...current, [data.param]: true }));
      const refs = { number: numberRef, expiry: expiryRef, cvc: cvcRef, name: nameRef, postalCode: postalRef };
      requestAnimationFrame(() => refs[data.param]?.current?.focus());
    }

    requestAnimationFrame(() => {
      bannerRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
    toast.error(friendly.message);
  };

  const validateAll = () => {
    const nextErrors = validateCard(card);
    setErrors((current) => ({ ...current, ...nextErrors }));
    setTouched({ number: true, expiry: true, cvc: true, name: true, postalCode: true });
    return nextErrors;
  };

  const pay = async (cardOverride, label) => {
    if (processing) return;
    setServerError(null);

    if (!cardOverride) {
      if (!agree) {
        setAgreeError("Please accept the rental terms to continue.");
        return;
      }
      const nextErrors = validateAll();
      const firstInvalid = ["number", "expiry", "cvc", "name", "postalCode"].find(
        (field) => nextErrors[field]
      );
      if (firstInvalid) {
        const refs = { number: numberRef, expiry: expiryRef, cvc: cvcRef, name: nameRef, postalCode: postalRef };
        refs[firstInvalid]?.current?.focus();
        toast.error(nextErrors[firstInvalid]);
        return;
      }
      setAgreeError("");
    }

    const payload = cardOverride || card;
    setProcessingLabel(label);
    setProcessing(true);

    try {
      const request = bookingService.processCardPayment(booking._id, {
        number: onlyDigits(payload.number),
        name: payload.name,
        expiry: payload.expiry,
        cvc: onlyDigits(payload.cvc),
        postalCode: payload.postalCode,
        email: payload.email,
        country: payload.country,
      });
      const [response] = await Promise.all([request, wait(1900)]);
      setProcessing(false);
      onPaid?.(response);
    } catch (error) {
      await wait(450);
      setProcessing(false);
      applyServerError(error);
    }
  };

  const submit = (event) => {
    event.preventDefault();
    pay();
  };

  const walletPay = (wallet) => {
    if (!agree) {
      setAgreeError("Please accept the rental terms to continue.");
      return;
    }
    setAgreeError("");
    const walletCard = {
      ...SANDBOX_CARD,
      name: card.name || user?.name || SANDBOX_CARD.name,
      postalCode: card.postalCode || SANDBOX_CARD.postalCode,
    };
    pay(walletCard, wallet);
  };

  return (
    <>
      <form onSubmit={submit} noValidate className="space-y-5">
        {/* Method selector */}
        <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-slate-200/80 bg-slate-100/70 p-1.5 dark:border-slate-800 dark:bg-slate-900/60">
          {[
            { key: "card", label: "Credit / debit card", Icon: FiCreditCard },
            { key: "wallet", label: "Digital wallet", Icon: FiZap },
          ].map(({ key, label, Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setMethod(key);
                setServerError(null);
              }}
              aria-pressed={method === key}
              className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-[12px] font-black transition sm:flex-none sm:px-4 ${
                method === key
                  ? "bg-white text-slate-950 shadow-sm ring-1 ring-slate-200 dark:bg-slate-800 dark:text-white dark:ring-slate-700"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
              }`}
            >
              <Icon size={14} /> {label}
            </button>
          ))}
          <span className="ml-auto hidden items-center gap-1.5 rounded-lg bg-emerald-500/10 px-2.5 py-1.5 text-[10px] font-black uppercase tracking-wider text-emerald-700 ring-1 ring-emerald-500/20 dark:text-emerald-300 sm:inline-flex">
            <FiLock size={10} /> Secure
          </span>
        </div>

        {/* Server error / decline banner */}
        {serverError && (
          <div
            ref={bannerRef}
            role="alert"
            className={`relative overflow-hidden rounded-2xl border p-4 pr-10 ${
              serverError.fatal
                ? "border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100"
                : "border-rose-300 bg-rose-50 text-rose-950 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-100"
            }`}
          >
            <div className="flex items-start gap-3">
              <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/70 text-rose-600 shadow-sm dark:bg-white/10 dark:text-rose-300">
                <FiAlertTriangle size={17} />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-black">{serverError.title}</p>
                <p className="mt-1 text-[13px] leading-5 opacity-90">{serverError.message}</p>
                <p className="mt-2 text-[11px] font-semibold opacity-70">
                  {serverError.fatal
                    ? "This booking can no longer be paid. Return to your bookings for details."
                    : "Your card was not charged. Fix the details above or try another card."}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <code className="rounded-md bg-black/5 px-2 py-1 font-mono text-[10px] font-semibold dark:bg-white/10">
                    code: {serverError.code}
                  </code>
                  {serverError.param && (
                    <span className="text-[10px] font-semibold opacity-70">
                      field: {serverError.param}
                    </span>
                  )}
                  {!serverError.fatal && (
                    <button
                      type="button"
                      onClick={() => {
                        setServerError(null);
                        numberRef.current?.focus();
                      }}
                      className="rounded-lg bg-white/80 px-2.5 py-1 text-[10px] font-black text-slate-900 shadow-sm transition hover:bg-white dark:bg-white/15 dark:text-white"
                    >
                      Try another card
                    </button>
                  )}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setServerError(null)}
              aria-label="Dismiss payment error"
              className="absolute right-3 top-3 rounded-lg p-1.5 opacity-60 transition hover:bg-black/5 hover:opacity-100 dark:hover:bg-white/10"
            >
              <FiX size={14} />
            </button>
          </div>
        )}

        {method === "card" ? (
          <>
            <div className="space-y-4 rounded-2xl border border-slate-200/80 bg-white/70 p-4 shadow-sm dark:border-slate-800 dark:bg-slate-950/40 sm:p-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 text-sm font-black text-slate-950 dark:text-white">
                  <span className="grid h-7 w-7 place-items-center rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">
                    <FiCreditCard size={14} />
                  </span>
                  Card details
                </h2>
                <div className="flex items-center gap-1.5 text-slate-400">
                  <SiVisa size={20} aria-label="Visa" />
                  <SiMastercard size={18} aria-label="Mastercard" />
                  <SiAmericanexpress size={18} aria-label="American Express" />
                  <SiDiscover size={18} aria-label="Discover" />
                </div>
              </div>

              <CardInput
                id="card-number"
                label="Card number"
                icon={FiCreditCard}
                inputRef={numberRef}
                value={card.number}
                onChange={handleNumber}
                onBlur={() => blurField("number")}
                onFocus={focusField("number")}
                placeholder="1234 1234 1234 1234"
                inputMode="numeric"
                autoComplete="cc-number"
                maxLength={brand?.key === "amex" ? 17 : 23}
                error={errors.number}
                inputClassName="font-mono tracking-[0.08em]"
                right={
                  BrandIcon ? (
                    <BrandIcon size={26} className="text-slate-700 dark:text-slate-200" aria-label={brand.label} />
                  ) : (
                    <FiCreditCard size={18} className="text-slate-300" />
                  )
                }
              />

              <div className="grid grid-cols-2 gap-3">
                <CardInput
                  id="card-expiry"
                  label="Expiry date"
                  inputRef={expiryRef}
                  value={card.expiry}
                  onChange={handleExpiry}
                  onBlur={() => blurField("expiry")}
                  onFocus={focusField("expiry")}
                  placeholder="MM/YY"
                  inputMode="numeric"
                  autoComplete="cc-exp"
                  maxLength={5}
                  error={errors.expiry}
                  inputClassName="font-mono"
                />
                <CardInput
                  id="card-cvc"
                  label="Security code"
                  inputRef={cvcRef}
                  value={card.cvc}
                  onChange={handleCvc}
                  onBlur={() => blurField("cvc")}
                  onFocus={() => onFocusChange?.("cvc")}
                  placeholder={brand?.key === "amex" ? "1234" : "123"}
                  inputMode="numeric"
                  autoComplete="cc-csc"
                  maxLength={cvcLength}
                  error={errors.cvc}
                  inputClassName="font-mono"
                  right={<FiLock size={14} className="text-slate-300" />}
                />
              </div>

              <CardInput
                id="card-name"
                label="Name on card"
                inputRef={nameRef}
                value={card.name}
                onChange={(event) => updateCard({ name: event.target.value })}
                onBlur={() => blurField("name")}
                onFocus={focusField("name")}
                placeholder="As printed on your card"
                autoComplete="cc-name"
                error={errors.name}
                inputClassName="uppercase tracking-wide"
              />

              <div className="grid gap-3 sm:grid-cols-[1fr_1.1fr]">
                <CardInput
                  id="card-postal"
                  label="Billing postal code"
                  inputRef={postalRef}
                  value={card.postalCode}
                  onChange={(event) => updateCard({ postalCode: event.target.value })}
                  onBlur={() => blurField("postalCode")}
                  onFocus={focusField("postalCode")}
                  placeholder="54000"
                  autoComplete="postal-code"
                  maxLength={10}
                  error={errors.postalCode}
                />
                <div className="min-w-0">
                  <label
                    htmlFor="billing-country"
                    className="mb-1.5 block text-[11px] font-black uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400"
                  >
                    Billing country
                  </label>
                  <div className="field-3d relative flex items-center rounded-xl border border-slate-200 bg-white/90 dark:border-slate-700 dark:bg-slate-950/60">
                    <select
                      id="billing-country"
                      value={card.country}
                      onChange={(event) => updateCard({ country: event.target.value })}
                      className="h-12 w-full appearance-none rounded-xl bg-transparent px-3.5 pr-9 text-sm font-semibold text-slate-900 outline-none dark:text-white"
                    >
                      <option>Pakistan</option>
                      <option>United Arab Emirates</option>
                      <option>United States</option>
                      <option>United Kingdom</option>
                      <option>Canada</option>
                      <option>Australia</option>
                      <option>Saudi Arabia</option>
                      <option>Other</option>
                    </select>
                    <FiChevronDown className="pointer-events-none absolute right-3 text-slate-400" size={15} />
                  </div>
                </div>
              </div>

              <CardInput
                id="billing-email"
                label="Receipt email"
                icon={FiMail}
                type="email"
                value={card.email}
                onChange={(event) => updateCard({ email: event.target.value })}
                placeholder="you@example.com"
                autoComplete="email"
                hint="Your receipt and booking confirmation are sent here."
              />
            </div>

            {/* Sandbox test cards */}
            <details className="group rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-900/40">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-[12px] font-black text-slate-700 dark:text-slate-200">
                <span className="flex items-center gap-2">
                  <span className="grid h-6 w-6 place-items-center rounded-md bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                    <FiZap size={12} />
                  </span>
                  Sandbox test cards — try a decline on purpose
                </span>
                <FiChevronDown className="transition group-open:rotate-180" size={15} />
              </summary>
              <p className="mt-2 text-[11px] leading-5 text-slate-500 dark:text-slate-400">
                This is a sandbox gateway. No money moves. Use any future expiry and any
                3-digit CVC unless a card below says otherwise.
              </p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {TEST_CARDS.map((testCard) => (
                  <button
                    key={testCard.number}
                    type="button"
                    onClick={() => fillTestCard(testCard.number)}
                    className="group flex items-start gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md dark:border-slate-700 dark:bg-slate-900 dark:hover:border-blue-500/50"
                  >
                    <span
                      className={`mt-1 h-2 w-2 shrink-0 rounded-full ${
                        testCard.tone === "emerald"
                          ? "bg-emerald-500"
                          : testCard.tone === "amber"
                            ? "bg-amber-500"
                            : testCard.tone === "rose"
                              ? "bg-rose-500"
                              : "bg-slate-400"
                      }`}
                    />
                    <span className="min-w-0">
                      <span className="block font-mono text-[11px] font-bold tracking-wide text-slate-900 dark:text-white">
                        {testCard.number}
                      </span>
                      <span className="mt-0.5 block text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                        {testCard.label}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </details>
          </>
        ) : (
          <div className="rounded-2xl border border-slate-200/80 bg-white/70 p-5 dark:border-slate-800 dark:bg-slate-950/40">
            <h2 className="text-sm font-black text-slate-950 dark:text-white">Pay with your wallet</h2>
            <p className="mt-1 text-[12px] leading-5 text-slate-500 dark:text-slate-400">
              A saved wallet skips the card form. Wallets are simulated in this sandbox
              and approve instantly.
            </p>
            <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => walletPay("Apple Pay")}
                className="flex items-center justify-center gap-2 rounded-xl bg-black px-4 py-3.5 text-sm font-black text-white shadow-lg shadow-black/25 transition hover:-translate-y-0.5 hover:bg-slate-900"
              >
                <SiApplepay size={26} aria-hidden="true" /> Pay
              </button>
              <button
                type="button"
                onClick={() => walletPay("Google Pay")}
                className="flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3.5 text-sm font-black text-slate-900 shadow-lg shadow-slate-900/10 transition hover:-translate-y-0.5 hover:border-blue-300 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                <SiGooglepay size={24} aria-hidden="true" /> Pay
              </button>
            </div>
            <div className="mt-4 flex items-start gap-2 rounded-xl bg-blue-50 px-3.5 py-3 text-[11px] leading-5 text-blue-900 dark:bg-blue-500/10 dark:text-blue-200">
              <FiShield className="mt-0.5 shrink-0 text-emerald-600" />
              Wallets use a tokenised sandbox card. Your real wallet is never contacted.
            </div>
          </div>
        )}

        {/* Consent + submit */}
        <div className="space-y-3 border-t border-slate-200/80 pt-4 dark:border-slate-800">
          <label className="flex cursor-pointer items-start gap-2.5 text-[11px] leading-5 text-slate-600 dark:text-slate-400">
            <input
              type="checkbox"
              checked={agree}
              onChange={(event) => {
                setAgree(event.target.checked);
                if (event.target.checked) setAgreeError("");
              }}
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-blue-600 accent-blue-600 focus:ring-blue-500"
            />
            <span>
              I agree to the{" "}
              <a href="#rental-terms" className="font-bold text-blue-700 underline-offset-2 hover:underline dark:text-blue-400">
                rental terms
              </a>{" "}
              and the free cancellation policy. I authorise DriveEasy to charge{" "}
              <strong className="font-bold text-slate-900 dark:text-white">{amountLabel}</strong> for this booking.
            </span>
          </label>
          {agreeError && (
            <p role="alert" className="flex items-center gap-1.5 text-[11px] font-bold text-rose-600 dark:text-rose-400">
              <FiAlertTriangle size={12} /> {agreeError}
            </p>
          )}

          <button
            type="submit"
            disabled={processing || serverError?.fatal}
            className="btn-3d group flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-700 px-5 py-4 text-[15px] font-black text-white transition disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
          >
            <FiLock size={16} />
            {processing ? "Processing securely…" : `Pay ${amountLabel}`}
            <span className="ml-1 hidden items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-white/60 sm:inline-flex">
              <FiCheck size={11} /> encrypted
            </span>
          </button>

          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1"><FiShield className="text-emerald-500" /> PCI-DSS sandbox</span>
            <span className="inline-flex items-center gap-1"><FiLock className="text-emerald-500" /> 256-bit TLS</span>
            <span className="inline-flex items-center gap-1"><FiCreditCard className="text-emerald-500" /> No card data stored</span>
          </div>
          <p className="text-center text-[10px] leading-4 text-slate-400 dark:text-slate-500">
            Powered by DriveEasy Pay sandbox · Cards are validated and tokenised, never saved.
          </p>
        </div>
      </form>

      <ProcessingOverlay
        active={processing}
        amount={amount}
        currency={currency}
        method={processingLabel}
      />
    </>
  );
}
