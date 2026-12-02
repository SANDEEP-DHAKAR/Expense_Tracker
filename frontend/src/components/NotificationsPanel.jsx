import { useEffect } from "react";
import { createPortal } from "react-dom";
import { Bell, Check, Sparkles, X } from "lucide-react";
import toast from "react-hot-toast";
import { markNotificationRead } from "../api/notifications";
import { formatDate } from "../utils/format";

export default function NotificationsPanel({
  notifications = [],
  onClose,
  onRead,
}) {
  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const handleMarkRead = async (id) => {
    try {
      await markNotificationRead(id);
      toast.success("Notification marked as read");
      onRead?.();
    } catch (error) {
      console.error("Failed to mark notification read", error);
      toast.error(
        error?.response?.data?.message || "Could not update notification"
      );
    }
  };

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        onClose?.();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  useEffect(() => {
    const originalStyle = document.body.style.overflow;
    if (window.innerWidth < 640) {
      document.body.style.overflow = "hidden";
    }
    return () => {
      document.body.style.overflow = originalStyle;
    };
  }, []);

  const content = (
    <div data-notifications-panel="true" className="relative z-[999999]">
      {/* BACKDROP */}
      <div
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-sm transition-opacity sm:bg-slate-950/20"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* PANEL */}
      <div
        className="fixed inset-x-3 top-16 flex max-h-[82vh] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#0f1623] sm:inset-x-auto sm:right-6 sm:top-20 sm:max-h-[560px] sm:w-[420px]"
        role="dialog"
        aria-modal="true"
        aria-label="Notifications Panel"
      >
        <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-slate-300 dark:bg-slate-700 sm:hidden" />

        {/* HEADER */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200/80 px-4 py-3.5 dark:border-slate-800 sm:px-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white shadow-sm dark:bg-indigo-600">
              <Bell size={18} />
            </div>

            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white sm:text-base">
                  Notifications
                </h2>

                {unreadCount > 0 ? (
                  <span className="inline-flex items-center rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300">
                    {unreadCount} new
                  </span>
                ) : null}
              </div>

              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Budget alerts &amp; activity updates
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400 dark:hover:text-white"
            aria-label="Close notifications"
          >
            <X size={16} />
          </button>
        </div>

        {/* LIST */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-3 sm:p-4">
          {notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400">
                <Sparkles size={24} />
              </div>

              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                All caught up!
              </h3>

              <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-slate-500 dark:text-slate-400 sm:text-sm">
                Your expense updates, budget alerts, and account activity will appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {notifications.map((notification) => (
                <div
                  key={notification.id}
                  className={`rounded-xl border p-3.5 transition ${
                    notification.is_read
                      ? "border-slate-200/80 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-900/40"
                      : "border-indigo-200 bg-indigo-50/60 dark:border-indigo-900/50 dark:bg-indigo-950/25"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        notification.is_read
                          ? "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                          : "bg-indigo-600 text-white"
                      }`}
                    >
                      <Bell size={16} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                          <span
                            className={`text-[10px] font-bold uppercase tracking-wider ${
                              notification.is_read
                                ? "text-slate-400 dark:text-slate-500"
                                : "text-indigo-700 dark:text-indigo-300"
                            }`}
                          >
                            {notification.type || "Update"}
                          </span>
                          <span className="text-slate-300 dark:text-slate-700">•</span>
                          <span className="truncate text-[11px] text-slate-400 dark:text-slate-500">
                            {formatDate(notification.created_at)}
                          </span>
                        </div>

                        {!notification.is_read ? (
                          <button
                            type="button"
                            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-indigo-200 bg-white text-indigo-700 transition hover:bg-indigo-50 dark:border-indigo-800 dark:bg-slate-900 dark:text-indigo-300"
                            onClick={() => handleMarkRead(notification.id)}
                            aria-label="Mark notification as read"
                            title="Mark as read"
                          >
                            <Check size={13} />
                          </button>
                        ) : (
                          <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                            Read
                          </span>
                        )}
                      </div>

                      <p className="mt-1 break-words text-xs leading-relaxed text-slate-700 dark:text-slate-200 sm:text-sm">
                        {notification.message}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return createPortal(content, document.body);
}
