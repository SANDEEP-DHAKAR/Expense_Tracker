import { useCallback, useEffect, useState } from "react";

const THEME_STORAGE_KEY = "sf_admin_theme_v1";

function applyAdminTheme(theme) {
  const root = document.documentElement;
  if (theme === "dark") {
    root.classList.add("dark");
  } else {
    root.classList.remove("dark");
  }
}

export function useAdminTheme() {
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      const initial = saved === "light" || saved === "dark" ? saved : "dark";
      applyAdminTheme(initial);
      return initial;
    } catch {
      applyAdminTheme("dark");
      return "dark";
    }
  });

  useEffect(() => {
    applyAdminTheme(theme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  }, []);

  return { theme, isDark: theme === "dark", toggleTheme };
}
