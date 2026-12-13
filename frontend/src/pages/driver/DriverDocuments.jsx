import { useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import { FiFileText, FiTrash2, FiUploadCloud } from "react-icons/fi";
import {
  PageHeader,
  SectionHeading,
  StatusPill,
  Surface,
} from "../../components/panel/PanelPrimitives";
import { deleteDriverDocument, getMyDriverProfile, uploadDriverDocument } from "../../services/driverService";

const DOCUMENT_TYPES = [
  { value: "license", label: "Driving license" },
  { value: "cnic", label: "National ID / CNIC" },
  { value: "vehicle_registration", label: "Vehicle registration" },
  { value: "insurance", label: "Insurance" },
  { value: "profile_photo", label: "Profile photo" },
  { value: "other", label: "Other document" },
];

export default function DriverDocuments() {
  const [profile, setProfile] = useState(null);
  const [type, setType] = useState("license");
  const [label, setLabel] = useState("");
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(true);
  const fileRef = useRef(null);

  const load = async () => {
    try {
      const data = await getMyDriverProfile();
      setProfile(data.profile);
    } catch {
      toast.error("Could not load your documents.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const upload = async (event) => {
    event.preventDefault();
    if (!file) {
      toast.error("Choose an image first.");
      return;
    }
    setUploading(true);
    try {
      await uploadDriverDocument(file, { type, label });
      toast.success("Document uploaded. An admin will verify it.");
      setFile(null);
      setLabel("");
      if (fileRef.current) fileRef.current.value = "";
      await load();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const remove = async (documentId) => {
    if (!window.confirm("Remove this document?")) return;
    try {
      await deleteDriverDocument(documentId);
      toast.success("Document removed.");
      await load();
    } catch {
      toast.error("Could not remove the document.");
    }
  };

  if (loading) return <div className="h-72 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-slate-800" aria-busy="true" />;

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Verification"
        title="Documents"
        description="Upload clear photos of your driving license and identity documents. Admins review them before you can accept rides."
      >
        <StatusPill status={profile?.approvalStatus} label={profile?.approvalStatus} />
      </PageHeader>

      {profile?.rejectionReason && (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          Rejection reason: {profile.rejectionReason}
        </p>
      )}

      <Surface className="overflow-hidden">
        <SectionHeading title="Upload a document" description="Images up to 5 MB (JPG, PNG, WebP)." />
        <form onSubmit={upload} className="grid gap-3 p-4 sm:grid-cols-2">
          <label className="block text-xs font-bold text-slate-600 dark:text-slate-300">
            Document type
            <select value={type} onChange={(event) => setType(event.target.value)} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white">
              {DOCUMENT_TYPES.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-bold text-slate-600 dark:text-slate-300">
            Label (optional)
            <input value={label} onChange={(event) => setLabel(event.target.value)} maxLength={120} placeholder="Front side" className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
          </label>
          <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 sm:col-span-2">
            Image
            <input ref={fileRef} type="file" accept="image/*" onChange={(event) => setFile(event.target.files?.[0] || null)} className="mt-1.5 block w-full rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-3 text-xs text-slate-500 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-950 file:px-3 file:py-2 file:text-xs file:font-bold file:text-white dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:file:bg-white dark:file:text-slate-950" />
          </label>
          <div className="sm:col-span-2">
            <button type="submit" disabled={uploading || !file} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">
              <FiUploadCloud size={15} /> {uploading ? "Uploading…" : "Upload document"}
            </button>
          </div>
        </form>
      </Surface>

      <Surface className="overflow-hidden">
        <SectionHeading title={`Your documents (${profile?.documents?.length || 0}/10)`} description="Only admins and you can see these files." />
        {(profile?.documents || []).length === 0 ? (
          <p className="p-4 text-xs text-slate-500 dark:text-slate-400">No documents uploaded yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {profile.documents.map((document) => (
              <li key={document._id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-500 dark:bg-slate-800">
                  <FiFileText size={15} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-extrabold capitalize text-slate-900 dark:text-white">
                    {document.type.replaceAll("_", " ")} {document.label ? `· ${document.label}` : ""}
                  </p>
                  <p className="text-[10px] text-slate-400">{new Date(document.uploadedAt).toLocaleDateString()}</p>
                </div>
                <StatusPill status={document.status} label={document.status} />
                <button type="button" onClick={() => remove(document._id)} aria-label="Delete document" className="grid h-8 w-8 place-items-center rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10">
                  <FiTrash2 size={13} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Surface>
    </div>
  );
}
