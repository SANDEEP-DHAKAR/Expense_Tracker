import { useEffect, useState } from "react";
import {
  BellRing,
  Megaphone,
  Send,
  Sparkles,
  Users,
} from "lucide-react";
import Layout from "../components/Layout";
import { PanelSkeleton } from "../components/ui/Skeleton";
import {
  PageHeader,
  controlClass,
  primaryButtonClass,
} from "../components/ui/Primitives";
import { getAdminBroadcasts, sendAdminBroadcast } from "../api/admin";
import { formatDate } from "../utils/format";

const TYPES = [
  { value: "announcement", label: "Announcement" },
  { value: "info", label: "Info Update" },
  { value: "warning", label: "Warning / Maintenance" },
  { value: "success", label: "New Feature" },
  { value: "danger", label: "Critical Alert" },
];

const TEMPLATES = [
  {
    label: "New Feature Live",
    type: "success",
    title: "New Feature Live",
    message:
      "You can now attach compressed bill images & PDFs directly to your expenses and auto-fill transactions from UPI SMS text!",
  },
  {
    label: "Monthly Budget Check-In",
    type: "info",
    title: "Month-End Budget Check",
    message:
      "Review your category budgets and savings goals before the month wraps up to stay on track.",
  },
  {
    label: "Scheduled Maintenance",
    type: "warning",
    title: "Scheduled Maintenance Notice",
    message:
      "Brief database optimization tonight from 02:00 AM to 02:15 AM IST. Your financial records remain completely safe.",
  },
];

const TYPE_STYLES = {
  announcement:
    "border-indigo-200/80 bg-indigo-50 text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-950/60 dark:text-indigo-300",
  info: "border-sky-200/80 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-950/60 dark:text-sky-300",
  warning:
    "border-amber-200/80 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-950/60 dark:text-amber-300",
  success:
    "border-emerald-200/80 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-950/60 dark:text-emerald-300",
  danger:
    "border-rose-200/80 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-950/60 dark:text-rose-300",
};

