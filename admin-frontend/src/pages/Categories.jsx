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
          <div className="glass-heavy rounded-2xl border border-rose-500/20 bg-rose-500/10 p-4 text-xs sm:text-sm text-rose-300">
            {error}
          </div>
        ) : null}

        {notice ? (
          <div className="glass-heavy rounded-2xl border border-emerald-500/25 bg-emerald-500/10 p-4 text-xs sm:text-sm text-emerald-300">
            {notice}
          </div>
        ) : null}

        {/* ADD GLOBAL CATEGORY */}
        <section className="card-glass rounded-[28px] border border-white/[0.08] p-6">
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
              className={primaryButtonClass}
            >
              <Plus size={16} />
              {saving ? "Saving..." : "Add Global Category"}
            </button>
          </form>

          {/* QUICK PRESETS */}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mr-1">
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
                  className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium transition ${
                    exists
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400 opacity-60 cursor-default"
                      : "border-white/[0.1] bg-slate-900/60 text-slate-300 hover:border-emerald-500/40 hover:text-emerald-300"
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
            <section className="card-glass overflow-hidden rounded-[28px] border border-white/[0.08]">
              <div className="flex items-center justify-between border-b border-white/[0.06] bg-slate-900/40 px-6 py-5">
                <div>
                  <h2 className="text-base font-bold text-white sm:text-lg">
                    Shared Global Categories
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Automatically available across all accounts
                  </p>
                </div>

                <span className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
                  {categories.length} Active
                </span>
              </div>

              {categories.length === 0 ? (
                <div className="px-6 py-16 text-center text-xs sm:text-sm text-slate-400">
                  No global default categories yet. Add one above or promote a popular user category on the right.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[580px] text-left text-sm">
                    <thead className="border-b border-white/[0.06] bg-slate-900/60">
                      <tr>
                        <th className="px-6 py-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          Category Name
                        </th>
                        <th className="px-6 py-3.5 text-right text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          Expenses Linked
                        </th>
                        <th className="px-6 py-3.5 text-right text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          Total Volume
                        </th>
                        <th className="px-6 py-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          Created
                        </th>
                        <th className="px-6 py-3.5 text-right text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          Actions
                        </th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-white/[0.04]">
                      {categories.map((cat) => {
                        const isEditing = editingId === cat.id;

                        return (
                          <tr
                            key={cat.id}
                            className="transition-colors hover:bg-emerald-500/[0.03]"
                          >
                            <td className="px-6 py-4">
                              {isEditing ? (
                                <input
                                  type="text"
                                  value={editingName}
                                  onChange={(e) =>
                                    setEditingName(e.target.value)
                                  }
                                  className={`h-9 w-full max-w-[220px] px-3 ${controlClass}`}
                                />
                              ) : (
                                <span className="inline-flex items-center gap-2 font-semibold text-white">
                                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                                  {cat.name}
                                </span>
                              )}
                            </td>

                            <td className="px-6 py-4 text-right text-slate-300">
                              {Number(cat.expense_count || 0)}
                            </td>

                            <td className="px-6 py-4 text-right font-bold text-emerald-400">
                              {formatCurrency(cat.total_spent || 0)}
                            </td>

                            <td className="px-6 py-4 text-xs text-slate-400">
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
                                      className="inline-flex h-8 items-center gap-1 rounded-xl bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-500"
                                    >
                                      <Check size={13} />
                                      Save
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingId(null)}
                                      className="inline-flex h-8 items-center gap-1 rounded-xl border border-white/[0.1] bg-slate-900 px-2.5 text-xs text-slate-300 hover:text-white"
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
                                      className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/[0.1] bg-slate-900/70 text-slate-300 transition hover:border-emerald-500/40 hover:text-emerald-300"
                                    >
                                      <Pencil size={14} />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={saving}
                                      onClick={() => handleDelete(cat)}
                                      title="Delete global category"
                                      className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-rose-500/20 bg-rose-500/10 text-rose-400 transition hover:bg-rose-500/20"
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
            <aside className="card-glass h-fit rounded-[28px] border border-white/[0.08] p-6">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-400">
                <Sparkles size={14} />
                Popular User Categories
              </div>
              <p className="mt-1 text-xs text-slate-400">
                Top custom category names created by users. Promote useful ones into global defaults.
              </p>

              <div className="mt-4 space-y-2.5">
                {customTrends.length === 0 ? (
                  <div className="glass-light rounded-xl border border-white/[0.04] px-4 py-6 text-center text-xs text-slate-400">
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
                        className="glass-light flex items-center justify-between gap-3 rounded-xl border border-white/[0.05] px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-white">
                            {trend.name}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            Used by {trend.user_count}{" "}
                            {Number(trend.user_count) === 1 ? "user" : "users"}
                          </p>
                        </div>

                        <button
                          type="button"
                          disabled={saving || alreadyGlobal}
                          onClick={() => handleCreate(null, trend.name)}
                          className={`shrink-0 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold transition ${
                            alreadyGlobal
                              ? "border border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                              : "border border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25"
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
