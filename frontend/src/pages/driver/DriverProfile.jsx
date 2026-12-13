import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FiMail, FiPhone, FiSave, FiUser } from "react-icons/fi";
import { toast } from "react-toastify";
import {
  Avatar,
  PageHeader,
  StatusPill,
  Surface,
  SectionHeading,
} from "../../components/panel/PanelPrimitives";
import { getMyDriverProfile, updateMyDriverProfile } from "../../services/driverService";

const emptyForm = {
  licenseNumber: "",
  licenseExpiry: "",
  experienceYears: 0,
  bio: "",
  languages: "",
  serviceAreas: "",
};

export default function DriverProfile() {
  const [profile, setProfile] = useState(null);
  const [user, setUser] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      const data = await getMyDriverProfile();
      setProfile(data.profile);
      setUser(data.user);
      setForm({
        licenseNumber: data.profile.licenseNumber || "",
        licenseExpiry: data.profile.licenseExpiry
          ? new Date(data.profile.licenseExpiry).toISOString().slice(0, 10)
          : "",
        experienceYears: data.profile.experienceYears || 0,
        bio: data.profile.bio || "",
        languages: (data.profile.languages || []).join(", "),
        serviceAreas: (data.profile.serviceAreas || []).join(", "),
      });
    } catch {
      toast.error("Could not load your driver profile.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const change = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const data = await updateMyDriverProfile({
        ...form,
        experienceYears: Number(form.experienceYears) || 0,
        languages: form.languages.split(",").map((item) => item.trim()).filter(Boolean),
        serviceAreas: form.serviceAreas.split(",").map((item) => item.trim()).filter(Boolean),
      });
      setProfile(data.profile);
      toast.success("Driver profile updated.");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Could not save your profile.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="h-72 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-slate-800" aria-busy="true" />;

  return (
    <div className="space-y-4">
      <PageHeader eyebrow="Account" title="Driver profile" description="Your public driver details and license information.">
        <StatusPill status={profile?.approvalStatus} label={profile?.approvalStatus} />
      </PageHeader>

      <Surface className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <Avatar name={user?.name} email={user?.email} tone="emerald" className="h-12 w-12" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-extrabold text-slate-900 dark:text-white">{user?.name}</p>
            <p className="mt-0.5 flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1"><FiMail size={11} /> {user?.email}</span>
              {user?.phone && <span className="inline-flex items-center gap-1"><FiPhone size={11} /> {user.phone}</span>}
            </p>
          </div>
          <Link to="/profile" className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 dark:border-slate-700 dark:text-slate-300">
            <FiUser size={13} /> Account settings
          </Link>
        </div>
        {profile?.rejectionReason && (
          <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
            Admin note: {profile.rejectionReason}
          </p>
        )}
      </Surface>

      <Surface className="overflow-hidden">
        <SectionHeading title="License & public details" description="Customers see your name, rating, languages and experience." />
        <form onSubmit={save} className="grid gap-4 p-4 sm:grid-cols-2">
          <label className="block text-xs font-bold text-slate-600 dark:text-slate-300">
            License number
            <input value={form.licenseNumber} onChange={change("licenseNumber")} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal text-slate-900 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
          </label>
          <label className="block text-xs font-bold text-slate-600 dark:text-slate-300">
            License expiry
            <input type="date" value={form.licenseExpiry} onChange={change("licenseExpiry")} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
          </label>
          <label className="block text-xs font-bold text-slate-600 dark:text-slate-300">
            Years of experience
            <input type="number" min="0" max="70" value={form.experienceYears} onChange={change("experienceYears")} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
          </label>
          <label className="block text-xs font-bold text-slate-600 dark:text-slate-300">
            Languages (comma separated)
            <input value={form.languages} onChange={change("languages")} placeholder="English, Urdu" className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
          </label>
          <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 sm:col-span-2">
            Service areas (comma separated)
            <input value={form.serviceAreas} onChange={change("serviceAreas")} placeholder="Lahore, Islamabad" className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
          </label>
          <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 sm:col-span-2">
            Short bio
            <textarea rows={4} value={form.bio} onChange={change("bio")} maxLength={1000} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
          </label>
          <div className="sm:col-span-2">
            <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60">
              <FiSave size={15} /> {saving ? "Saving…" : "Save profile"}
            </button>
          </div>
        </form>
      </Surface>
    </div>
  );
}
