import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  FiArrowRight,
  FiCheckCircle,
  FiCompass,
  FiFileText,
  FiShield,
  FiUserCheck,
} from "react-icons/fi";
import { toast } from "react-toastify";
import Input from "../../components/common/Input";
import Button from "../../components/common/Button";
import { useAuth } from "../../context/AuthContext";
import { registerDriver } from "../../services/driverService";

const benefits = [
  { icon: FiCompass, title: "Drive on your schedule", text: "Go online only when you want to work. Accept or decline each ride offer." },
  { icon: FiShield, title: "Verified platform", text: "Only approved drivers can accept rides. Customers see your verified rating." },
  { icon: FiFileText, title: "Transparent earnings", text: "Every completed trip is recorded with your share of the driver fee." },
];

export default function BecomeDriver() {
  const { user, updateUser } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    licenseNumber: "",
    licenseExpiry: "",
    experienceYears: "",
    languages: "",
    serviceAreas: "",
    bio: "",
  });
  const [terms, setTerms] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  if (user?.role === "driver") return <Navigate to="/driver" replace />;

  const change = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    if (!terms) {
      toast.error("Accept the driver terms to continue.");
      return;
    }
    setSubmitting(true);
    try {
      await registerDriver({
        ...form,
        experienceYears: Number(form.experienceYears) || 0,
        languages: form.languages.split(",").map((item) => item.trim()).filter(Boolean),
        serviceAreas: form.serviceAreas.split(",").map((item) => item.trim()).filter(Boolean),
      });
      updateUser({ role: "driver" });
      toast.success("Application started. Upload your documents for approval.");
      navigate("/driver/documents", { replace: true });
    } catch (err) {
      toast.error(err?.response?.data?.message || "Could not start your driver application.");
    } finally {
      setSubmitting(false);
    }
  };

  if (["admin", "owner"].includes(user?.role)) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-16">
        <div className="rounded-3xl border border-amber-200 bg-amber-50 p-8 text-center dark:border-amber-500/30 dark:bg-amber-500/10">
          <h1 className="text-xl font-black text-slate-950 dark:text-white">Driver applications use a customer account</h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            You are signed in as {user.role}. Create or sign in with a customer account to apply as a driver.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="relative overflow-hidden bg-slate-50 pb-16 dark:bg-slate-950">
      <div aria-hidden="true" className="orb -left-24 top-0 h-72 w-72 bg-emerald-300/40" />
      <div aria-hidden="true" className="orb right-0 top-24 h-80 w-80 bg-teal-300/30" />

      <section className="relative mx-auto grid max-w-6xl gap-8 px-4 pt-12 lg:grid-cols-[1fr_1.1fr] lg:items-start lg:pt-16">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white/80 px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.18em] text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
            <FiUserCheck size={12} /> Become a DriveEasy driver
          </p>
          <h1 className="mt-4 text-4xl font-black leading-[1.05] tracking-tight text-slate-950 dark:text-white sm:text-5xl">
            Drive with us.
            <span className="block bg-gradient-to-r from-emerald-600 to-teal-500 bg-clip-text text-transparent">Earn on every ride.</span>
          </h1>
          <p className="mt-4 max-w-md text-sm leading-6 text-slate-600 dark:text-slate-300">
            Apply once, upload your documents, and after admin approval go online to receive ride assignments
            from customers who booked with a driver.
          </p>
          <div className="mt-6 space-y-3">
            {benefits.map((benefit) => (
              <div key={benefit.title} className="flex items-start gap-3 rounded-2xl border border-slate-200/80 bg-white/80 p-3.5 shadow-sm dark:border-slate-800 dark:bg-slate-900/70">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-700 text-white shadow">
                  <benefit.icon size={16} />
                </span>
                <div>
                  <p className="text-xs font-extrabold text-slate-900 dark:text-white">{benefit.title}</p>
                  <p className="mt-0.5 text-[11px] leading-5 text-slate-500 dark:text-slate-400">{benefit.text}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-5 rounded-2xl border border-slate-200 bg-white/70 p-4 text-[11px] leading-5 text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
            <p className="font-bold text-slate-700 dark:text-slate-200">What you need</p>
            <ul className="mt-1.5 list-disc space-y-1 pl-4">
              <li>Valid driving license (number and expiry)</li>
              <li>License photo and identity document</li>
              <li>Admin approval before accepting rides</li>
            </ul>
          </div>
        </div>

        <form onSubmit={submit} className="rounded-3xl border border-slate-200 bg-white p-5 shadow-3d-sm dark:border-slate-800 dark:bg-slate-900 sm:p-7">
          <h2 className="text-lg font-black text-slate-950 dark:text-white">Driver application</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Step 1 of 2 · Documents come next.</p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Input label="License number" value={form.licenseNumber} onChange={change("licenseNumber")} placeholder="e.g. LHR-123456" required />
            <Input label="License expiry" type="date" value={form.licenseExpiry} onChange={change("licenseExpiry")} />
            <Input label="Years of experience" type="number" min="0" max="70" value={form.experienceYears} onChange={change("experienceYears")} placeholder="3" />
            <Input label="Languages" value={form.languages} onChange={change("languages")} placeholder="English, Urdu" />
            <div className="sm:col-span-2">
              <Input label="Service areas" value={form.serviceAreas} onChange={change("serviceAreas")} placeholder="Lahore, Islamabad" />
            </div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 sm:col-span-2">
              Short bio
              <textarea
                rows={3}
                maxLength={1000}
                value={form.bio}
                onChange={change("bio")}
                placeholder="Tell customers about your driving experience…"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-900 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </label>
          </div>
          <label className="mt-4 flex items-start gap-2 text-[11px] leading-5 text-slate-500 dark:text-slate-400">
            <input type="checkbox" checked={terms} onChange={(event) => setTerms(event.target.checked)} className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500" />
            <span>
              I confirm my license is valid, I have at least 1 year of driving experience, and I accept the driver
              terms, safety policy and earnings share shown in my dashboard.
            </span>
          </label>
          <Button type="submit" loading={submitting} className="mt-5 w-full justify-center bg-gradient-to-br from-emerald-600 to-teal-700 shadow-emerald-600/25 hover:shadow-emerald-600/35">
            Continue to documents <FiArrowRight size={15} />
          </Button>
          <p className="mt-3 flex items-center justify-center gap-1.5 text-[10px] text-slate-400">
            <FiCheckCircle size={11} /> Your application is reviewed by a human admin.
          </p>
        </form>
      </section>
    </main>
  );
}
