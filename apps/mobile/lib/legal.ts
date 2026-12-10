import * as WebBrowser from "expo-web-browser";

/**
 * The legal pages live on the website. Apple (5.1.1, 3.1.2) and Google Play
 * want them reachable inside the app, so they open in the in-app browser.
 * Always the live site, not EXPO_PUBLIC_API_URL: a dev build points that at a
 * local server.
 */
const SITE = "https://fixpenses.com";

export const LEGAL_URLS = {
  privacy: `${SITE}/privacy`,
  terms: `${SITE}/terms`,
} as const;

export type LegalPage = keyof typeof LEGAL_URLS;

export function openLegal(page: LegalPage): void {
  WebBrowser.openBrowserAsync(LEGAL_URLS[page]).catch(() => {});
}
