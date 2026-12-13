import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import {
  FiArrowLeft,
  FiArrowRight,
  FiLock,
  FiRefreshCw,
  FiShield,
  FiSmartphone,
} from "react-icons/fi";
import { MdDirectionsCar } from "react-icons/md";
import { useAuth } from "../../context/AuthContext";
import { useI18n } from "../../context/I18nContext";
import Button from "../../components/common/Button";
import Input from "../../components/common/Input";
import OtpInput from "../../components/common/OtpInput";

export default function AdminLogin() {
  const { requestLoginOtp, verifyLoginOtp, resendOtp, logout } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: "", password: "" });
  const [step, setStep] = useState("credentials");
  const [challenge, setChallenge] = useState(null);
  const [code, setCode] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setTimeout(() => setCooldown((seconds) => Math.max(0, seconds - 1)), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const update = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));

  const requestCode = async (event) => {
    event.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setError("Enter a valid admin email address.");
      return;
    }
    if (!form.password) {
      setError("Password is required.");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      const data = await requestLoginOtp({ email: form.email.trim(), password: form.password });
      setChallenge(data);
      setCode("");
      setCooldown(Number(data.resendAfterSeconds) || 0);
      setStep("otp");
      toast.success(data.message || "Verification code sent.");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to send the login code.");
    } finally {
      setSubmitting(false);
    }
  };

  const verify = async (event) => {
    event.preventDefault();
    if (code.length !== 6) {
      setError("Enter all 6 digits of the code.");
      return;
    }
    setError("");
    setVerifying(true);
    try {
      const user = await verifyLoginOtp({ challengeId: challenge?.challengeId, code });
      if (user.role !== "admin") {
        logout();
        setError("This account does not have administrator access.");
        return;
      }
      toast.success("Welcome to the admin panel.");
      navigate("/admin/dashboard", { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || "Verification failed. Please try again.");
    } finally {
      setVerifying(false);
    }
  };

  const resend = async () => {
    if (!challenge?.challengeId || cooldown > 0) return;
    setResending(true);
    try {
      const data = await resendOtp(challenge.challengeId);
      setChallenge((current) => ({ ...current, ...data }));
      setCooldown(Number(data.resendAfterSeconds) || 0);
      setCode("");
      setError("");
      toast.success(data.message || "A new code has been sent.");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to resend the code.");
    } finally {
      setResending(false);
    }
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#04070f] px-4 py-12 text-white">
      <div className="hero-grid absolute inset-0 opacity-70" />
      <div className="orb -left-20 top-10 h-80 w-80 bg-indigo-600" />
      <div className="orb -right-16 bottom-0 h-80 w-80 bg-violet-600" />
      <div className="noise absolute inset-0 opacity-20" />

      <div className="relative w-full max-w-md">
        <div className="text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 shadow-[0_0_50px_rgba(99,102,241,0.55)]">
            <MdDirectionsCar size={26} />
          </span>
          <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/10 px-3.5 py-1.5 text-[10px] font-black uppercase tracking-[0.22em] text-indigo-200">
            <FiShield size={12} /> Admin control
          </p>
          <h1 className="mt-3 font-display text-3xl font-black tracking-tight">{t("auth.admin.title")}</h1>
          <p className="mt-2 text-sm text-slate-400">
            Restricted access for DriveEasy administrators only.
          </p>
        </div>

        <div className="glass mt-7 rounded-[2rem] p-6 sm:p-7">
          {error && (
            <p role="alert" className="mb-4 rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2.5 text-sm text-rose-200">
              {error}
            </p>
          )}

          {step === "credentials" ? (
            <form onSubmit={requestCode} className="space-y-4">
              <Input
                label="Admin email"
                name="email"
                type="email"
                autoComplete="email"
                value={form.email}
                onChange={update}
                placeholder="admin@driveeasy.local"
                required
              />
              <Input
                label="Password"
                name="password"
                type="password"
                autoComplete="current-password"
                value={form.password}
                onChange={update}
                placeholder="Enter your password"
                required
              />
              <div className="flex justify-end">
                <Link to="/forgot-password" className="text-sm font-semibold text-indigo-300 hover:text-indigo-200">
                  Forgot password?
                </Link>
              </div>
              <Button type="submit" loading={submitting} className="w-full rounded-xl py-3">
                Sign in <FiArrowRight />
              </Button>
            </form>
          ) : (
            <form onSubmit={verify} className="space-y-4">
              <button
                type="button"
                onClick={() => {
                  setStep("credentials");
                  setCode("");
                  setError("");
                }}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-400 hover:text-white"
              >
                <FiArrowLeft size={15} /> Use a different account
              </button>

              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-indigo-500/20 text-indigo-200">
                  <FiSmartphone size={18} />
                </span>
                <div>
                  <p className="text-[10px] font-black uppercase tracking-[0.2em] text-indigo-300">Step 2 of 2</p>
                  <h2 className="font-display text-xl font-black text-white">Enter your admin code</h2>
                </div>
              </div>
              <p className="text-sm text-slate-400">
                We emailed a 6-digit code to{" "}
                <strong className="text-white">{challenge?.emailHint || form.email}</strong>.
              </p>
              <OtpInput value={code} onChange={setCode} autoFocus disabled={verifying} />
              <Button type="submit" loading={verifying} disabled={code.length !== 6} className="w-full rounded-xl py-3">
                Verify and sign in <FiArrowRight />
              </Button>
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="text-slate-400">Didn&apos;t get the code?</span>
                <button
                  type="button"
                  onClick={resend}
                  disabled={cooldown > 0 || resending}
                  className="inline-flex items-center gap-1.5 font-bold text-indigo-300 disabled:cursor-not-allowed disabled:text-slate-500"
                >
                  <FiRefreshCw className={resending ? "animate-spin" : ""} size={14} />
                  {cooldown > 0 ? `Resend in ${cooldown}s` : resending ? "Sending…" : "Resend code"}
                </button>
              </div>
            </form>
          )}

          <p className="mt-5 flex items-start gap-2 rounded-xl bg-white/5 px-3 py-2.5 text-[11px] leading-5 text-slate-400">
            <FiLock className="mt-0.5 shrink-0 text-emerald-400" />
            Admin sessions require email verification. Accounts without the administrator role are rejected.
          </p>
        </div>

        <Link
          to="/"
          className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm font-bold text-white backdrop-blur transition hover:bg-white/10"
        >
          <FiArrowLeft /> Back to main site
        </Link>
      </div>
    </main>
  );
}
