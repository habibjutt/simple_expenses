"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";

/** Footer light/dark switch. Follows the stored theme chosen via next-themes. */
export default function ThemeModeButton() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const dark = mounted && resolvedTheme === "dark";
  return (
    <button
      type="button"
      onClick={() => setTheme(dark ? "light" : "dark")}
      className="min-h-11 rounded-lg border border-[#567665] bg-transparent px-[11px] text-[13px] leading-tight text-[#bcd1c2] hover:bg-[#223b2e]"
    >
      {dark ? "Light mode" : "Dark mode"}
    </button>
  );
}
