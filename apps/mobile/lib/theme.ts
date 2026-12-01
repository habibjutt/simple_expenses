// Design tokens — Friendly Finance Light Theme
// Font: Nunito (rounded, playful)  •  Palette: Green + warm cream base

export const fonts = {
  regular: "Nunito_400Regular",
  medium: "Nunito_500Medium",
  semibold: "Nunito_600SemiBold",
  bold: "Nunito_700Bold",
  extrabold: "Nunito_800ExtraBold",
};

export const colors = {
  // Backgrounds — warm cream base
  bg: "#FAF6F1",            // Warm cream
  surface: "#FFFFFF",       // Pure white cards and surfaces
  surface2: "#F3EDE6",      // Warm tint for sections / hover

  // Borders — warm-neutral instead of blue-tinted
  border: "rgba(120,110,100,0.10)",
  borderSubtle: "rgba(120,110,100,0.06)",

  // Brand / Primary — vibrant green
  primary: "#1A9E5C",
  primaryDim: "rgba(26,158,92,0.10)",
  primaryMid: "rgba(26,158,92,0.18)",
  onPrimary: "#FFFFFF",       // Text/icons on primary or colored fills

  // Semantic
  success: "#10B981",
  successDim: "rgba(16,185,129,0.10)",

  danger: "#F43F5E",
  dangerDim: "rgba(244,63,94,0.10)",

  warning: "#F59E0B",
  warningDim: "rgba(245,158,11,0.12)",

  // Brand gradient stops and glows
  primaryDark: "#15803D",
  primaryLight: "#34D399",
  primaryRing: "rgba(26,158,92,0.25)",
  primaryGlow: "rgba(26,158,92,0.12)",
  primaryGlowFaint: "rgba(26,158,92,0.03)",
  successDark: "#007a63",
  dangerBorder: "rgba(244,63,94,0.25)",
  premium: "#8B5CF6",

  // Overlays, and text/shapes on the colored header gradient
  onPrimaryDim: "rgba(255,255,255,0.70)",
  onPrimaryFaint: "rgba(255,255,255,0.07)",
  skeleton: "rgba(120,110,100,0.12)",
  transparent: "transparent",

  // Text — dark green-tinted for warm harmony (WCAG AA+)
  text: "#1A2E23",          // Dark green-black — 14.2:1 on #FAF6F1 ✓
  textSub: "#5F6B64",       // Muted green-gray — 5.1:1 on #FAF6F1 ✓
  textMuted: "#9CA3AF",     // Gray-400 decorative

  // Group A additions: translucent white for text/shapes on gradients and colored fills
  onPrimaryAlpha: {
    a05: "rgba(255,255,255,0.05)", a07: "rgba(255,255,255,0.07)", a12: "rgba(255,255,255,0.12)",
    a14: "rgba(255,255,255,0.14)", a15: "rgba(255,255,255,0.15)", a18: "rgba(255,255,255,0.18)",
    a20: "rgba(255,255,255,0.20)", a25: "rgba(255,255,255,0.25)", a50: "rgba(255,255,255,0.5)",
    a60: "rgba(255,255,255,0.6)", a65: "rgba(255,255,255,0.65)", a70: "rgba(255,255,255,0.7)",
    a75: "rgba(255,255,255,0.75)", a80: "rgba(255,255,255,0.80)", a85: "rgba(255,255,255,0.85)",
    a90: "rgba(255,255,255,0.9)",
  },
  scrim: "rgba(0,0,0,0.4)",        // Modal backdrop
  scrimLight: "rgba(0,0,0,0.35)",
  scrimHeavy: "rgba(0,0,0,0.45)",
  successSoft: "#ECFDF5",
  successBorder: "rgba(0,200,150,0.25)",
  warningSoft: "#FFFBEB",
  warningMid: "rgba(245,158,11,0.15)",
  warningBorder: "rgba(245,158,11,0.20)",
  info: "#0EA5E9",
  infoDim: "rgba(14,165,233,0.10)",
  accent: "#06B6D4",          // Cyan accent (transactions tile)
  accentSoft: "#ECFEFF",
  dangerOnHero: "#FFCDD2",    // Negative figures on the green hero gradient

  // Credit card palette — vibrant friendly gradients
  cards: [
    ["#1A9E5C", "#15803D"],  // Green (brand)
    ["#06B6D4", "#0891B2"],  // Cyan
    ["#F43F5E", "#E11D48"],  // Rose
    ["#F59E0B", "#D97706"],  // Amber
    ["#3B82F6", "#2563EB"],  // Blue
    ["#8B5CF6", "#7C3AED"],  // Violet
  ] as [string, string][],
};

/** Gradient stops. */
export const gradients = {
  hero: ["#34D399", "#1A9E5C", "#15803D"] as [string, string, string],
  heroSoft: ["#34D399", "#1A9E5C"] as [string, string],
  premium: ["#8B5CF6", "#6D28D9"] as [string, string],
};

import { Platform } from "react-native";

export const shadow = {
  sm: Platform.select({
    ios: { shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.03, shadowRadius: 2 },
    android: { elevation: 0 },
  })!,
  md: Platform.select({
    ios: { shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 4 },
    android: { elevation: 0 },
  })!,
  card: Platform.select({
    ios: { shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.04, shadowRadius: 3 },
    android: { elevation: 0 },
  })!,
  glow: (_color: string) => Platform.select({
    ios: { shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 4 },
    android: { elevation: 0 },
  })!,
};
