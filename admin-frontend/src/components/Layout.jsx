import { useState } from "react";
import Navbar from "./Navbar";
import Sidebar from "./Sidebar";
import { useAdminTheme } from "../hooks/useAdminTheme";

const PIN_STORAGE_KEY = "sf_admin_sidebar_pinned_v1";

export default function Layout({ children }) {
  const { isDark, toggleTheme } = useAdminTheme();
  const [isPinned, setIsPinned] = useState(() => {
    try {
      const saved = localStorage.getItem(PIN_STORAGE_KEY);
      return saved === null ? true : saved === "true";
    } catch {
      return true;
    }
  });

  const handleTogglePin = () => {
    setIsPinned((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(PIN_STORAGE_KEY, String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  return (
    <div className="min-h-screen text-slate-900 dark:text-slate-100">
      <Sidebar
        isPinned={isPinned}
        onTogglePin={handleTogglePin}
        isDark={isDark}
        onToggleTheme={toggleTheme}
      />

      <div
        className={`min-h-screen min-w-0 transition-[padding] duration-300 ${
          isPinned ? "xl:pl-[268px]" : "xl:pl-[78px]"
        }`}
      >
        <Navbar isDark={isDark} onToggleTheme={toggleTheme} />
        <main className="mx-auto w-full max-w-screen-2xl px-4 py-6 sm:px-6 lg:px-8 2xl:px-10">
          {children}
        </main>
      </div>
    </div>
  );
}
