import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import {
  FiArrowLeft,
  FiArrowRight,
  FiCheckCircle,
  FiLock,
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

const oauthButtonClass =
  "inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[13px] font-semibold text-slate-800 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-slate-600";

export default function Login() {
  const { requestLoginOtp, verifyLoginOtp, resendOtp } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: "", password: "" });
  const [step, setStep] = useState("credentials");
  const [challenge, setChallenge] = useState(null);
  const [code, setCode] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);

  const oauthError = new URLSearchParams(location.search).get("oauth_error");
  const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setTimeout(() => setCooldown((seconds) => Math.max(0, seconds - 1)), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const update = (event) =>
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));

  const goToDestination = (user) => {
    const requestedPath = location.state?.from?.pathname;
    navigate(
      requestedPath && requestedPath !== "/login" ? requestedPath : destinationForRole(user.role),
      { replace: true },
    );
  };

  const applyChallenge = (data) => {
    setChallenge(data);
    setCode("");
    setErrors({});
    setCooldown(Number(data?.resendAfterSeconds) || 0);
    setStep("otp");
  };

  const handleRequestCode = async (event) => {
    event?.preventDefault();
    const nextErrors = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      nextErrors.email = "Enter a valid email address.";
    }
    if (!form.password) nextErrors.password = "Password is required.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    setSubmitting(true);
    try {
      const data = await requestLoginOtp({
        email: form.email.trim(),
        password: form.password,
      });
      toast.success(data.message || "Verification code sent.");
      applyChallenge(data);
    } catch (error) {
      const data = error.response?.data;
      toast.error(data?.message || error.message || "Unable to send the login code.");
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
      const user = await verifyLoginOtp({
        challengeId: challenge?.challengeId,
        code,
      });
      toast.success(t("auth.login.verified"));
      goToDestination(user);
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

  const backToCredentials = () => {
    setStep("credentials");
    setChallenge(null);
    setCode("");
    setErrors({});
    setCooldown(0);
  };

  return (
    <main className="relative overflow-hidden bg-slate-50 py-10 dark:bg-slate-950 sm:py-14">
      <div className="orb -left-24 top-10 h-72 w-72 bg-blue-300/60" />
      <div className="orb -right-20 bottom-0 h-80 w-80 bg-violet-300/50" />

      <div className="relative mx-auto grid w-full max-w-6xl items-stretch gap-8 px-4 sm:px-6 lg:grid-cols-[1.05fr_.95fr] lg:px-8">
        {/* Showcase panel */}
        <section className="perspective-1000 relative hidden overflow-hidden rounded-[2rem] bg-slate-950 p-10 text-white shadow-3d lg:block">
          <img
            src="https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=1400&q=90"
            alt=""
            aria-hidden="true"
            className="absolute inset-0 h-full w-full object-cover opacity-45"
          />
          <div className="absolute inset-0 bg-gradient-to-br from-slate-950 via-slate-950/85 to-blue-900/60" />
          <div className="hero-grid absolute inset-0 opacity-60" />
          <div className="stage-beam pointer-events-none absolute inset-x-0 bottom-0 h-2/3" />

          {/* Floating depth layer: a live booking card hovering over the scene */}
          <div className="pointer-events-none absolute right-6 top-24 w-56 animate-float rounded-2xl border border-white/15 bg-white/10 p-3.5 shadow-3d backdrop-blur-xl sm:right-8">
            <div className="flex items-center justify-between text-[9px] font-black uppercase tracking-[0.18em] text-blue-200">
              <span>Live booking</span>
              <span className="flex items-center gap-1 text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
                confirmed
              </span>
            </div>
            <p className="mt-2 text-sm font-black tracking-tight">Tesla Model 3</p>
            <div className="mt-1 flex items-center justify-between text-[11px] text-slate-300">
              <span>3 days · Downtown</span>
              <span className="font-black text-white">$264</span>
            </div>
            <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-white/15">
              <div className="h-full w-2/3 rounded-full bg-gradient-to-r from-blue-400 to-cyan-300" />
            </div>
          </div>
          <div className="pointer-events-none absolute bottom-24 left-6 hidden animate-float-slow rounded-2xl border border-white/10 bg-slate-950/60 px-3.5 py-2.5 backdrop-blur-xl sm:block">
            <p className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-400">Fleet rating</p>
            <p className="mt-0.5 text-sm font-black text-white">4.9 <span className="text-amber-300">★★★★★</span></p>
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
                <FiShield size={13} /> Your journey starts here
              </p>
              <h1 className="mt-5 text-4xl font-black leading-[1.08]">
                The keys to your next adventure.
              </h1>
              <p className="mt-4 max-w-sm leading-7 text-slate-300">
                {t("auth.login.lead")}
              </p>
              <ul className="mt-7 space-y-3 text-sm text-slate-200">
                <li className="flex items-center gap-2.5">
                  <FiCheckCircle className="text-emerald-300" /> Verified cars from approved owners
                </li>
                <li className="flex items-center gap-2.5">
                  <FiCheckCircle className="text-emerald-300" /> Transparent pricing, no hidden fees
                </li>
                <li className="flex items-center gap-2.5">
                  <FiCheckCircle className="text-emerald-300" /> Encrypted Stripe payments
                </li>
              </ul>
            </div>
            <div className="glass mt-10 flex items-center justify-between rounded-2xl px-4 py-3 text-xs text-slate-200">
              <span className="flex items-center gap-2">
                <FiSmartphone className="text-emerald-300" /> Gmail OTP protected
              </span>
              <span className="font-bold text-white">4.9 ★ rated</span>
            </div>
          </div>
        </section>

        {/* Form panel */}
        <section className="mx-auto w-full max-w-md lg:my-auto">
          <div className="relative rounded-[2rem] border border-slate-200/80 bg-white/90 p-6 shadow-[0_1px_0_rgba(255,255,255,0.9),0_2px_0_rgba(226,232,240,0.9),0_40px_80px_-40px_rgba(2,6,23,0.45)] backdrop-blur sm:p-8 dark:border-slate-800 dark:bg-slate-900/80 dark:shadow-[0_1px_0_rgba(255,255,255,0.08),0_40px_80px_-40px_rgba(0,0,0,0.9)]">
            <span className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-blue-400/60 to-transparent" />
            <div className="flex items-center justify-between gap-3">
              <AuthStepBadge number="1" label="Account" active={step === "credentials"} done={step === "otp"} />
              <span className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
              <AuthStepBadge number="2" label="Verify" active={step === "otp"} done={false} />
            </div>

            {oauthError && (
              <p role="alert" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
                {oauthError}
              </p>
            )}

            {step === "credentials" ? (
              <>
                <p className="mt-5 text-xs font-bold uppercase tracking-[0.2em] text-blue-700 dark:text-blue-400">
                  {t("auth.login.title")}
                </p>
                <h1 className="mt-2 text-3xl font-black tracking-tight text-slate-950 dark:text-white">
                  {t("auth.login.subtitle")}
                </h1>
                <p className="mt-2 text-sm text-slate-500">
                  Enter your email and password. We&apos;ll email a one-time code to you.
                </p>

                <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <a href={`${apiUrl}/auth/google`} className={oauthButtonClass} aria-label="Continue with Google">
                    <SiGoogle className="h-5 w-5 text-[#4285F4]" aria-hidden="true" />
                    Continue with Google
                  </a>
                  <a href={`${apiUrl}/auth/github`} className={oauthButtonClass} aria-label="Continue with GitHub">
                    <SiGithub className="h-5 w-5 text-slate-900 dark:text-white" aria-hidden="true" />
                    Continue with GitHub
                  </a>
                </div>

                <div className="relative my-5">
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
                  <Input
                    label="Password"
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    value={form.password}
                    onChange={update}
                    error={errors.password}
                  />
                  <div className="flex justify-end">
                    <Link
                      to="/forgot-password"
                      className="text-sm font-semibold text-blue-700 hover:text-blue-900 dark:text-blue-400"
                    >
                      {t("auth.forgot.link")}
                    </Link>
                  </div>
                  <Button type="submit" loading={submitting} className="w-full py-3">
                    Send login code <FiArrowRight />
                  </Button>
                </form>

                <p className="mt-5 rounded-xl bg-slate-50 px-3 py-2.5 text-xs leading-5 text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
                  <FiLock className="mr-1 inline text-emerald-600" />
                  For your security, a session is created only after the code sent to your email is verified.
                </p>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={backToCredentials}
                  className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 transition hover:text-blue-700 dark:text-slate-400 dark:hover:text-blue-300"
                >
                  <FiArrowLeft size={15} /> Use a different account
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
                      Enter your login code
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
                    {t("auth.login.verify")} <FiArrowRight />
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
                  Codes expire in 10 minutes. After 6 incorrect attempts you must request a new code.
                </p>
              </>
            )}

            <p className="mt-6 text-center text-sm text-slate-600 dark:text-slate-400">
              New to DriveEasy?{" "}
              <Link to="/register" className="font-bold text-blue-700 hover:underline dark:text-blue-400">
                Create an account
              </Link>
            </p>
            <p className="mt-2 text-center text-xs text-slate-500 dark:text-slate-400">
              Platform administrator?{" "}
              <Link to="/admin/login" className="font-bold text-blue-700 hover:underline dark:text-blue-400">
                Admin login
              </Link>
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
