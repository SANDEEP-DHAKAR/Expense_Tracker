import { useEffect, useMemo, useState } from "react";
import { Ban, CheckCircle2, Search, Shield, UserRound } from "lucide-react";
import Layout from "../components/Layout";
import { PanelSkeleton } from "../components/ui/Skeleton";
import { PageHeader, controlClass, primaryButtonClass } from "../components/ui/Primitives";
import {
  getAdminUserDetails,
  getAdminUsers,
  updateAdminUserStatus,
} from "../api/admin";
import { formatCurrency, formatDate } from "../utils/format";

export default function Users() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [selectedUser, setSelectedUser] = useState(null);
  const [selectedUserDetails, setSelectedUserDetails] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [updatingStatusId, setUpdatingStatusId] = useState(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  useEffect(() => {
    const run = async () => {
      try {
        setLoading(true);
        setError("");

        const res = await getAdminUsers();
        setUsers(res?.data?.data || []);
      } catch (err) {
        setError(err?.response?.data?.message || "Unable to fetch users");
      } finally {
        setLoading(false);
      }
    };

    run();
  }, []);

  const openUser = async (userId) => {
    try {
      setDetailLoading(true);
      setSelectedUser(userId);
      setSelectedUserDetails(null);
      setError("");

      const res = await getAdminUserDetails(userId);
      setSelectedUserDetails(res?.data?.data || null);
    } catch (err) {
      setError(err?.response?.data?.message || "Unable to fetch user details");
    } finally {
      setDetailLoading(false);
    }
  };

  const handleToggleSuspend = async (user) => {
    const currentlySuspended = Number(user?.is_suspended) === 1;
    const nextSuspended = !currentlySuspended;
    const actionLabel = nextSuspended ? "Suspend" : "Activate";

    if (
      !window.confirm(
        `${actionLabel} ${user?.name || user?.email}? ${
          nextSuspended
            ? "This immediately blocks login and active API sessions."
            : "This restores full account access."
        }`
      )
    ) {
      return;
    }

    try {
      setUpdatingStatusId(user.id);
      setError("");
      setNotice("");

      const res = await updateAdminUserStatus(user.id, nextSuspended);
      const nextFlag = res?.data?.data?.is_suspended ?? (nextSuspended ? 1 : 0);

      setUsers((prev) =>
        prev.map((item) =>
          item.id === user.id ? { ...item, is_suspended: nextFlag } : item
        )
      );

      setSelectedUserDetails((prev) =>
        prev?.user?.id === user.id
          ? { ...prev, user: { ...prev.user, is_suspended: nextFlag } }
          : prev
      );

      setNotice(
        res?.data?.message ||
          `User ${nextSuspended ? "suspended" : "activated"} successfully.`
      );
    } catch (err) {
      setError(
        err?.response?.data?.message || "Failed to update account status"
      );
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const filteredUsers = useMemo(() => {
    const q = search.toLowerCase().trim();

    return users.filter((user) => {
      const name = (user?.name || "").toLowerCase();
      const email = (user?.email || "").toLowerCase();
      const id = String(user?.id || "");
      const isSuspended = Number(user?.is_suspended) === 1;

      if (statusFilter === "active" && isSuspended) return false;
      if (statusFilter === "suspended" && !isSuspended) return false;

      return name.includes(q) || email.includes(q) || id.includes(q);
    });
  }, [users, search, statusFilter]);

  return (
    <Layout>
      <div className="space-y-6">
        <PageHeader
          eyebrow="Customers"
          title="User Accounts"
          description="Inspect user accounts, suspend/activate access, review categories, monthly budgets, and historical spend."
          actions={
            <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center lg:w-auto">
              <div className="flex rounded-xl border border-slate-200/90 bg-slate-100/80 p-1 text-xs dark:border-slate-800 dark:bg-slate-900">
                {[
                  { key: "all", label: "All" },
                  { key: "active", label: "Active" },
                  { key: "suspended", label: "Suspended" },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setStatusFilter(tab.key)}
                    className={`rounded-lg px-3 py-1.5 font-semibold transition ${
                      statusFilter === tab.key
                        ? "bg-indigo-600 text-white shadow-sm"
                        : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <label className="relative w-full sm:w-72">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                  size={16}
                />
                <input
                  type="text"
                  placeholder="Search by name, email, or ID..."
                  className={`h-10 w-full pl-9 pr-3.5 ${controlClass}`}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </label>
            </div>
          }
        />

        {error ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-medium text-rose-700 dark:border-rose-500/25 dark:bg-rose-950/40 dark:text-rose-300 sm:text-sm">
            {error}
          </div>
        ) : null}

        {notice ? (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-medium text-emerald-700 dark:border-emerald-500/25 dark:bg-emerald-950/40 dark:text-emerald-300 sm:text-sm">
            {notice}
          </div>
        ) : null}

        {loading ? (
          <PanelSkeleton rows={8} />
        ) : (
          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px] 2xl:grid-cols-[minmax(0,1fr)_420px]">
            {/* USERS TABLE */}
            <section className="sf-admin-card relative overflow-hidden">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-indigo-600 via-sky-500 to-slate-800 opacity-85" />

              <div className="flex items-center justify-between border-b border-slate-200/80 px-5 py-4 dark:border-slate-800/80 sm:px-6">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white sm:text-lg">
                    All Platform Users
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {filteredUsers.length} matching accounts
                  </p>
                </div>

                <span className="rounded-full border border-indigo-200/80 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 dark:border-indigo-500/25 dark:bg-indigo-950/60 dark:text-indigo-300">
                  {filteredUsers.length} Total
                </span>
              </div>

              {filteredUsers.length === 0 ? (
                <div className="px-6 py-16 text-center text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
                  <div className="flex flex-col items-center gap-3">
                    <div className="sf-admin-subcard flex h-14 w-14 items-center justify-center rounded-2xl">
                      <UserRound size={24} className="text-slate-400" />
                    </div>
                    <span>No users found matching query.</span>
                  </div>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[820px] text-left text-sm">
                    <thead className="border-b border-slate-200/80 bg-slate-50/85 dark:border-slate-800 dark:bg-slate-900/60">
                      <tr>
                        <th className="px-6 py-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          User
                        </th>
                        <th className="px-6 py-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          Role
                        </th>
                        <th className="px-6 py-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          Status
                        </th>
                        <th className="px-6 py-3.5 text-right text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          Expenses
                        </th>
                        <th className="px-6 py-3.5 text-right text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          Total Spent
                        </th>
                        <th className="px-6 py-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          Joined
                        </th>
                        <th className="px-6 py-3.5 text-right text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          Action
                        </th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                      {filteredUsers.map((user) => {
                        const isSuspended = Number(user?.is_suspended) === 1;
                        const isAdmin = user?.role === "admin";
                        const busy = updatingStatusId === user.id;
                        const isSelected = selectedUser === user.id;

                        return (
                          <tr
                            key={user.id}
                            className={`transition-colors ${
                              isSelected
                                ? "bg-indigo-50/70 dark:bg-indigo-950/30"
                                : "hover:bg-indigo-50/35 dark:hover:bg-slate-900/60"
                            }`}
                          >
                            <td className="px-6 py-4">
                              <div className="flex items-center gap-3">
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-slate-800 to-indigo-700 font-bold text-white shadow-sm">
                                  {(user?.name || "U").charAt(0).toUpperCase()}
                                </div>

                                <div className="min-w-0">
                                  <p className="truncate font-semibold text-slate-900 dark:text-white">
                                    {user?.name || "Unknown user"}
                                  </p>
                                  <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                                    {user?.email || "-"}
                                  </p>
                                </div>
                              </div>
                            </td>

                            <td className="px-6 py-4">
                              {isAdmin ? (
                                <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200/80 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-950/60 dark:text-indigo-300">
                                  <Shield size={10} />
                                  admin
                                </span>
                              ) : (
                                <span className="inline-flex rounded-full border border-slate-200/80 bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                  {user?.role || "user"}
                                </span>
                              )}
                            </td>

                            <td className="px-6 py-4">
                              {isSuspended ? (
                                <span className="inline-flex items-center gap-1 rounded-full border border-rose-200/80 bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 dark:border-rose-500/30 dark:bg-rose-950/50 dark:text-rose-300">
                                  <Ban size={10} />
                                  Suspended
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-300">
                                  <CheckCircle2 size={10} />
                                  Active
                                </span>
                              )}
                            </td>

                            <td className="tabular-nums px-6 py-4 text-right font-semibold text-slate-700 dark:text-slate-300">
                              {user?.expensesCount || 0}
                            </td>

                            <td className="tabular-nums px-6 py-4 text-right font-extrabold text-slate-900 dark:text-white">
                              {formatCurrency(user?.totalSpent || 0)}
                            </td>

                            <td className="px-6 py-4 text-xs font-medium text-slate-500 dark:text-slate-400">
                              {formatDate(user?.created_at)}
                            </td>

                            <td className="px-6 py-4 text-right">
                              <div className="flex justify-end gap-2">
                                {!isAdmin && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => handleToggleSuspend(user)}
                                    className={`inline-flex h-8 items-center gap-1 rounded-xl border px-3 text-xs font-semibold transition disabled:opacity-60 ${
                                      isSuspended
                                        ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-300"
                                        : "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-950/50 dark:text-rose-300"
                                    }`}
                                  >
                                    {isSuspended ? "Activate" : "Suspend"}
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() => openUser(user.id)}
                                  className={`${primaryButtonClass} !h-8 !px-3.5 !text-xs`}
                                >
                                  Inspect
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* DETAIL PANEL */}
            <aside className="sf-admin-card relative h-fit overflow-hidden p-6">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-sky-500 to-indigo-600 opacity-85" />

              {!selectedUser ? (
                <div className="flex min-h-64 flex-col items-center justify-center py-8 text-center">
                  <div className="sf-admin-subcard mb-4 flex h-14 w-14 items-center justify-center rounded-2xl">
                    <UserRound size={26} className="text-slate-400" />
                  </div>
                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    No User Selected
                  </p>
                  <p className="mt-1 max-w-[210px] text-xs text-slate-500 dark:text-slate-400">
                    Click Inspect on any user account to review activity and budgets.
                  </p>
                </div>
              ) : null}

              {detailLoading ? <PanelSkeleton rows={6} /> : null}

              {selectedUserDetails && !detailLoading ? (
                <div className="space-y-5">
                  <div className="border-b border-slate-200/80 pb-4 dark:border-slate-800">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200/80 bg-indigo-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-950/60 dark:text-indigo-300">
                        User Profile
                      </span>
                      {Number(selectedUserDetails?.user?.is_suspended) === 1 ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[10px] font-bold text-rose-700 dark:border-rose-500/30 dark:bg-rose-950/50 dark:text-rose-300">
                          Suspended
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-300">
                          Active
                        </span>
                      )}
                    </div>
                    <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                      {selectedUserDetails?.user?.name}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {selectedUserDetails?.user?.email}
                    </p>

                    {selectedUserDetails?.user?.role !== "admin" && (
                      <button
                        type="button"
                        disabled={updatingStatusId === selectedUserDetails?.user?.id}
                        onClick={() => handleToggleSuspend(selectedUserDetails.user)}
                        className={`mt-3 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold transition disabled:opacity-60 ${
                          Number(selectedUserDetails?.user?.is_suspended) === 1
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-300"
                            : "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-950/50 dark:text-rose-300"
                        }`}
                      >
                        {Number(selectedUserDetails?.user?.is_suspended) === 1 ? (
                          <>
                            <CheckCircle2 size={14} />
                            Activate Account
                          </>
                        ) : (
                          <>
                            <Ban size={14} />
                            Suspend Account
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  <DetailList
                    title="Categories"
                    empty="No categories found"
                    items={(selectedUserDetails?.categories || []).map((c) => ({
                      key: c.id,
                      label: c.name,
                    }))}
                  />

                  <DetailList
                    title="Budgets"
                    empty="No budgets set"
                    items={(selectedUserDetails?.budgets || []).map((b) => ({
                      key: b.month,
                      label: `${b.month}: ${formatCurrency(b.monthly_limit || 0)}`,
                    }))}
                  />

                  <DetailList
                    title="Recent Expenses"
                    empty="No recent expenses"
                    items={(selectedUserDetails?.recentExpenses || [])
                      .slice(0, 8)
                      .map((e) => ({
                        key: e.id,
                        label: `${formatCurrency(e.amount || 0)} • ${e.category_name || "Uncategorized"} • ${formatDate(e.expense_date)}`,
                      }))}
                  />
                </div>
              ) : null}
            </aside>
          </div>
        )}
      </div>
    </Layout>
  );
}

function DetailList({ title, empty, items = [] }) {
  return (
    <div>
      <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
        {title}
      </h3>

      {items.length === 0 ? (
        <div className="sf-admin-subcard px-4 py-3 text-center text-xs text-slate-500 dark:text-slate-400">
          {empty}
        </div>
      ) : (
        <ul className="max-h-48 space-y-1.5 overflow-y-auto text-xs">
          {items.map((item) => (
            <li
              key={item.key}
              className="sf-admin-tile px-3.5 py-2 font-medium text-slate-700 dark:text-slate-200"
            >
              {item.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
