import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import MobileNavbar from "./MobileNavbar";
import QuickAddModal from "./QuickAddModal";
import Sidebar from "./Sidebar";

const PINNED_KEY = "sf_sidebar_pinned_v1";

function loadPinnedState() {
  try {
    return localStorage.getItem(PINNED_KEY) === "true";
  } catch {
    return false;
  }
}

export default function AppShell({ children }) {
  const [sidebarPinned, setSidebarPinned] = useState(loadPinnedState);
  const [quickModalOpen, setQuickModalOpen] = useState(false);

  const toggleSidebarPinned = () => {
    setSidebarPinned((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(PINNED_KEY, String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  // Global keyboard shortcut Alt+N to open Quick Entry
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.altKey && (e.key === "n" || e.key === "N")) {
        e.preventDefault();
        setQuickModalOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className="min-h-screen text-slate-900 dark:text-slate-100">
      <Sidebar
        pinned={sidebarPinned}
        onTogglePin={toggleSidebarPinned}
      />

      <main
        className={`min-h-screen min-w-0 transition-[padding] duration-200 ease-out ${
          sidebarPinned ? "lg:pl-[272px]" : "lg:pl-[76px]"
        }`}
      >
        <div className="mx-auto w-full max-w-[1440px] px-4 pb-24 pt-3 sm:px-6 lg:px-8 lg:pb-8 lg:pt-6">
          <MobileNavbar />
          {children}
        </div>
      </main>

      {/* GLOBAL FLOATING QUICK ENTRY BUTTON */}
      <button
        type="button"
        onClick={() => setQuickModalOpen(true)}
        title="Quick Add Expense or Lena-Dena (Alt+N)"
        aria-label="Quick Add Expense or Lena-Dena"
        className="fixed bottom-20 right-4 z-30 inline-flex h-12 items-center gap-2 rounded-full bg-slate-900 px-4 text-xs font-bold text-white shadow-lg shadow-slate-900/25 transition hover:scale-105 hover:bg-slate-800 active:scale-95 dark:bg-indigo-600 dark:shadow-indigo-950/50 dark:hover:bg-indigo-500 lg:bottom-6 lg:right-6"
      >
        <Plus size={18} />
        <span className="hidden sm:inline">Quick Add</span>
      </button>

      <QuickAddModal
        isOpen={quickModalOpen}
        onClose={() => setQuickModalOpen(false)}
      />
    </div>
  );
}
