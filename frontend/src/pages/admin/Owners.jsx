import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { FiBriefcase, FiCheck, FiCheckCircle, FiClock, FiRefreshCw, FiX } from "react-icons/fi";
import adminService from "../../services/adminService";
import Loader from "../../components/common/Loader";
import {
  Avatar,
  EmptyState,
  FilterTabs,
  PageHeader,
  StatCard,
  StatusPill,
  Surface,
} from "../../components/panel/PanelPrimitives";

function approvalOf(owner) {
  return owner.ownerApprovalStatus || (owner.ownerApproved ? "approved" : "pending");
}

export default function Owners() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [status, setStatus] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await adminService.getOwners({ approvalStatus: status || undefined });
      setRows(data.owners || []);
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not load owners.");
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);

  const decide = async (owner, approved) => {
    const copy = approved ? "Approve" : "Reject";
    if (!window.confirm(`${copy} ${owner.name || owner.email}?`)) return;
    setBusy(owner._id);
    try {
      await adminService.decideOwner(owner._id, approved);
      toast.success(`Owner ${approved ? "approved" : "rejected"}.`);
      await load();
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not update this owner.");
    } finally {
      setBusy("");
    }
  };

  const pendingCount = rows.filter((owner) => approvalOf(owner) === "pending").length;
  const approvedCount = rows.filter((owner) => approvalOf(owner) === "approved").length;
  const rejectedCount = rows.filter((owner) => approvalOf(owner) === "rejected").length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Partner approvals"
        title="Owners"
        description="Verify fleet partners and control who can publish cars on the marketplace."
      >
        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-200 hover:text-indigo-700 hover:shadow-md disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <FiRefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh
        </button>
      </PageHeader>

      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <StatCard label="Visible" value={rows.length} icon={FiBriefcase} tone="indigo" hint="Matching owners" />
        <StatCard label="Approved" value={approvedCount} icon={FiCheckCircle} tone="emerald" hint="Can list cars" />
        <StatCard label="Pending" value={pendingCount} icon={FiClock} tone="amber" hint="Needs review" />
      </div>

      <Surface className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
          <FilterTabs
            label="Owner approval status"
            value={status}
            onChange={(value) => {
              setLoading(true);
              setStatus(value);
            }}
            options={[
              { value: "", label: "All" },
              { value: "pending", label: "Pending", count: pendingCount },
              { value: "approved", label: "Approved", count: approvedCount },
              { value: "rejected", label: "Rejected", count: rejectedCount },
            ]}
          />
          <p className="text-[11px] font-semibold text-slate-400">{rows.length} owners shown</p>
        </div>

        {loading ? (
          <Loader label="Loading owners…" />
        ) : !rows.length ? (
          <div className="p-4 sm:p-5">
            <EmptyState
              icon={FiBriefcase}
              title="No owners found"
              description="There are no owner accounts matching this approval filter."
            />
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[44rem] text-left text-sm">
                <thead className="bg-slate-50/80 text-[10px] uppercase tracking-[0.14em] text-slate-400 dark:bg-slate-800/50 dark:text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-black">Owner</th>
                    <th className="px-5 py-3 font-black">Cars</th>
                    <th className="px-5 py-3 font-black">Approval</th>
                    <th className="px-5 py-3 text-right font-black">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {rows.map((owner) => {
                    const approval = approvalOf(owner);
                    return (
                      <tr key={owner._id} className="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/35">
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <Avatar name={owner.name} email={owner.email} tone="amber" />
                            <div className="min-w-0">
                              <p className="truncate text-xs font-bold text-slate-900 dark:text-white">{owner.name || "Owner"}</p>
                              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{owner.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-3.5">
                          <span className="inline-flex items-center rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                            {owner.carCount ?? 0} {owner.carCount === 1 ? "car" : "cars"}
                          </span>
                        </td>
                        <td className="px-5 py-3.5"><StatusPill status={approval} /></td>
                        <td className="px-5 py-3.5">
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              disabled={busy === owner._id || approval === "approved"}
                              onClick={() => decide(owner, true)}
                              className="inline-flex min-h-8 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-[11px] font-bold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <FiCheck size={13} /> Approve
                            </button>
                            <button
                              type="button"
                              disabled={busy === owner._id || approval === "rejected"}
                              onClick={() => decide(owner, false)}
                              className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 text-[11px] font-bold text-rose-700 transition hover:-translate-y-0.5 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300"
                            >
                              <FiX size={13} /> Reject
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 md:hidden">
              {rows.map((owner) => {
                const approval = approvalOf(owner);
                return (
                  <article key={owner._id} className="p-4">
                    <div className="flex items-start gap-3">
                      <Avatar name={owner.name} email={owner.email} tone="amber" className="h-10 w-10" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-slate-900 dark:text-white">{owner.name || "Owner"}</p>
                            <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">{owner.email}</p>
                          </div>
                          <StatusPill status={approval} />
                        </div>
                        <p className="mt-2 text-[11px] font-semibold text-slate-400">
                          {owner.carCount ?? 0} {owner.carCount === 1 ? "listing" : "listings"}
                        </p>
                        <div className="mt-3 grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            disabled={busy === owner._id || approval === "approved"}
                            onClick={() => decide(owner, true)}
                            className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 text-[11px] font-bold text-white shadow-sm disabled:opacity-40"
                          >
                            <FiCheck size={13} /> {busy === owner._id ? "Saving…" : "Approve"}
                          </button>
                          <button
                            type="button"
                            disabled={busy === owner._id || approval === "rejected"}
                            onClick={() => decide(owner, false)}
                            className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 text-[11px] font-bold text-rose-700 disabled:opacity-40 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300"
                          >
                            <FiX size={13} /> Reject
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )}
      </Surface>
    </div>
  );
}
