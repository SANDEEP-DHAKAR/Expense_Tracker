import { useEffect, useState } from "react";
import {
  Check,
  FolderKanban,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import Layout from "../components/Layout";
import { PanelSkeleton } from "../components/ui/Skeleton";
import {
  PageHeader,
  controlClass,
  primaryButtonClass,
} from "../components/ui/Primitives";
import {
  createAdminCategory,
  deleteAdminCategory,
  getAdminCategories,
  updateAdminCategory,
} from "../api/admin";
import { formatCurrency, formatDate } from "../utils/format";

const PRESET_CATEGORIES = [
  "Food",
  "Travel",
  "Shopping",
  "Bills",
  "Groceries",
  "Medical",
  "Subscriptions",
  "Entertainment",
  "Fuel",
  "Rent",
];

export default function Categories() {
  const [categories, setCategories] = useState([]);
  const [customTrends, setCustomTrends] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [newName, setNewName] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadCategories = async () => {
    try {
      setLoading(true);
      setError("");
      const res = await getAdminCategories();
      setCategories(res?.data?.data || []);
      setCustomTrends(res?.data?.customTrends || []);
    } catch (err) {
      setError(
        err?.response?.data?.message || "Unable to fetch global categories"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCategories();
  }, []);

  const handleCreate = async (event, presetName = null) => {
    event?.preventDefault();
    const targetName = (presetName ?? newName).trim();
    if (!targetName) {
      setError("Please enter a category name");
      return;
    }

    try {
      setSaving(true);
      setError("");
      setNotice("");
      await createAdminCategory({ name: targetName });
      if (!presetName) setNewName("");
      setNotice(`Global category "${targetName}" added for all platform users.`);
      await loadCategories();
    } catch (err) {
      setError(
        err?.response?.data?.message || "Failed to add global category"
      );
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (cat) => {
    setEditingId(cat.id);
    setEditingName(cat.name || "");
    setError("");
    setNotice("");
  };

  const handleUpdate = async (id) => {
    const trimmed = editingName.trim();
    if (!trimmed) {
      setError("Category name cannot be empty");
      return;
    }

    try {
      setSaving(true);
      setError("");
      await updateAdminCategory(id, { name: trimmed });
      setEditingId(null);
      setEditingName("");
      setNotice(`Global category renamed to "${trimmed}".`);
      await loadCategories();
    } catch (err) {
      setError(
        err?.response?.data?.message || "Failed to update global category"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (cat) => {
    if (
      !window.confirm(
        `Delete global category "${cat.name}"? Existing user expenses using it will be kept safely as uncategorized.`
      )
    ) {
      return;
    }

    try {
      setSaving(true);
      setError("");
      setNotice("");
      await deleteAdminCategory(cat.id);
      setNotice(`Global category "${cat.name}" removed.`);
      await loadCategories();
    } catch (err) {
      setError(
        err?.response?.data?.message || "Failed to delete global category"
      );
    } finally {
      setSaving(false);
    }
  };

  const existingLower = new Set(
    categories.map((c) => String(c.name || "").toLowerCase())
  );

  return (
    <Layout>
      <div className="space-y-6">
        <PageHeader
          eyebrow="Platform Catalog"
          title="Global Default Categories"
          description="Manage shared default categories visible to all users and default templates assigned on new signups."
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

        {/* ADD GLOBAL CATEGORY */}
        <section className="sf-admin-card relative overflow-hidden p-5 sm:p-6">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-indigo-600 via-sky-500 to-violet-500 opacity-85" />

          <form
            onSubmit={handleCreate}
            className="flex flex-col gap-3 sm:flex-row sm:items-center"
          >
            <div className="relative flex-1">
              <FolderKanban
                size={16}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="New global category (e.g. Healthcare, Education, Fuel)..."
                maxLength={60}
                className={`h-11 w-full pl-10 pr-4 ${controlClass}`}
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className={`${primaryButtonClass} !h-11`}
            >
              <Plus size={16} />
              {saving ? "Saving..." : "Add Global Category"}
            </button>
          </form>

          {/* QUICK PRESETS */}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="mr-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Quick Presets:
            </span>
            {PRESET_CATEGORIES.map((preset) => {
              const exists = existingLower.has(preset.toLowerCase());
              return (
                <button
                  key={preset}
                  type="button"
                  disabled={saving || exists}
                  onClick={() => handleCreate(null, preset)}
                  className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                    exists
                      ? "cursor-default border-indigo-200/80 bg-indigo-50 text-indigo-700 opacity-70 dark:border-indigo-500/30 dark:bg-indigo-950/60 dark:text-indigo-300"
                      : "border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-indigo-700 dark:hover:text-indigo-300"
                  }`}
                >
                  {exists ? <Check size={12} /> : <Plus size={12} />}
                  {preset}
                </button>
              );
            })}
          </div>
        </section>

        {loading ? (
          <PanelSkeleton rows={7} />
        ) : (
          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
            {/* GLOBAL CATEGORIES LIST */}
            <section className="sf-admin-card relative overflow-hidden">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-slate-800 via-indigo-600 to-sky-500 opacity-85" />

              <div className="flex items-center justify-between border-b border-slate-200/80 px-5 py-4 dark:border-slate-800/80 sm:px-6">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white sm:text-lg">
                    Shared Global Categories
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Automatically available across all accounts
                  </p>
                </div>

                <span className="rounded-full border border-indigo-200/80 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 dark:border-indigo-500/25 dark:bg-indigo-950/60 dark:text-indigo-300">
                  {categories.length} Active
                </span>
              </div>

              {categories.length === 0 ? (
                <div className="px-6 py-16 text-center text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
                  No global default categories yet. Add one above or promote a popular user category on the right.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[580px] text-left text-sm">
                    <thead className="border-b border-slate-200/80 bg-slate-50/85 dark:border-slate-800 dark:bg-slate-900/60">
                      <tr>
                        <th className="px-6 py-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          Category Name
                        </th>
                        <th className="px-6 py-3.5 text-right text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          Expenses Linked
                        </th>
                        <th className="px-6 py-3.5 text-right text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          Total Volume
                        </th>
                        <th className="px-6 py-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          Created
                        </th>
                        <th className="px-6 py-3.5 text-right text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          Actions
                        </th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                      {categories.map((cat) => {
                        const isEditing = editingId === cat.id;

                        return (
                          <tr
                            key={cat.id}
                            className="transition-colors hover:bg-indigo-50/35 dark:hover:bg-slate-900/60"
                          >
                            <td className="px-6 py-4">
                              {isEditing ? (
                                <input
                                  type="text"
                                  maxLength={60}
                                  value={editingName}
                                  onChange={(e) => setEditingName(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                      e.preventDefault();
                                      handleUpdate(cat.id);
                                    } else if (e.key === "Escape") {
                                      setEditingId(null);
                                    }
                                  }}
                                  className={`h-9 w-full max-w-[220px] px-3 ${controlClass}`}
                                />
                              ) : (
                                <span className="inline-flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
                                  <span className="h-2 w-2 rounded-full bg-indigo-500" />
                                  {cat.name}
                                </span>
                              )}
                            </td>

                            <td className="tabular-nums px-6 py-4 text-right font-medium text-slate-700 dark:text-slate-300">
                              {Number(cat.expense_count || 0)}
                            </td>

                            <td className="tabular-nums px-6 py-4 text-right font-bold text-slate-900 dark:text-white">
                              {formatCurrency(cat.total_spent || 0)}
                            </td>

                            <td className="px-6 py-4 text-xs text-slate-500 dark:text-slate-400">
                              {formatDate(cat.created_at)}
                            </td>

                            <td className="px-6 py-4 text-right">
                              <div className="flex justify-end gap-2">
                                {isEditing ? (
                                  <>
                                    <button
                                      type="button"
                                      disabled={saving}
                                      onClick={() => handleUpdate(cat.id)}
                                      className="inline-flex h-8 items-center gap-1 rounded-xl bg-indigo-600 px-3 text-xs font-semibold text-white hover:bg-indigo-500"
                                    >
                                      <Check size={13} />
                                      Save
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingId(null)}
                                      className="inline-flex h-8 items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 text-xs text-slate-600 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                                    >
                                      <X size={13} />
                                    </button>
                                  </>
                                ) : (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => startEdit(cat)}
                                      title="Rename global category"
                                      className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:border-indigo-300 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-indigo-600 dark:hover:text-indigo-300"
                                    >
                                      <Pencil size={14} />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={saving}
                                      onClick={() => handleDelete(cat)}
                                      title="Delete global category"
                                      className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-600 transition hover:bg-rose-100 dark:border-rose-500/25 dark:bg-rose-950/40 dark:text-rose-400"
                                    >
                                      <Trash2 size={14} />
                                    </button>
                                  </>
                                )}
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

            {/* POPULAR CUSTOM CATEGORIES */}
            <aside className="sf-admin-card relative h-fit overflow-hidden p-6">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-violet-500 to-indigo-600 opacity-85" />

              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                <Sparkles size={14} />
                Popular User Categories
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Top custom category names created by users. Promote useful ones into global defaults.
              </p>

              <div className="mt-4 space-y-2.5">
                {customTrends.length === 0 ? (
                  <div className="sf-admin-subcard px-4 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                    No custom user category data yet.
                  </div>
                ) : (
                  customTrends.map((trend) => {
                    const alreadyGlobal = existingLower.has(
                      String(trend.name || "").toLowerCase()
                    );
                    return (
                      <div
                        key={trend.name}
                        className="sf-admin-tile flex items-center justify-between gap-3 px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                            {trend.name}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            Used by {trend.user_count}{" "}
                            {Number(trend.user_count) === 1 ? "user" : "users"}
                          </p>
                        </div>

                        <button
                          type="button"
                          disabled={saving || alreadyGlobal}
                          onClick={() => handleCreate(null, trend.name)}
                          className={`shrink-0 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                            alreadyGlobal
                              ? "border-indigo-200/80 bg-indigo-50 text-indigo-700 opacity-75 dark:border-indigo-500/30 dark:bg-indigo-950/60 dark:text-indigo-300"
                              : "border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-950/60 dark:text-indigo-300 dark:hover:bg-indigo-900/60"
                          }`}
                        >
                          {alreadyGlobal ? "Global" : "Promote"}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </aside>
          </div>
        )}
      </div>
    </Layout>
  );
}
