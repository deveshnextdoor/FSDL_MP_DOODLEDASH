"use client";

import { useState, useEffect } from "react";

export default function ThemeToggle() {
  const [dark, setDark] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const stored = localStorage.getItem("theme");
    if (stored === "dark" || (!stored && window.matchMedia("(prefers-color-scheme: dark)").matches)) {
      setDark(true);
      document.documentElement.classList.add("dark");
    }
  }, []);

  const toggle = () => {
    const next = !dark;
    setDark(next);
    if (next) {
      document.documentElement.classList.add("dark");
      localStorage.setItem("theme", "dark");
    } else {
      document.documentElement.classList.remove("dark");
      localStorage.setItem("theme", "light");
    }
  };

  // Avoid hydration mismatch — render nothing until mounted
  if (!mounted) return <div className="w-16 h-9" />;

  return (
    <button
      onClick={toggle}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      className={`relative w-16 h-9 rounded-full p-1 flex items-center cursor-pointer transition-all duration-300 active:scale-95 shadow-inner ${
        dark
          ? "bg-indigo-950 shadow-indigo-900/50"
          : "bg-amber-400 shadow-amber-300/50"
      }`}
    >
      {/* Sliding knob */}
      <div
        className={`w-7 h-7 bg-white rounded-full shadow-md flex items-center justify-center transition-all duration-300 ${
          dark ? "translate-x-7" : "translate-x-0"
        }`}
      >
        <span className="text-base select-none leading-none">
          {dark ? "🌙" : "☀️"}
        </span>
      </div>

      {/* Background icon hints */}
      <span className={`absolute text-[10px] select-none transition-opacity duration-300 ${
        dark ? "opacity-60 left-2" : "opacity-0 left-2"
      }`}>✨</span>
      <span className={`absolute text-[10px] select-none transition-opacity duration-300 ${
        dark ? "opacity-0 right-2" : "opacity-60 right-2"
      }`}>🌤</span>
    </button>
  );
}
