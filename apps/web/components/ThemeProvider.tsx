"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import { type ThemeProviderProps } from "next-themes";
import { usePathname } from "next/navigation";

// Signed-in app pages (app/(protected)) are styled in light colours only, so
// the theme is forced to light there; marketing and auth pages follow the
// stored choice. Keep in step with the folders of app/(protected).
const APP_PATHS = [
  "/admin",
  "/bank-account",
  "/billing",
  "/categories",
  "/credit-card",
  "/dashboard",
  "/goals",
  "/invoice",
  "/manage-accounts",
  "/manage-cards",
  "/onboarding",
  "/reports",
  "/settings",
  "/spending-limits",
  "/transactions",
];

export function isAppPath(pathname: string | null): boolean {
  return (
    !!pathname &&
    APP_PATHS.some((p) => pathname === p || pathname.startsWith(p + "/"))
  );
}

export function ThemeProvider({ children, ...props }: ThemeProviderProps) {
  const pathname = usePathname();
  return (
    <NextThemesProvider
      {...props}
      forcedTheme={isAppPath(pathname) ? "light" : undefined}
    >
      {children}
    </NextThemesProvider>
  );
}
