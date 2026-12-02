/**
 * Mobile app launch state for the marketing site.
 *
 * Change `LAUNCH_STATE` (and the store URLs once they are confirmed) and the
 * announcement bar, hero badge, app section, FAQ and final CTA all follow.
 * Each state has its own `announcementId`, so a visitor who dismissed the
 * "coming soon" banner sees the next announcement when the state changes.
 */

export type LaunchState = "coming-soon" | "ios-only" | "android-only" | "live";

export const LAUNCH_STATE: LaunchState = "coming-soon";

/** Official store URLs. Leave empty until confirmed: text labels are used instead of badges. */
export const IOS_URL = "";
export const ANDROID_URL = "";

export type LaunchAction = { label: string; href: string; external?: boolean };

type LaunchCopy = {
  /** Announcement bar message */
  message: string;
  /** Announcement bar links */
  actions: LaunchAction[];
  /** Hero badge text */
  badge: string;
  /** Eyebrow above the app section heading */
  appEyebrow: string;
  /** Paragraph in the app section */
  appBody: string;
  /** Link under the app section paragraph */
  appAction: LaunchAction;
  /** FAQ: "Is there a mobile app?" */
  faqApp: string;
  /** FAQ: "Will my web account work in the app?" */
  faqAccount: string;
  /** FAQ: "Can I pay for Fixpenses in the app?" */
  faqPay: string;
  /** Sentence under the final CTA heading */
  finalCta: string;
};

const WEB_SIGNUP: LaunchAction = { label: "Use it on the web today", href: "/signup" };
const ios: LaunchAction = { label: "Download for iPhone", href: IOS_URL || "/signup", external: !!IOS_URL };
const android: LaunchAction = { label: "Download for Android", href: ANDROID_URL || "/signup", external: !!ANDROID_URL };

const COPY: Record<LaunchState, LaunchCopy> = {
  "coming-soon": {
    message: "iPhone & Android coming soon.",
    actions: [WEB_SIGNUP],
    badge: "iPhone & Android coming soon · Web app available now",
    appEyebrow: "iPhone & Android coming soon",
    appBody:
      "Use the web app today. When the mobile app launches, sign in with the same account to see the same cards, bills and balances.",
    appAction: WEB_SIGNUP,
    faqApp:
      "Fixpenses for iPhone and Android is coming soon. You can create a free account and use it on the web today.",
    faqAccount:
      "Yes. When the app launches, sign in to the same Fixpenses account to use the same data.",
    faqPay:
      "Once the apps launch, you can upgrade to Pro through the App Store or Google Play. Premium is available on the web.",
    finalCta: "Start on the web today. iPhone and Android are coming soon.",
  },
  "ios-only": {
    message: "Now on iPhone. Android coming soon.",
    actions: [ios],
    badge: "iPhone live · Android coming soon · Web app available now",
    appEyebrow: "Now on iPhone",
    appBody:
      "Sign in with the same account to see the same cards, bills and balances on your iPhone. Android is coming soon.",
    appAction: ios,
    faqApp:
      "Yes. Fixpenses is on iPhone, and Android is coming soon. You can also use it on the web.",
    faqAccount:
      "Yes. Sign in to the same Fixpenses account on the web and on iPhone to use the same data.",
    faqPay:
      "On iPhone you can upgrade to Pro through the App Store. Premium is available on the web.",
    finalCta: "Use it on the web or iPhone today. Android is coming soon.",
  },
  "android-only": {
    message: "Now on Android. iPhone coming soon.",
    actions: [android],
    badge: "Android live · iPhone coming soon · Web app available now",
    appEyebrow: "Now on Android",
    appBody:
      "Sign in with the same account to see the same cards, bills and balances on your Android phone. iPhone is coming soon.",
    appAction: android,
    faqApp:
      "Yes. Fixpenses is on Android, and iPhone is coming soon. You can also use it on the web.",
    faqAccount:
      "Yes. Sign in to the same Fixpenses account on the web and on Android to use the same data.",
    faqPay:
      "On Android you can upgrade to Pro through Google Play. Premium is available on the web.",
    finalCta: "Use it on the web or Android today. iPhone is coming soon.",
  },
  live: {
    message: "The Fixpenses app is here.",
    actions: [ios, { ...android, label: "Android" }],
    badge: "Available on iPhone & Android",
    appEyebrow: "iPhone & Android",
    appBody:
      "Sign in with the same account to see the same cards, bills and balances on the web and in the app.",
    appAction: ios,
    faqApp: "Yes. Fixpenses is available on iPhone and Android, and on the web.",
    faqAccount:
      "Yes. Sign in to the same Fixpenses account on the web and in the app to use the same data.",
    faqPay:
      "In the app you can upgrade to Pro through the App Store or Google Play. Premium is available on the web.",
    finalCta: "Use Fixpenses on the web, iPhone and Android.",
  },
};

export const launch = {
  state: LAUNCH_STATE,
  /** Stable per availability state; dismissal is stored against it. */
  announcementId: `app-launch-${LAUNCH_STATE}`,
  iosUrl: IOS_URL,
  androidUrl: ANDROID_URL,
  ...COPY[LAUNCH_STATE],
};
