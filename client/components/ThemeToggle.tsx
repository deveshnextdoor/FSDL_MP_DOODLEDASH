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

  if (!mounted) return <div className="w-16 h-10" />;

  return (
    <button
      onClick={toggle}
      className={`relative w-16 h-10 rounded-full flex items-center cursor-pointer transition-all active:scale-90 border-b-2 ${
        dark
          ? "bg-indigo-900 border-indigo-950"
          : "bg-sky-400 border-sky-500"
      }`}
    >
      <div
        className={`absolute w-8 h-8 bg-white rounded-full shadow-lg flex items-center justify-center transition-all duration-300 transform ${
          dark ? "translate-x-7" : "translate-x-1"
        }`}
      >
        <span className="text-sm select-none">{dark ? "🌙" : "☀️"}</span>
      </div>
      <span className={`absolute right-2 text-[10px] ${dark ? 'opacity-0' : 'opacity-100'}`}>☁️</span>
      <span className={`absolute left-2 text-[10px] ${dark ? 'opacity-100' : 'opacity-0'}`}>⭐</span>
    </button>
  );
}
