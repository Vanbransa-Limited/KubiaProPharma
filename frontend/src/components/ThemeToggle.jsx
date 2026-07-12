import React, { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Sun, Moon } from "lucide-react";

// Light/dark switch. Renders a stable placeholder until mounted so SSR/first
// paint doesn't mismatch (next-themes only knows the theme on the client).
export default function ThemeToggle({ className = "", showLabel = false }) {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const current = mounted ? (resolvedTheme || theme) : "light";
  const isDark = current === "dark";

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      className={`flex items-center gap-2.5 rounded-xl transition-colors ${className}`}
    >
      {isDark ? <Moon className="w-[18px] h-[18px]" /> : <Sun className="w-[18px] h-[18px]" />}
      {showLabel && <span>{isDark ? "Dark mode" : "Light mode"}</span>}
    </button>
  );
}
