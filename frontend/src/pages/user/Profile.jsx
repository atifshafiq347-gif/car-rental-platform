import { useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import { FiUser, FiMail, FiLock, FiShield, FiCheck, FiCamera, FiMapPin, FiBell } from "react-icons/fi";
import { useAuth } from "../../context/AuthContext";
import api from "../../services/api";
import Button from "../../components/common/Button";
import Input from "../../components/common/Input";
import PushToggle from "../../components/notifications/PushToggle";
import { FavouritesCard, SavedLocationsCard } from "../../components/profile/ProfileExtras";
import { useI18n } from "../../context/I18nContext";

export default function Profile() {
  const { user, updateUser, updateToken } = useAuth();
  const { t } = useI18n();
  const [profile, setProfile] = useState({ name: "", email: "", phone: "", address: "", avatar: "" });
  const [passwords, setPasswords] = useState({ oldPassword: "", newPassword: "" });
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const photoInputRef = useRef(null);

  useEffect(() => {
    async function run() {
      setProfile({
        name: user?.name || "",
        email: user?.email || "",
        phone: user?.phone || "",
        address: user?.address || "",
        avatar: user?.avatar || "",
      });
    }
    run();
  }, [user]);

  const updateField = (event) => setProfile((current) => ({ ...current, [event.target.name]: event.target.value }));

  const uploadPhoto = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Choose an image file for your profile photo.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Profile photos must be 5 MB or smaller.");
      return;
    }
    const data = new FormData();
    data.append("avatar", file);
    setUploadingPhoto(true);
    try {
      const response = await api.post("/auth/avatar", data, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const nextUser = response.data?.user || response.data;
      updateUser(nextUser);
      setProfile((current) => ({ ...current, avatar: nextUser.avatar || current.avatar }));
      toast.success("Profile photo updated.");
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not upload your photo.");
    } finally {
      setUploadingPhoto(false);
      if (photoInputRef.current) photoInputRef.current.value = "";
    }
  };

  const saveProfile = async (event) => {
    event.preventDefault();
    setSavingProfile(true);
    try {
      const response = await api.put("/auth/profile", {
        name: profile.name,
        email: profile.email,
        phone: profile.phone,
        address: profile.address,
      });
      const nextUser = response.data?.user || response.data;
      updateUser(nextUser);
      toast.success("Profile updated successfully.");
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not update profile.");
    } finally {
      setSavingProfile(false);
    }
  };

  const changePassword = async (event) => {
    event.preventDefault();
    if (passwords.newPassword.length < 8) {
      toast.error("New password must be at least 8 characters.");
      return;
    }
    setSavingPassword(true);
    try {
      const response = await api.put("/auth/change-password", passwords);
      // The backend revokes old tokens; keep this tab signed in with the new one.
      if (response.data?.token) updateToken(response.data.token);
      if (response.data?.user) updateUser(response.data.user);
      setPasswords({ oldPassword: "", newPassword: "" });
      toast.success("Password changed successfully.");
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not change password.");
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <main className="min-h-[70vh] overflow-hidden bg-slate-50 dark:bg-slate-950">
      <div className="relative mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <div className="orb -right-20 top-10 h-64 w-64 bg-violet-300/40" />
        <div className="orb -left-24 top-40 h-64 w-64 bg-blue-300/40" />

        <div className="relative">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-700 dark:text-blue-400">{t("page.profile.eyebrow")}</p>
          <h1 className="mt-2 text-3xl font-black tracking-tight text-slate-950 dark:text-white">{t("page.profile.title")}</h1>
          <p className="mt-2 text-slate-600 dark:text-slate-400">{t("page.profile.description")}</p>
        </div>

        {/* Identity card */}
        <div className="relative mt-7 flex flex-wrap items-center gap-5 overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-blue-950 to-indigo-950 p-6 text-white shadow-3d">
          <div className="absolute -right-16 -top-16 h-44 w-44 rounded-full bg-blue-500/25 blur-3xl" />
          <div className="relative">
            {profile.avatar ? (
              <img src={profile.avatar} alt="Your profile" className="h-20 w-20 rounded-2xl object-cover ring-4 ring-white/15" />
            ) : (
              <span className="grid h-20 w-20 place-items-center rounded-2xl bg-gradient-to-br from-blue-500 to-violet-600 text-3xl font-black shadow-lg shadow-blue-900/40">
                {(user?.name || "U").charAt(0).toUpperCase()}
              </span>
            )}
            <button
              type="button"
              onClick={() => photoInputRef.current?.click()}
              disabled={uploadingPhoto}
              className="absolute -bottom-2 -right-2 grid h-8 w-8 place-items-center rounded-full border-2 border-slate-950 bg-white text-slate-900 shadow-lg transition hover:scale-105 disabled:opacity-60"
              aria-label="Change profile photo"
            >
              <FiCamera size={14} />
            </button>
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              onChange={uploadPhoto}
              className="hidden"
            />
          </div>
          <div className="relative min-w-0">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-300">{user?.role || "renter"}</p>
            <h2 className="mt-1 truncate text-2xl font-black">{user?.name || "Your account"}</h2>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-300"><FiMail /> {user?.email}</p>
            <button
              type="button"
              onClick={() => photoInputRef.current?.click()}
              disabled={uploadingPhoto}
              className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-[11px] font-black text-white backdrop-blur transition hover:bg-white/20 disabled:opacity-60"
            >
              <FiCamera size={12} /> {uploadingPhoto ? "Uploading…" : "Change photo"}
            </button>
          </div>
          <div className="relative ml-auto flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3.5 py-2 text-xs font-bold text-emerald-300">
            <FiShield /> Protected account
          </div>
        </div>

        <form onSubmit={saveProfile} className="relative mt-6 space-y-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-3d-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-lg font-extrabold text-slate-950 dark:text-white">
            <span className="rounded-lg bg-blue-50 p-2 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300"><FiUser size={16} /></span>
            Personal details
          </div>
          <Input label="Full name" name="name" value={profile.name} onChange={updateField} required maxLength={100} />
          <Input label="Email address" name="email" type="email" value={profile.email} onChange={updateField} required />
          <Input label="Phone" name="phone" type="tel" value={profile.phone} onChange={updateField} placeholder="Phone number" />
          <label className="block">
            <span className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-slate-700 dark:text-slate-200">
              <FiMapPin size={13} /> Address
            </span>
            <textarea
              name="address"
              value={profile.address}
              onChange={updateField}
              rows={3}
              maxLength={300}
              placeholder="House, street, city"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 hover:border-slate-400 focus:border-blue-600 focus:ring-4 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:ring-blue-900/40"
            />
          </label>
          <Button type="submit" loading={savingProfile}><FiCheck /> Save changes</Button>
        </form>

        <SavedLocationsCard />
        <FavouritesCard />

        <section className="relative mt-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-3d-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-lg font-extrabold text-slate-950 dark:text-white">
            <span className="rounded-lg bg-indigo-50 p-2 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"><FiBell size={16} /></span>
            Notifications
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Receive booking and trip alerts on this device, even when the tab is closed.
          </p>
          <div className="mt-3">
            <PushToggle />
          </div>
        </section>

        <form onSubmit={changePassword} className="relative mt-6 space-y-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-3d-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-lg font-extrabold text-slate-950 dark:text-white">
            <span className="rounded-lg bg-violet-50 p-2 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300"><FiLock size={16} /></span>
            Change password
          </div>
          <Input label="Current password" type="password" autoComplete="current-password" value={passwords.oldPassword} onChange={(e) => setPasswords((p) => ({ ...p, oldPassword: e.target.value }))} required />
          <Input label="New password" type="password" autoComplete="new-password" minLength={8} value={passwords.newPassword} onChange={(e) => setPasswords((p) => ({ ...p, newPassword: e.target.value }))} required />
          <p className="flex items-center gap-1.5 text-xs text-slate-500"><FiLock size={12} /> Use at least 8 characters for a strong password.</p>
          <Button type="submit" loading={savingPassword}><FiLock /> Change password</Button>
        </form>
      </div>
    </main>
  );
}
