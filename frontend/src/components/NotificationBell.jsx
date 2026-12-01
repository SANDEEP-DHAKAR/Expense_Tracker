import { Bell } from "lucide-react";

export default function NotificationBell({ count = 0, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Open notifications"
      className="group relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50/70 hover:text-indigo-700 active:scale-[0.97] dark:border-slate-700/80 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-indigo-700 dark:hover:bg-indigo-950/30 dark:hover:text-indigo-300"
    >
      <Bell
        size={17}
        className="transition-transform duration-200 group-hover:scale-105"
      />

      {count > 0 && (
        <span className="absolute -right-1.5 -top-1.5 z-10 flex min-h-[19px] min-w-[19px] items-center justify-center rounded-full border-2 border-white bg-indigo-600 px-1 text-[10px] font-bold leading-none text-white shadow-sm dark:border-slate-900">
          {count > 9 ? "9+" : count}
        </span>
      )}
    </button>
  );
}