export default function Broadcasts() {
  const [broadcasts, setBroadcasts] = useState([]);
  const [activeRecipientCount, setActiveRecipientCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const [title, setTitle] = useState("");
  const [type, setType] = useState("announcement");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadBroadcasts = async () => {
    try {
      setLoading(true);
      setError("");
      const res = await getAdminBroadcasts();
      setBroadcasts(res?.data?.data || []);
      setActiveRecipientCount(Number(res?.data?.activeRecipientCount || 0));
    } catch (err) {
      setError(
        err?.response?.data?.message || "Unable to fetch broadcast history"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBroadcasts();
  }, []);

  const applyTemplate = (tpl) => {
    setTitle(tpl.title);
    setType(tpl.type);
    setMessage(tpl.message);
    setError("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!title.trim() || !message.trim()) {
      setError("Both broadcast title and message are required");
      return;
    }

    if (
      !window.confirm(
        `Send "${title.trim()}" notification to ${activeRecipientCount} active user(s)?`
      )
    ) {
      return;
    }

    try {
      setSending(true);
      setError("");
      setNotice("");

      const res = await sendAdminBroadcast({
        title: title.trim(),
        type,
        message: message.trim(),
      });

      setNotice(
        res?.data?.message || "Broadcast sent to all active platform users."
      );
      setTitle("");
      setMessage("");
      setType("announcement");
      await loadBroadcasts();
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to send broadcast");
    } finally {
      setSending(false);
    }
  };

  return (
    <Layout>
      <div className="space-y-6">
        <PageHeader
          eyebrow="Communications"
          title="System-Wide Broadcasts"
          description="Send instant in-app bell notifications to all active Expense Tracker users."
          actions={
            <div className="inline-flex items-center gap-2 rounded-xl border border-indigo-200/80 bg-indigo-50 px-4 py-2 text-xs font-semibold text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-950/60 dark:text-indigo-300">
              <Users size={15} />
              <span className="tabular-nums">{activeRecipientCount} Active Recipients</span>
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

        <div className="grid gap-6 xl:grid-cols-[440px_minmax(0,1fr)]">
          {/* COMPOSE BROADCAST */}
          <section className="sf-admin-card relative h-fit overflow-hidden p-6">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-indigo-600 via-sky-500 to-slate-800 opacity-85" />

            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-slate-900 to-indigo-700 text-white shadow-sm">
                <Megaphone size={18} />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Compose Announcement
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Appears in every active user&apos;s Notification Bell
                </p>
              </div>
            </div>

            {/* QUICK TEMPLATES */}
            <div className="mt-4">
              <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <Sparkles size={12} className="text-indigo-500" />
                Quick Templates
              </p>
              <div className="flex flex-wrap gap-1.5">
                {TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.label}
                    type="button"
                    onClick={() => applyTemplate(tpl)}
                    className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-semibold text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-indigo-600 dark:hover:text-indigo-300"
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Broadcast Title
                </label>
                <input
                  type="text"
                  maxLength={140}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. New Receipt Scanner Feature Live"
                  className={`h-11 w-full ${controlClass}`}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Alert Category / Priority
                </label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                  className={`h-11 w-full ${controlClass}`}
                >
                  {TYPES.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <label className="font-semibold text-slate-700 dark:text-slate-300">
                    Message Body
                  </label>
                  <span className="tabular-nums text-[11px] text-slate-400">
                    {message.length}/1000
                  </span>
                </div>
                <textarea
                  rows={4}
                  maxLength={1000}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Write your announcement message clearly for users..."
                  className={`w-full resize-y ${controlClass}`}
                />
              </div>

              <button
                type="submit"
                disabled={sending}
                className={`${primaryButtonClass} w-full`}
              >
                <Send size={15} />
                {sending
                  ? "Broadcasting..."
                  : `Send Broadcast to ${activeRecipientCount} User(s)`}
              </button>
            </form>
          </section>

          {/* BROADCAST HISTORY */}
          <section className="sf-admin-card relative overflow-hidden">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-slate-800 via-indigo-600 to-sky-500 opacity-85" />

            <div className="flex items-center justify-between border-b border-slate-200/80 px-5 py-4 dark:border-slate-800/80 sm:px-6">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white sm:text-lg">
                  Broadcast History
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Audit log of past platform-wide notifications
                </p>
              </div>
              <span className="rounded-full border border-indigo-200/80 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 dark:border-indigo-500/25 dark:bg-indigo-950/60 dark:text-indigo-300">
                {broadcasts.length} Sent
              </span>
            </div>

            {loading ? (
              <div className="p-6">
                <PanelSkeleton rows={6} />
              </div>
            ) : broadcasts.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
                <div className="sf-admin-subcard mb-3 flex h-14 w-14 items-center justify-center rounded-2xl">
                  <BellRing size={24} className="text-slate-400" />
                </div>
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  No Broadcasts Sent Yet
                </p>
                <p className="mt-1 max-w-xs text-xs text-slate-500 dark:text-slate-400">
                  Use the composer on the left to send your first system-wide alert.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {broadcasts.map((item) => (
                  <div
                    key={item.id}
                    className="p-5 transition-colors hover:bg-indigo-50/35 dark:hover:bg-slate-900/60"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                            TYPE_STYLES[item.type] || TYPE_STYLES.announcement
                          }`}
                        >
                          {item.type}
                        </span>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                          {item.title}
                        </h3>
                      </div>

                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {formatDate(item.created_at)}
                      </span>
                    </div>

                    <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300 sm:text-sm">
                      {item.message}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="tabular-nums inline-flex items-center gap-1 rounded-md border border-indigo-200/75 bg-indigo-50 px-2 py-0.5 font-semibold text-indigo-700 dark:border-indigo-500/25 dark:bg-indigo-950/50 dark:text-indigo-300">
                        <Users size={11} />
                        {item.recipient_count} recipients
                      </span>
                      {item.admin_name && (
                        <span>Sent by {item.admin_name}</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </Layout>
  );
}
