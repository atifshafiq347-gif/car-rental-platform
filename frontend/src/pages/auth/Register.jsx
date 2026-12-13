import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import {
  FiArrowLeft,
  FiArrowRight,
  FiCheckCircle,
  FiRefreshCw,
  FiShield,
  FiSmartphone,
} from "react-icons/fi";
import { SiGoogle, SiGithub } from "react-icons/si";
import { MdDirectionsCar } from "react-icons/md";
import { useAuth } from "../../context/AuthContext";
import { useI18n } from "../../context/I18nContext";
import Button from "../../components/common/Button";
import Input from "../../components/common/Input";
import OtpInput from "../../components/common/OtpInput";
import AuthStepBadge from "../../components/auth/AuthStepBadge";

function destinationForRole(role) {
  if (role === "owner") return "/owner/dashboard";
  if (role === "admin") return "/admin/dashboard";
  return "/";
}

function normalisePhone(value) {
  return value.replace(/[\s().-]/g, "");
}

const oauthButtonClass =
  "inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[13px] font-semibold text-slate-800 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-slate-600";

export default function Register() {
  const { t } = useI18n();
  const { requestRegisterOtp, verifyRegisterOtp, resendOtp } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
    role: "user",
  });
  const [step, setStep] = useState("details");
  const [challenge, setChallenge] = useState(null);
  const [code, setCode] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);

  const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
  const update = (event) =>
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setTimeout(() => setCooldown((seconds) => Math.max(0, seconds - 1)), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const applyChallenge = (data) => {
    setChallenge(data);
    setCode("");
    setErrors({});
    setCooldown(Number(data?.resendAfterSeconds) || 0);
    setStep("verify");
  };

  const handleRequestCode = async (event) => {
    event.preventDefault();
    const nextErrors = {};
    if (!form.firstName.trim()) nextErrors.firstName = "First name is required.";
    if (!form.lastName.trim()) nextErrors.lastName = "Last name is required.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      nextErrors.email = "Enter a valid email address.";
    }
    if (form.phone.trim() && !/^\+[1-9]\d{7,14}$/.test(normalisePhone(form.phone))) {
      nextErrors.phone = "Include your country code, e.g. +923001234567.";
    }
    if (form.password.length < 8) nextErrors.password = "Use at least 8 characters.";
    if (form.confirmPassword !== form.password) nextErrors.confirmPassword = "Passwords do not match.";
    if (!["user", "owner"].includes(form.role)) nextErrors.role = "Choose a valid account type.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    setSubmitting(true);
    try {
      const data = await requestRegisterOtp({
        name: `${form.firstName.trim()} ${form.lastName.trim()}`.trim(),
        email: form.email.trim(),
        ...(form.phone.trim() ? { phone: normalisePhone(form.phone) } : {}),
        password: form.password,
        role: form.role,
      });
      toast.success(data.message || "Verification code sent.");
      applyChallenge(data);
    } catch (error) {
      const responseData = error.response?.data;
      if (responseData?.code === "EMAIL_IN_USE") {
        setErrors((current) => ({ ...current, email: responseData.message }));
      } else if (responseData?.code === "PHONE_IN_USE") {
        setErrors((current) => ({ ...current, phone: responseData.message }));
      }
      toast.error(responseData?.message || error.message || "Unable to start registration.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerify = async (event) => {
    event.preventDefault();
    if (code.length !== 6) {
      setErrors({ code: "Enter all 6 digits of the code." });
      return;
    }
    setErrors({});
    setVerifying(true);
    try {
      const user = await verifyRegisterOtp({
        challengeId: challenge?.challengeId,
        code,
      });
      toast.success(
        user.role === "owner"
          ? "Account verified! Owner approval may be required before listing cars."
          : "Account verified. Welcome to DriveEasy!",
      );
      navigate(destinationForRole(user.role), { replace: true });
    } catch (error) {
      const message =
        error.response?.data?.message || error.message || "Verification failed. Please try again.";
      setErrors({ code: message });
      if (error.response?.status === 429 || error.response?.status === 410) {
        toast.error(message);
      }
    } finally {
      setVerifying(false);
    }
  };

  const handleResend = async () => {
    if (!challenge?.challengeId || cooldown > 0) return;
    setResending(true);
    try {
      const data = await resendOtp(challenge.challengeId);
      setChallenge((current) => ({ ...current, ...data }));
      setCode("");
      setErrors({});
      setCooldown(Number(data.resendAfterSeconds) || 0);
      toast.success(data.message || "A new code has been sent.");
    } catch (error) {
      const message =
        error.response?.data?.message || error.message || "Unable to resend the code.";
      toast.error(message);
      if (error.response?.data?.retryAfter) setCooldown(Number(error.response.data.retryAfter));
    } finally {
      setResending(false);
    }
  };

  const backToDetails = () => {
    setStep("details");
    setChallenge(null);
    setCode("");
    setErrors({});
    setCooldown(0);
  };

  return (
    <main className="relative overflow-hidden bg-slate-50 py-10 dark:bg-slate-950 sm:py-14">
      <div className="orb -left-20 top-16 h-72 w-72 bg-blue-300/60" />
      <div className="orb -right-24 bottom-10 h-80 w-80 bg-violet-300/50" />

      <div className="relative mx-auto grid w-full max-w-6xl items-stretch gap-8 px-4 sm:px-6 lg:grid-cols-[1.05fr_.95fr] lg:px-8">
        {/* Showcase panel */}
        <section className="perspective-1000 relative hidden overflow-hidden rounded-[2rem] bg-slate-950 p-10 text-white shadow-3d lg:block">
          <img
            src="https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?auto=format&fit=crop&w=1400&q=90"
            alt=""
            aria-hidden="true"
            className="absolute inset-0 h-full w-full object-cover opacity-45"
          />
          <div className="absolute inset-0 bg-gradient-to-br from-blue-950 via-slate-950/85 to-slate-950" />
          <div className="hero-grid absolute inset-0 opacity-60" />
          <div className="stage-beam pointer-events-none absolute inset-x-0 bottom-0 h-2/3" />

          {/* Floating depth layer: membership card hovering over the scene */}
          <div className="pointer-events-none absolute right-6 top-24 w-56 animate-float rounded-2xl border border-white/15 bg-white/10 p-3.5 shadow-3d backdrop-blur-xl sm:right-8">
            <div className="flex items-center justify-between text-[9px] font-black uppercase tracking-[0.18em] text-blue-200">
              <span>DriveEasy club</span>
              <span className="text-emerald-300">free</span>
            </div>
            <p className="mt-2 text-sm font-black tracking-tight">Your member card</p>
            <div className="mt-1 flex items-center justify-between text-[11px] text-slate-300">
              <span>Unlimited bookings</span>
              <span className="font-black text-white">0 fees</span>
            </div>
            <div className="mt-2.5 flex gap-1">
              {[0, 1, 2, 3, 4].map((dot) => (
                <span key={dot} className="h-1 flex-1 rounded-full bg-gradient-to-r from-blue-400/80 to-cyan-300/80" />
              ))}
            </div>
          </div>
          <div className="pointer-events-none absolute bottom-24 left-6 hidden animate-float-slow rounded-2xl border border-white/10 bg-slate-950/60 px-3.5 py-2.5 backdrop-blur-xl sm:block">
            <p className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-400">Owners onboard</p>
            <p className="mt-0.5 text-sm font-black text-white">1,200+ <span className="text-blue-300">fleets</span></p>
          </div>

          <div className="relative flex h-full flex-col">
            <div className="inline-flex items-center gap-2.5 text-lg font-extrabold">
              <span className="rounded-xl bg-white/10 p-2 backdrop-blur">
                <MdDirectionsCar size={22} />
              </span>
              <span>
                Drive
                <span className="bg-gradient-to-r from-blue-300 to-violet-300 bg-clip-text text-transparent">
                  Easy
                </span>
              </span>
            </div>
            <div className="mt-auto pt-24">
              <p className="inline-flex items-center gap-2 rounded-full border border-blue-400/30 bg-blue-500/10 px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.2em] text-blue-200">
                <FiShield size={13} /> {t("auth.register.subtitle")}
              </p>
              <h1 className="mt-5 text-4xl font-black leading-[1.08]">A better way to get moving.</h1>
              <p className="mt-4 max-w-sm leading-7 text-slate-300">
                {t("auth.register.lead")}
              </p>
              <ul className="mt-7 space-y-3 text-sm text-slate-200">
                <li className="flex items-center gap-2.5">
                  <FiCheckCircle className="text-emerald-300" /> Book verified cars in minutes
                </li>
                <li className="flex items-center gap-2.5">
                  <FiCheckCircle className="text-emerald-300" /> Track every booking and payment
                </li>
                <li className="flex items-center gap-2.5">
                  <FiCheckCircle className="text-emerald-300" /> List and manage your own fleet
                </li>
              </ul>
            </div>
            <div className="glass mt-10 flex items-center justify-between rounded-2xl px-4 py-3 text-xs text-slate-200">
              <span className="flex items-center gap-2">
                <FiSmartphone className="text-emerald-300" /> Verified Gmail sign-in
              </span>
              <span className="font-bold text-white">Free to join</span>
            </div>
          </div>
        </section>

        {/* Form panel */}
        <section className="mx-auto w-full max-w-md lg:my-auto">
          <div className="relative rounded-[2rem] border border-slate-200/80 bg-white/90 p-6 shadow-[0_1px_0_rgba(255,255,255,0.9),0_2px_0_rgba(226,232,240,0.9),0_40px_80px_-40px_rgba(2,6,23,0.45)] backdrop-blur sm:p-8 dark:border-slate-800 dark:bg-slate-900/80 dark:shadow-[0_1px_0_rgba(255,255,255,0.08),0_40px_80px_-40px_rgba(0,0,0,0.9)]">
            <span className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-blue-400/60 to-transparent" />
            <div className="flex items-center justify-between gap-3">
              <AuthStepBadge number="1" label="Details" active={step === "details"} done={step === "verify"} />
              <span className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
              <AuthStepBadge number="2" label={t("auth.step.verify")} active={step === "verify"} done={false} />
            </div>

            {step === "details" ? (
              <>
                <p className="mt-5 text-xs font-bold uppercase tracking-[0.2em] text-blue-700 dark:text-blue-400">
                  Get started
                </p>
                <h1 className="mt-2 text-3xl font-black tracking-tight text-slate-950 dark:text-white">
                  {t("auth.register.title")}
                </h1>
                <p className="mt-2 text-sm text-slate-500">
                  Use your real email address. We&apos;ll send a one-time code to verify it.
                </p>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <a href={`${apiUrl}/auth/google`} className={oauthButtonClass} aria-label="Sign up with Google">
                    <SiGoogle className="h-5 w-5 text-[#4285F4]" aria-hidden="true" />
                    Sign up with Google
                  </a>
                  <a href={`${apiUrl}/auth/github`} className={oauthButtonClass} aria-label="Sign up with GitHub">
                    <SiGithub className="h-5 w-5 text-slate-900 dark:text-white" aria-hidden="true" />
                    Sign up with GitHub
                  </a>
                </div>

                <div className="relative my-4">
                  <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t border-slate-200 dark:border-slate-700" />
                  </div>
                  <div className="relative flex justify-center">
                    <span className="bg-white px-3 text-xs font-semibold uppercase tracking-wider text-slate-400 dark:bg-slate-900">
                      Or use email
                    </span>
                  </div>
                </div>

                <form onSubmit={handleRequestCode} className="space-y-4" noValidate>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Input
                      label="First name"
                      name="firstName"
                      autoComplete="given-name"
                      placeholder="Your first name"
                      value={form.firstName}
                      onChange={update}
                      error={errors.firstName}
                    />
                    <Input
                      label="Last name"
                      name="lastName"
                      autoComplete="family-name"
                      placeholder="Your last name"
                      value={form.lastName}
                      onChange={update}
                      error={errors.lastName}
                    />
                  </div>
                  <Input
                    label="Email address"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={form.email}
                    onChange={update}
                    error={errors.email}
                  />
                  <div>
                    <Input
                      label="Mobile number (optional)"
                      name="phone"
                      type="tel"
                      autoComplete="tel"
                      placeholder="+92 300 1234567"
                      value={form.phone}
                      onChange={update}
                      error={errors.phone}
                    />
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Include the country code. Verification is sent by email; this number is stored for contact.
                    </p>
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="role" className="block text-sm font-semibold text-slate-700 dark:text-slate-200">
                      Account type
                    </label>
                    <select
                      id="role"
                      name="role"
                      value={form.role}
                      onChange={update}
                      className={`w-full rounded-xl border bg-white px-3.5 py-3 text-sm text-slate-900 shadow-sm outline-none transition focus:border-blue-600 focus:ring-4 focus:ring-blue-100 dark:bg-slate-900 dark:text-slate-100 dark:focus:ring-blue-900/40 ${
                        errors.role ? "border-red-400" : "border-slate-300 dark:border-slate-700"
                      }`}
                    >
                      <option value="user">I want to rent a car</option>
                      <option value="owner">I want to list my cars</option>
                    </select>
                    {errors.role && <p className="text-sm text-red-600 dark:text-red-400">{errors.role}</p>}
                    {form.role === "owner" && (
                      <p className="text-xs leading-5 text-slate-500 dark:text-slate-400">
                        Owner accounts may need admin approval before listings can be published.
                      </p>
                    )}
                  </div>
                  <Input
                    label="Password"
                    name="password"
                    type="password"
                    autoComplete="new-password"
                    placeholder="At least 8 characters"
                    value={form.password}
                    onChange={update}
                    error={errors.password}
                  />
                  <Input
                    label="Confirm password"
                    name="confirmPassword"
                    type="password"
                    autoComplete="new-password"
                    placeholder="Re-enter your password"
                    value={form.confirmPassword}
                    onChange={update}
                    error={errors.confirmPassword}
                  />
                  <Button type="submit" loading={submitting} className="w-full py-3">
                    Send verification code <FiArrowRight />
                  </Button>
                </form>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={backToDetails}
                  className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 transition hover:text-blue-700 dark:text-slate-400 dark:hover:text-blue-300"
                >
                  <FiArrowLeft size={15} /> Edit account details
                </button>

                <div className="mt-4 flex items-start gap-3">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-blue-600 to-violet-600 text-white shadow-lg shadow-blue-600/30">
                    <FiSmartphone size={20} />
                  </span>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-700 dark:text-blue-400">
                      Step 2 of 2
                    </p>
                    <h1 className="mt-1 text-2xl font-black tracking-tight text-slate-950 dark:text-white">
                      {t("auth.register.verifyTitle")}
                    </h1>
                  </div>
                </div>

                <p className="mt-4 text-sm leading-6 text-slate-600 dark:text-slate-400">
                  We sent a 6-digit code to{" "}
                  <strong className="font-bold text-slate-900 dark:text-white">
                    {challenge?.emailHint || form.email}
                  </strong>
                  .
                </p>

                <form onSubmit={handleVerify} className="mt-5 space-y-4" noValidate>
                  <OtpInput
                    value={code}
                    onChange={(next) => {
                      setCode(next);
                      if (errors.code) setErrors((current) => ({ ...current, code: undefined }));
                    }}
                    error={Boolean(errors.code)}
                    autoFocus
                    disabled={verifying}
                  />
                  {errors.code && (
                    <p role="alert" className="text-sm text-red-600 dark:text-red-400">
                      {errors.code}
                    </p>
                  )}
                  <Button type="submit" loading={verifying} disabled={code.length !== 6} className="w-full py-3">
                    {t("auth.register.verifyAction")} <FiArrowRight />
                  </Button>
                </form>

                <div className="mt-4 flex items-center justify-between gap-2 text-sm">
                  <span className="text-slate-500 dark:text-slate-400">Didn&apos;t get the code?</span>
                  <button
                    type="button"
                    onClick={handleResend}
                    disabled={cooldown > 0 || resending}
                    className="inline-flex items-center gap-1.5 font-bold text-blue-700 transition hover:text-blue-900 disabled:cursor-not-allowed disabled:text-slate-400 dark:text-blue-400 dark:disabled:text-slate-500"
                  >
                    <FiRefreshCw className={resending ? "animate-spin" : ""} size={14} />
                    {cooldown > 0 ? `Resend in ${cooldown}s` : resending ? "Sending…" : "Resend code"}
                  </button>
                </div>

                <p className="mt-4 flex items-start gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-xs leading-5 text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
                  <FiShield className="mt-0.5 shrink-0 text-emerald-600" />
                  The code expires in 10 minutes and can be used once. Your account is created only after verification.
                </p>
              </>
            )}

            <p className="mt-6 text-center text-sm text-slate-600 dark:text-slate-400">
              Already have an account?{" "}
              <Link to="/login" className="font-bold text-blue-700 hover:underline dark:text-blue-400">
                {t("nav.login")}
              </Link>
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
