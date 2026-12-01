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
  announcement: "border-violet-500/30 bg-violet-500/10 text-violet-300",
  info: "border-cyan-500/30 bg-cyan-500/10 text-cyan-300",
  warning: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  success: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  danger: "border-rose-500/30 bg-rose-500/10 text-rose-300",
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
            <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-2 text-xs font-semibold text-emerald-300">
              <Users size={15} />
              <span>{activeRecipientCount} Active Recipients</span>
            </div>
          }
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

        <div className="grid gap-6 xl:grid-cols-[440px_minmax(0,1fr)]">
          {/* COMPOSE BROADCAST */}
          <section className="card-glass h-fit rounded-[28px] border border-white/[0.08] p-6">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-emerald-glow">
                <Megaphone size={18} />
              </div>
              <div>
                <h2 className="text-base font-bold text-white">
                  Compose Announcement
                </h2>
                <p className="text-xs text-slate-400">
                  Appears in every active user&apos;s Notification Bell
                </p>
              </div>
            </div>

            {/* QUICK TEMPLATES */}
            <div className="mt-4">
              <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <Sparkles size={12} className="text-emerald-400" />
                Quick Templates
              </p>
              <div className="flex flex-wrap gap-1.5">
                {TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.label}
                    type="button"
                    onClick={() => applyTemplate(tpl)}
                    className="rounded-full border border-white/[0.1] bg-slate-900/70 px-3 py-1 text-[11px] font-medium text-slate-300 transition hover:border-emerald-500/40 hover:text-emerald-300"
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-300">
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
                <label className="mb-1.5 block text-xs font-semibold text-slate-300">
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
                  <label className="font-semibold text-slate-300">
                    Message Body
                  </label>
                  <span className="text-[11px] text-slate-500">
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
          <section className="card-glass overflow-hidden rounded-[28px] border border-white/[0.08]">
            <div className="flex items-center justify-between border-b border-white/[0.06] bg-slate-900/40 px-6 py-5">
              <div>
                <h2 className="text-base font-bold text-white sm:text-lg">
                  Broadcast History
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Audit log of past platform-wide notifications
                </p>
              </div>
              <span className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
                {broadcasts.length} Sent
              </span>
            </div>

            {loading ? (
              <div className="p-6">
                <PanelSkeleton rows={6} />
              </div>
            ) : broadcasts.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
                <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl glass-heavy border border-white/[0.06]">
                  <BellRing size={24} className="text-slate-500" />
                </div>
                <p className="text-sm font-semibold text-slate-200">
                  No Broadcasts Sent Yet
                </p>
                <p className="mt-1 max-w-xs text-xs text-slate-400">
                  Use the composer on the left to send your first system-wide alert.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-white/[0.04]">
                {broadcasts.map((item) => (
                  <div
                    key={item.id}
                    className="p-5 transition-colors hover:bg-emerald-500/[0.03]"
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
                        <h3 className="text-sm font-bold text-white">
                          {item.title}
                        </h3>
                      </div>

                      <span className="text-xs text-slate-400">
                        {formatDate(item.created_at)}
                      </span>
                    </div>

                    <p className="mt-2 text-xs leading-relaxed text-slate-300 sm:text-sm">
                      {item.message}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                      <span className="inline-flex items-center gap-1 rounded-md bg-slate-900/80 px-2 py-0.5 text-emerald-300">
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
