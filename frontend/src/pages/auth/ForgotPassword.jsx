import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import {
  FiArrowLeft,
  FiArrowRight,
  FiCheckCircle,
  FiLock,
  FiMail,
  FiRefreshCw,
  FiShield,
} from "react-icons/fi";
import { useAuth } from "../../context/AuthContext";
import { useI18n } from "../../context/I18nContext";
import Button from "../../components/common/Button";
import Input from "../../components/common/Input";
import OtpInput from "../../components/common/OtpInput";

export default function ForgotPassword() {
  const { requestPasswordReset, resetPassword, resendOtp } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [step, setStep] = useState("email");
  const [identifier, setIdentifier] = useState("");
  const [challenge, setChallenge] = useState(null);
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setTimeout(() => setCooldown((seconds) => Math.max(0, seconds - 1)), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleRequest = async (event) => {
    event.preventDefault();
    const value = identifier.trim();
    const isEmail = value.includes("@");
    if (isEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setErrors({ email: "Enter a valid email address." });
      return;
    }
    if (!isEmail && !/^\+?\d{10,15}$/.test(value.replace(/[\s().-]/g, ""))) {
      setErrors({ email: "Enter a valid email address or mobile number." });
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      const data = await requestPasswordReset(
        isEmail ? { email: value.trim().toLowerCase() } : { phone: value.replace(/[\s().-]/g, "") }
      );
      if (!data?.challengeId) {
        toast.info(data?.message || "If an account exists for that email or phone, a reset code has been sent.");
        return;
      }
      setChallenge(data);
      setCode("");
      setCooldown(Number(data.resendAfterSeconds) || 0);
      setStep("reset");
      toast.success(data.message || "Password reset code sent.");
    } catch (error) {
      toast.error(
        error.response?.data?.message || error.message || "Unable to request a password reset.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = async (event) => {
    event.preventDefault();
    const nextErrors = {};
    if (code.length !== 6) nextErrors.code = "Enter all 6 digits of the code.";
    if (newPassword.length < 8) nextErrors.newPassword = "Use at least 8 characters.";
    if (confirmPassword !== newPassword) nextErrors.confirmPassword = "Passwords do not match.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    setVerifying(true);
    try {
      const data = await resetPassword({
        challengeId: challenge?.challengeId,
        code,
        newPassword,
      });
      toast.success(data?.message || "Password reset successfully. Please log in.");
      navigate("/login", { replace: true });
    } catch (error) {
      const message =
        error.response?.data?.message || error.message || "Unable to reset your password.";
      setErrors((current) => ({
        ...current,
        ...(error.response?.data?.attemptsRemaining !== undefined ? { code: message } : {}),
      }));
      toast.error(message);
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
      setCooldown(Number(data.resendAfterSeconds) || 0);
      toast.success(data.message || "A new reset code has been sent.");
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || "Unable to resend the code.");
      if (error.response?.data?.retryAfter) setCooldown(Number(error.response.data.retryAfter));
    } finally {
      setResending(false);
    }
  };

  return (
    <main className="relative flex min-h-[70vh] items-center overflow-hidden bg-slate-50 px-4 py-12 dark:bg-slate-950">
      <div className="orb -left-24 top-10 h-64 w-64 bg-blue-300/60" />
      <div className="orb -right-20 bottom-0 h-72 w-72 bg-violet-300/50" />
      <section className="relative mx-auto w-full max-w-xl rounded-[2rem] border border-slate-200/80 bg-white/90 p-7 shadow-3d-sm backdrop-blur dark:border-slate-800 dark:bg-slate-900/85 sm:p-10">
        <div className="mb-5 flex w-fit rounded-2xl bg-gradient-to-br from-blue-600 to-violet-600 p-3 text-white shadow-lg shadow-blue-600/25">
          {step === "email" ? <FiMail size={26} /> : <FiLock size={26} />}
        </div>

        {step === "email" ? (
          <>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-700 dark:text-blue-400">
              {t("auth.forgot.eyebrow")}
            </p>
            <h1 className="mt-2 text-3xl font-black tracking-tight text-slate-950 dark:text-white">
              {t("auth.forgot.title")}
            </h1>
            <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-400">
              {t("auth.forgot.subtitle")}
            </p>
            <p className="mt-3 flex items-center gap-2 rounded-xl bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-800 dark:bg-blue-500/10 dark:text-blue-200">
              <FiShield size={13} /> {t("auth.forgot.codeHint")}
            </p>
            <form onSubmit={handleRequest} className="mt-7 space-y-5" noValidate>
              <Input
                label="Registered email or phone"
                name="identifier"
                type="text"
                autoComplete="username"
                placeholder="you@example.com or +923001234567"
                value={identifier}
                onChange={(event) => setIdentifier(event.target.value)}
                error={errors.email}
              />
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t("auth.forgot.identifierHint")}
              </p>
              <Button type="submit" loading={submitting} className="w-full py-3">
                Send reset code <FiArrowRight />
              </Button>
            </form>
            <p className="mt-4 flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
              <FiShield className="text-emerald-600" /> We never ask for your password by email.
            </p>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => {
                setStep("email");
                setChallenge(null);
                setCode("");
                setErrors({});
              }}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 transition hover:text-blue-700 dark:text-slate-400 dark:hover:text-blue-300"
            >
              <FiArrowLeft size={15} /> Use a different account
            </button>
            <h1 className="mt-4 text-3xl font-black tracking-tight text-slate-950 dark:text-white">
              Choose a new password
            </h1>
            <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-400">
              Enter the code sent to{" "}
              <strong className="font-bold text-slate-900 dark:text-white">
                {challenge?.emailHint || identifier}
              </strong>{" "}
              and pick a new password.
            </p>
            <p className="mt-2 flex items-center gap-2 rounded-xl bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-800 dark:bg-blue-500/10 dark:text-blue-200">
              <FiShield size={13} /> This code expires 10 minutes after it was sent.
            </p>

            <form onSubmit={handleReset} className="mt-5 space-y-4" noValidate>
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
              <Input
                label="New password"
                name="newPassword"
                type="password"
                autoComplete="new-password"
                placeholder="At least 8 characters"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                error={errors.newPassword}
              />
              <Input
                label="Confirm new password"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                placeholder="Re-enter your new password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                error={errors.confirmPassword}
              />
              <Button type="submit" loading={verifying} disabled={code.length !== 6} className="w-full py-3">
                <FiCheckCircle /> {t("auth.forgot.resetAction")}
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
          </>
        )}

        <Link
          to="/login"
          className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-blue-700 hover:underline dark:text-blue-400"
        >
          <FiArrowLeft /> Back to login
        </Link>
      </section>
    </main>
  );
}
