import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import {
  FiChevronLeft,
  FiChevronRight,
  FiEye,
  FiRefreshCw,
  FiUserCheck,
  FiUserX,
  FiUsers,
} from "react-icons/fi";
import adminService from "../../services/adminService";
import Loader from "../../components/common/Loader";
import Modal from "../../components/common/Modal";
import Button from "../../components/common/Button";
import {
  Avatar,
  EmptyState,
  FilterTabs,
  PageHeader,
  SearchInput,
  StatCard,
  StatusPill,
  Surface,
} from "../../components/panel/PanelPrimitives";
import { formatDate } from "../../lib/format";

const roleTone = {
  user: "border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-500/20 dark:bg-indigo-500/10 dark:text-indigo-300",
  owner: "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300",
  admin: "border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200",
};

export default function Users() {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0, limit: 15 });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [blocked, setBlocked] = useState("");
  const [role, setRole] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState([]);
  const [details, setDetails] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminService.getUsers({
        search: appliedSearch || undefined,
        blocked: blocked || undefined,
        role: role || undefined,
        page,
        limit: 15,
      });
      setRows(data.users || []);
      setPagination(data.pagination || { page: 1, totalPages: 1, total: 0, limit: 15 });
      setSelected([]);
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not load users.");
    } finally {
      setLoading(false);
    }
  }, [appliedSearch, blocked, role, page]);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);

  const toggle = async (user) => {
    if (!user.isBlocked && !window.confirm(`Block ${user.name || user.email}? They will not be able to sign in.`)) {
      return;
    }
    setBusy(user._id);
    try {
      await adminService.setUserBlocked(user._id, !user.isBlocked);
      toast.success(`User ${user.isBlocked ? "unblocked" : "blocked"}.`);
      setDetails((current) => (current?._id === user._id ? { ...current, isBlocked: !user.isBlocked } : current));
      await load();
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not update this user.");
    } finally {
      setBusy("");
    }
  };

  const selectableRows = useMemo(() => rows.filter((user) => user.role !== "admin"), [rows]);
  const allSelected = selectableRows.length > 0 && selectableRows.every((user) => selected.includes(user._id));

  const toggleAll = () => {
    setSelected(allSelected ? [] : selectableRows.map((user) => user._id));
  };

  const toggleOne = (id) => {
    setSelected((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  };

  const bulkBlock = async (nextBlocked) => {
    if (!selected.length) return;
    if (nextBlocked && !window.confirm(`Block ${selected.length} selected account${selected.length === 1 ? "" : "s"}?`)) {
      return;
    }
    setBusy("bulk");
    try {
      const data = await adminService.bulkBlockUsers(selected, nextBlocked);
      toast.success(data.message || "Accounts updated.");
      setSelected([]);
      await load();
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not update the selected accounts.");
    } finally {
      setBusy("");
    }
  };

  const activeCount = rows.filter((user) => !user.isBlocked).length;
  const blockedCount = rows.filter((user) => user.isBlocked).length;
  const resultsLabel = useMemo(() => {
    if (!pagination.total) return "0 accounts";
    const start = (pagination.page - 1) * (pagination.limit || 15) + 1;
    const end = Math.min(pagination.total, start + rows.length - 1);
    return `${start}–${end} of ${pagination.total} accounts`;
  }, [pagination, rows.length]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Customer accounts"
        title="Users"
        description="Search customer accounts, filter by role, review sign-up activity and control platform access in bulk."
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
        <StatCard label="Showing" value={pagination.total || rows.length} icon={FiUsers} tone="indigo" hint="Matching accounts" />
        <StatCard label="Active" value={activeCount} icon={FiUserCheck} tone="emerald" hint="On this page" />
        <StatCard label="Blocked" value={blockedCount} icon={FiUserX} tone="rose" hint="On this page" />
      </div>

      <Surface className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 dark:border-slate-800">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <form
              onSubmit={(event) => {
                event.preventDefault();
                setPage(1);
                setAppliedSearch(search.trim());
              }}
              className="lg:max-w-sm"
            >
              <SearchInput
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search by name, email or phone…"
              />
            </form>
            <p className="shrink-0 text-[11px] font-semibold text-slate-400">{resultsLabel}</p>
          </div>

          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <FilterTabs
                label="Account status"
                value={blocked}
                onChange={(value) => {
                  setPage(1);
                  setBlocked(value);
                }}
                options={[
                  { value: "", label: "All" },
                  { value: "false", label: "Active" },
                  { value: "true", label: "Blocked" },
                ]}
              />
              <FilterTabs
                label="Role"
                value={role}
                onChange={(value) => {
                  setPage(1);
                  setRole(value);
                }}
                options={[
                  { value: "", label: "All roles" },
                  { value: "user", label: "Customer" },
                  { value: "owner", label: "Owner" },
                  { value: "admin", label: "Admin" },
                ]}
              />
            </div>

            {selected.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 dark:border-indigo-500/30 dark:bg-indigo-500/10">
                <span className="text-[11px] font-black text-indigo-800 dark:text-indigo-200">
                  {selected.length} selected
                </span>
                <button
                  type="button"
                  disabled={busy === "bulk"}
                  onClick={() => bulkBlock(true)}
                  className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1.5 text-[10px] font-bold text-white transition hover:bg-rose-500 disabled:opacity-50"
                >
                  <FiUserX size={11} /> Block selected
                </button>
                <button
                  type="button"
                  disabled={busy === "bulk"}
                  onClick={() => bulkBlock(false)}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[10px] font-bold text-white transition hover:bg-emerald-500 disabled:opacity-50"
                >
                  <FiUserCheck size={11} /> Unblock selected
                </button>
                <button
                  type="button"
                  onClick={() => setSelected([])}
                  className="text-[10px] font-bold text-indigo-700 hover:underline dark:text-indigo-300"
                >
                  Clear
                </button>
              </div>
            )}
          </div>
        </div>

        {loading ? (
          <Loader label="Loading users…" />
        ) : !rows.length ? (
          <div className="p-4 sm:p-5">
            <EmptyState
              icon={FiUsers}
              title="No users found"
              description="Try a different search term, role or account-state filter."
            />
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[48rem] text-left text-sm">
                <thead className="bg-slate-50/80 text-[10px] uppercase tracking-[0.14em] text-slate-400 dark:bg-slate-800/50 dark:text-slate-500">
                  <tr>
                    <th className="w-10 px-4 py-3">
                      <input
                        type="checkbox"
                        checked={allSelected}
                        onChange={toggleAll}
                        aria-label="Select all visible users"
                        className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                      />
                    </th>
                    <th className="px-3 py-3 font-black">Customer</th>
                    <th className="px-3 py-3 font-black">Role</th>
                    <th className="px-3 py-3 font-black">Joined</th>
                    <th className="px-3 py-3 font-black">Status</th>
                    <th className="px-3 py-3 text-right font-black">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {rows.map((user) => {
                    const selectable = user.role !== "admin";
                    return (
                      <tr key={user._id} className="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/35">
                        <td className="px-4 py-3.5">
                          <input
                            type="checkbox"
                            checked={selected.includes(user._id)}
                            disabled={!selectable}
                            onChange={() => toggleOne(user._id)}
                            aria-label={`Select ${user.name || user.email}`}
                            className="h-4 w-4 rounded border-slate-300 text-indigo-600 disabled:opacity-40"
                          />
                        </td>
                        <td className="px-3 py-3.5">
                          <div className="flex items-center gap-3">
                            <Avatar name={user.name} email={user.email} />
                            <div className="min-w-0">
                              <p className="truncate text-xs font-bold text-slate-900 dark:text-white">{user.name || "Customer"}</p>
                              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{user.email}</p>
                              {user.phone && <p className="truncate text-[10px] text-slate-400">{user.phone}</p>}
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3.5">
                          <span className={`inline-flex rounded-full border px-2.5 py-1 text-[10px] font-black capitalize ${roleTone[user.role] || roleTone.user}`}>
                            {user.role || "user"}
                          </span>
                        </td>
                        <td className="px-3 py-3.5 text-xs text-slate-500 dark:text-slate-400">{formatDate(user.createdAt)}</td>
                        <td className="px-3 py-3.5">
                          <StatusPill status={user.isBlocked ? "blocked" : "active"} label={user.isBlocked ? "Blocked" : "Active"} />
                        </td>
                        <td className="px-3 py-3.5">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setDetails(user)}
                              className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-bold text-slate-600 transition hover:border-indigo-200 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                            >
                              <FiEye size={12} /> View
                            </button>
                            {selectable && (
                              <button
                                type="button"
                                disabled={busy === user._id}
                                onClick={() => toggle(user)}
                                className={`inline-flex min-h-8 items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-bold text-white shadow-sm transition hover:-translate-y-0.5 disabled:opacity-50 ${
                                  user.isBlocked ? "bg-emerald-600 hover:bg-emerald-500" : "bg-rose-600 hover:bg-rose-500"
                                }`}
                              >
                                {user.isBlocked ? <FiUserCheck size={12} /> : <FiUserX size={12} />}
                                {busy === user._id ? "Saving…" : user.isBlocked ? "Unblock" : "Block"}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 md:hidden">
              {rows.map((user) => (
                <article key={user._id} className="p-4">
                  <div className="flex items-start gap-3">
                    {user.role !== "admin" && (
                      <input
                        type="checkbox"
                        checked={selected.includes(user._id)}
                        onChange={() => toggleOne(user._id)}
                        aria-label={`Select ${user.name || user.email}`}
                        className="mt-1 h-4 w-4 rounded border-slate-300 text-indigo-600"
                      />
                    )}
                    <Avatar name={user.name} email={user.email} className="h-10 w-10" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-slate-900 dark:text-white">{user.name || "Customer"}</p>
                          <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">{user.email}</p>
                        </div>
                        <StatusPill status={user.isBlocked ? "blocked" : "active"} label={user.isBlocked ? "Blocked" : "Active"} />
                      </div>
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-400">
                          {user.role || "user"} · Joined {formatDate(user.createdAt)}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDetails(user)}
                            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-[11px] font-bold text-slate-600 dark:border-slate-700 dark:text-slate-300"
                          >
                            <FiEye size={12} /> View
                          </button>
                          {user.role !== "admin" && (
                            <button
                              type="button"
                              disabled={busy === user._id}
                              onClick={() => toggle(user)}
                              className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-[11px] font-bold text-white shadow-sm transition disabled:opacity-50 ${
                                user.isBlocked ? "bg-emerald-600" : "bg-rose-600"
                              }`}
                            >
                              {user.isBlocked ? <FiUserCheck size={13} /> : <FiUserX size={13} />}
                              {busy === user._id ? "Saving…" : user.isBlocked ? "Unblock" : "Block"}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-xs dark:border-slate-800">
          <p className="font-semibold text-slate-500 dark:text-slate-400">{resultsLabel}</p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={pagination.page <= 1 || loading}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 font-bold text-slate-700 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200"
            >
              <FiChevronLeft size={14} /> Previous
            </button>
            <span className="px-2 font-black text-slate-700 dark:text-slate-200">
              Page {pagination.page} of {pagination.totalPages || 1}
            </span>
            <button
              type="button"
              disabled={pagination.page >= (pagination.totalPages || 1) || loading}
              onClick={() => setPage((current) => current + 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 font-bold text-slate-700 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200"
            >
              Next <FiChevronRight size={14} />
            </button>
          </div>
        </div>
      </Surface>

      <Modal isOpen={Boolean(details)} onClose={() => setDetails(null)} title="Account details" size="max-w-md">
        {details && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <Avatar name={details.name} email={details.email} className="h-12 w-12" />
              <div className="min-w-0">
                <p className="truncate text-sm font-black text-slate-950 dark:text-white">{details.name || "Customer"}</p>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">{details.email}</p>
              </div>
            </div>
            <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200 text-sm dark:divide-slate-800 dark:border-slate-700">
              {[
                ["Phone", details.phone || "—"],
                ["Role", details.role || "user"],
                ["Address", details.address || "—"],
                ["Joined", formatDate(details.createdAt)],
                ["Status", details.isBlocked ? "Blocked" : "Active"],
                ["Email verified", details.emailVerified ? "Yes" : "No"],
              ].map(([label, value]) => (
                <div key={label} className="flex items-start justify-between gap-4 px-3.5 py-2.5">
                  <dt className="shrink-0 text-xs font-semibold text-slate-500 dark:text-slate-400">{label}</dt>
                  <dd className="min-w-0 break-words text-right text-xs font-bold capitalize text-slate-900 dark:text-white">{value}</dd>
                </div>
              ))}
            </dl>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setDetails(null)}>
                Close
              </Button>
              {details.role !== "admin" && (
                <Button
                  type="button"
                  loading={busy === details._id}
                  onClick={() => toggle(details)}
                  className={details.isBlocked ? "bg-emerald-600 hover:bg-emerald-500" : "bg-rose-600 hover:bg-rose-500"}
                >
                  {details.isBlocked ? <FiUserCheck /> : <FiUserX />}
                  {details.isBlocked ? "Unblock account" : "Block account"}
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
