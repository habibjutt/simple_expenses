import type { Ionicons } from "@expo/vector-icons";

type IconName = keyof typeof Ionicons.glyphMap;

/**
 * Lucide icon names stored on categories (see apps/web/lib/category-data.ts)
 * mapped to the closest Ionicons glyph, grouped as the web picker groups them.
 */
export const CATEGORY_ICON_GROUPS: { label: string; icons: [string, IconName][] }[] = [
  {
    label: "Food & Drink",
    icons: [
      ["utensils", "restaurant-outline"],
      ["pizza", "pizza-outline"],
      ["coffee", "cafe-outline"],
      ["cake", "ice-cream-outline"],
      ["beer", "beer-outline"],
      ["wine", "wine-outline"],
      ["cookie", "nutrition-outline"],
      ["sandwich", "fast-food-outline"],
      ["ice-cream", "ice-cream-outline"],
      ["fish", "fish-outline"],
      ["soup", "restaurant-outline"],
      ["salad", "leaf-outline"],
    ],
  },
  {
    label: "Transport",
    icons: [
      ["car", "car-outline"],
      ["plane", "airplane-outline"],
      ["bus", "bus-outline"],
      ["train", "train-outline"],
      ["bike", "bicycle-outline"],
      ["ship", "boat-outline"],
      ["truck", "car-sport-outline"],
      ["fuel", "speedometer-outline"],
      ["gauge", "speedometer-outline"],
    ],
  },
  {
    label: "Shopping",
    icons: [
      ["shopping-cart", "cart-outline"],
      ["shopping-bag", "bag-outline"],
      ["store", "storefront-outline"],
      ["package", "cube-outline"],
      ["shirt", "shirt-outline"],
      ["gem", "diamond-outline"],
      ["watch", "watch-outline"],
      ["glasses", "glasses-outline"],
      ["tag", "pricetag-outline"],
      ["gift", "gift-outline"],
    ],
  },
  {
    label: "Health & Fitness",
    icons: [
      ["heart-pulse", "pulse-outline"],
      ["heart", "heart-outline"],
      ["pill", "medkit-outline"],
      ["activity", "pulse-outline"],
      ["thermometer", "thermometer-outline"],
      ["stethoscope", "medical-outline"],
      ["dumbbell", "barbell-outline"],
      ["baby", "happy-outline"],
    ],
  },
  {
    label: "Entertainment",
    icons: [
      ["tv", "tv-outline"],
      ["music", "musical-notes-outline"],
      ["headphones", "headset-outline"],
      ["camera", "camera-outline"],
      ["film", "film-outline"],
      ["gamepad-2", "game-controller-outline"],
      ["book-open", "book-outline"],
      ["ticket", "ticket-outline"],
      ["trophy", "trophy-outline"],
      ["party-popper", "balloon-outline"],
    ],
  },
  {
    label: "Home",
    icons: [
      ["home", "home-outline"],
      ["sofa", "tv-outline"],
      ["bed", "bed-outline"],
      ["lamp", "bulb-outline"],
      ["wrench", "construct-outline"],
      ["wifi", "wifi-outline"],
      ["hammer", "hammer-outline"],
      ["droplets", "water-outline"],
    ],
  },
  {
    label: "Finance",
    icons: [
      ["banknote", "cash-outline"],
      ["wallet", "wallet-outline"],
      ["credit-card", "card-outline"],
      ["piggy-bank", "save-outline"],
      ["dollar-sign", "logo-usd"],
      ["receipt", "receipt-outline"],
      ["trending-up", "trending-up-outline"],
      ["landmark", "business-outline"],
      ["coins", "cash-outline"],
      ["percent", "calculator-outline"],
    ],
  },
  {
    label: "Work",
    icons: [
      ["briefcase", "briefcase-outline"],
      ["laptop", "laptop-outline"],
      ["phone", "call-outline"],
      ["monitor", "desktop-outline"],
      ["server", "server-outline"],
      ["code-2", "code-slash-outline"],
      ["mail", "mail-outline"],
      ["printer", "print-outline"],
      ["pen", "create-outline"],
    ],
  },
  {
    label: "Personal",
    icons: [
      ["sparkles", "sparkles-outline"],
      ["scissors", "cut-outline"],
      ["star", "star-outline"],
      ["bell", "notifications-outline"],
      ["shield", "shield-outline"],
      ["lock", "lock-closed-outline"],
      ["key", "key-outline"],
      ["calendar", "calendar-outline"],
      ["clock", "time-outline"],
      ["user", "person-outline"],
    ],
  },
  {
    label: "Other",
    icons: [
      ["zap", "flash-outline"],
      ["users", "people-outline"],
      ["repeat", "repeat-outline"],
      ["arrow-left-right", "swap-horizontal-outline"],
      ["globe", "globe-outline"],
      ["map", "map-outline"],
      ["compass", "compass-outline"],
      ["leaf", "leaf-outline"],
      ["sun", "sunny-outline"],
      ["moon", "moon-outline"],
      ["cloud", "cloud-outline"],
      ["umbrella", "umbrella-outline"],
      ["graduation-cap", "school-outline"],
    ],
  },
];

const ICON_MAP: Record<string, IconName> = Object.fromEntries(
  CATEGORY_ICON_GROUPS.flatMap((g) => g.icons),
);

/** The Ionicons glyph for a stored category icon; unknown names show a tag. */
export function categoryIcon(name: string | null | undefined): IconName {
  return (name && ICON_MAP[name]) || "pricetag-outline";
}

/**
 * The colors the category picker offers (the web defaults' palette). User-pickable
 * data stored with each category, not UI theme, so they stay as literals.
 */
export const CATEGORY_COLORS = [
  "#f97316", "#ef4444", "#3b82f6", "#a855f7", "#22c55e", "#ec4899",
  "#06b6d4", "#84cc16", "#14b8a6", "#f59e0b", "#8b5cf6", "#64748b",
  "#0ea5e9", "#f43f5e", "#d946ef", "#10b981", "#dc2626", "#9ca3af",
  "#16a34a", "#2563eb",
];
