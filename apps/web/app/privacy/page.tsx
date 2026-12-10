import type { Metadata } from "next";
import Link from "next/link";
import LandingFooter from "@/components/LandingFooter";
import LandingNav from "@/components/LandingNav";
import { Button } from "@/components/ui/button";
import { SITE_URL, DEFAULT_OG_IMAGE } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "Fixpenses Privacy Policy — how we collect, use, and protect your data on the website and in the mobile apps, in line with UAE PDPL.",
  keywords: [
    "Fixpenses privacy policy",
    "UAE PDPL compliance",
    "expense app data privacy",
    "finance app privacy UAE",
  ],
  alternates: {
    canonical: `${SITE_URL}/privacy`,
  },
  openGraph: {
    images: [DEFAULT_OG_IMAGE],
    title: "Privacy Policy | Fixpenses",
    description: "How Fixpenses collects, uses, and protects your data.",
    url: `${SITE_URL}/privacy`,
  },
};

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-bold text-foreground">{title}</h2>
      <div className="text-sm text-muted-foreground space-y-3 leading-relaxed">
        {children}
      </div>
    </section>
  );
}

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Nav */}
      <LandingNav />

      <main className="flex-1">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14 sm:py-20">
          <div className="mb-10 space-y-3">
            <div className="inline-flex items-center gap-2 bg-primary/10 text-primary px-3 py-1 rounded-full text-xs font-semibold border border-primary/20">
              Legal
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
              Privacy Policy
            </h1>
            <p className="text-sm text-muted-foreground">
              Last updated:{" "}
              <strong className="text-foreground">10 December 2026</strong>
            </p>
            <p className="text-muted-foreground leading-relaxed">
              Fixpenses (&quot;we&quot;, &quot;our&quot;, or &quot;the
              Service&quot;) is committed to protecting your personal data. This
              Privacy Policy explains how we collect, use, store, share and
              protect information on our website and mobile apps, in accordance with the{" "}
              <strong className="text-foreground">
                UAE Federal Decree-Law No. 45 of 2021 on Personal Data
                Protection (PDPL)
              </strong>{" "}
              and other applicable regulations.
            </p>
          </div>

          <div className="space-y-10 border-t border-border pt-10">
            <Section title="1. Information We Collect">
              <p>
                This policy covers the Fixpenses website and the Fixpenses
                mobile apps for iOS and Android. We collect only what we need to
                provide the Service:
              </p>
              <ul className="list-disc pl-5 space-y-1">
                <li>
                  <strong className="text-foreground">Account data:</strong>{" "}
                  Your name and email address, plus a hashed password if you
                  sign up with email. If you sign in with Google or Apple, we
                  receive your sign-in identifier from them. Apple may give us a
                  private relay email address instead of your real one.
                </li>
                <li>
                  <strong className="text-foreground">
                    Financial data you enter:
                  </strong>{" "}
                  Bank accounts (name and balance), credit cards (name, limit,
                  billing day and due day), transactions, categories,
                  budgets and spending limits, savings goals, and recurring
                  transactions. Everything is entered by you manually.
                </li>
                <li>
                  <strong className="text-foreground">Preferences:</strong> Your
                  currency and onboarding choices.
                </li>
                <li>
                  <strong className="text-foreground">
                    Subscription data:
                  </strong>{" "}
                  Your subscription status and purchase records (for example,
                  which plan you have and when it renews).
                </li>
                <li>
                  <strong className="text-foreground">Session data:</strong> IP
                  address, device or user agent, and session tokens, used to
                  keep you signed in and to protect your account.
                </li>
                <li>
                  <strong className="text-foreground">Security logs:</strong>{" "}
                  Records of important account actions (for example sign-ins,
                  password changes and deletions) kept for security and abuse
                  prevention.
                </li>
                <li>
                  <strong className="text-foreground">
                    Website analytics:
                  </strong>{" "}
                  The website (not the mobile apps) uses Google Analytics to
                  understand how pages are used.
                </li>
              </ul>
              <p>
                We do <strong className="text-foreground">not</strong> collect
                card numbers, CVVs, PINs or bank logins, and we do not connect
                to your bank. We do not collect your location, contacts, photos
                or advertising ID. The mobile apps contain no ads and no
                analytics or tracking SDKs.
              </p>
            </Section>

            <Section title="2. How We Use Your Data">
              <ul className="list-disc pl-5 space-y-1">
                <li>
                  Provide, operate and maintain the Fixpenses Service, including
                  your dashboard, reports and plan limits.
                </li>
                <li>
                  Authenticate you and keep your account secure.
                </li>
                <li>
                  Send service emails: email verification, password resets, bill
                  reminders and trial reminders.
                </li>
                <li>
                  Manage subscriptions and confirm which plan you are on.
                </li>
                <li>Investigate abuse and comply with legal obligations.</li>
                <li>
                  Understand website usage in aggregate (website only).
                </li>
              </ul>
              <p>
                We do <strong className="text-foreground">not</strong> sell your
                data, and we do not use it for advertising.
              </p>
            </Section>

            <Section title="3. Who We Share Data With">
              <p>
                We share data only with service providers (processors) that help
                us run Fixpenses, and only what each one needs:
              </p>
              <ul className="list-disc pl-5 space-y-1">
                <li>
                  <strong className="text-foreground">Vercel:</strong> hosting
                  for the website and API, and a managed PostgreSQL database
                  provider that stores your data.
                </li>
                <li>
                  <strong className="text-foreground">Resend:</strong>{" "}
                  transactional email (verification, password reset, bill and
                  trial reminders).
                </li>
                <li>
                  <strong className="text-foreground">Stripe:</strong>{" "}
                  payment processing for subscriptions bought on the website.
                </li>
                <li>
                  <strong className="text-foreground">
                    Apple App Store and Google Play:
                  </strong>{" "}
                  payment processing for subscriptions bought in the mobile
                  apps. They process the payment under their own terms and
                  privacy policies.
                </li>
                <li>
                  <strong className="text-foreground">RevenueCat:</strong>{" "}
                  manages in-app subscriptions. It receives your Fixpenses
                  account ID, purchase receipts and basic device and platform
                  information.
                </li>
                <li>
                  <strong className="text-foreground">Google and Apple:</strong>{" "}
                  only if you choose to sign in with them.
                </li>
                <li>
                  <strong className="text-foreground">Google Analytics:</strong>{" "}
                  website only, not in the mobile apps.
                </li>
              </ul>
              <p>
                We may also disclose data when required by law, court order or a
                government authority, or in a merger or acquisition (with notice
                to you).
              </p>
            </Section>

            <Section title="4. Data Storage and Security">
              <p>
                Your data is stored with our hosting and database providers. We
                protect it with:
              </p>
              <ul className="list-disc pl-5 space-y-1">
                <li>Encryption in transit (HTTPS/TLS).</li>
                <li>Hashed passwords; we never store your password in plain text.</li>
                <li>
                  Access controls so only authorised personnel can reach
                  production data.
                </li>
                <li>Automatic backups kept for up to 30 days.</li>
              </ul>
              <p>
                No system is perfectly secure, but we work to protect your
                information and will notify you of breaches as required by law.
              </p>
            </Section>

            <Section title="5. Your Rights Under UAE PDPL">
              <p>
                Under the UAE Personal Data Protection Law, you have the right
                to:
              </p>
              <ul className="list-disc pl-5 space-y-1">
                <li>
                  <strong className="text-foreground">Access</strong> your
                  personal data held by us.
                </li>
                <li>
                  <strong className="text-foreground">Correct</strong>{" "}
                  inaccurate data.
                </li>
                <li>
                  <strong className="text-foreground">Delete</strong> your
                  account and all associated data.
                </li>
                <li>
                  <strong className="text-foreground">Port</strong> your data in
                  a machine-readable format.
                </li>
                <li>
                  <strong className="text-foreground">Object</strong> to certain
                  processing activities.
                </li>
              </ul>
              <p>
                To exercise these rights, contact us at{" "}
                <a
                  href="mailto:privacy@fixpenses.com"
                  className="text-primary hover:underline"
                >
                  privacy@fixpenses.com
                </a>
                . We will respond within 15 business days.
              </p>
            </Section>

            <Section title="6. Cookies and Similar Technologies">
              <p>
                The website uses cookies for sign-in sessions and security. The
                website also uses Google Analytics cookies to measure usage. You
                can disable cookies in your browser, but you may not be able to
                sign in. The mobile apps do not use advertising or tracking
                technologies; they store your session token securely on your
                device.
              </p>
            </Section>

            <Section title="7. Data Retention and Deletion">
              <p>
                We keep your data while your account is active. You can delete
                your account at any time:
              </p>
              <ul className="list-disc pl-5 space-y-1">
                <li>
                  In the mobile app: Settings → Delete Account.
                </li>
                <li>
                  On the website: sign in, then Settings → Delete account.
                </li>
                <li>
                  By email to{" "}
                  <a
                    href="mailto:privacy@fixpenses.com"
                    className="text-primary hover:underline"
                  >
                    privacy@fixpenses.com
                  </a>
                  .
                </li>
              </ul>
              <p>
                Deletion removes your account and all your data from our live
                database immediately. Backups are kept for up to{" "}
                <strong className="text-foreground">30 days</strong> and then
                expire. Records we must keep for tax or legal reasons (such as
                Stripe invoices) remain with Stripe. Deleting your account does
                not cancel an App Store or Google Play subscription; cancel it in
                the store. See{" "}
                <Link
                  href="/delete-account"
                  className="text-primary hover:underline"
                >
                  how to delete your account
                </Link>{" "}
                for full details.
              </p>
            </Section>

            <Section title="8. Children's Privacy">
              <p>
                Fixpenses is not directed to individuals under 18 years of
                age, and in no case to children under 13. We do not knowingly
                collect data from minors. If we become aware that a minor has
                provided personal data, we will delete it promptly.
              </p>
            </Section>

            <Section title="9. Changes to This Policy">
              <p>
                We may update this Privacy Policy periodically. We will notify
                you by email or through an in-app notice at least 14 days
                before material changes take effect. Your continued use of the
                Service after changes constitutes acceptance.
              </p>
            </Section>

            <Section title="10. Contact">
              <p>For privacy questions or to exercise your rights:</p>
              <ul className="list-disc pl-5 space-y-1">
                <li>
                  Email:{" "}
                  <a
                    href="mailto:privacy@fixpenses.com"
                    className="text-primary hover:underline"
                  >
                    privacy@fixpenses.com
                  </a>
                </li>
                <li>Address: Dubai Internet City, Dubai, UAE</li>
              </ul>
            </Section>
          </div>

          <div className="mt-12 pt-8 border-t border-border flex flex-wrap gap-4">
            <Link href="/terms">
              <Button variant="outline" size="sm">
                View Terms of Service →
              </Button>
            </Link>
            <Link href="/delete-account">
              <Button variant="outline" size="sm">
                Delete your account
              </Button>
            </Link>
            <Link href="/contact">
              <Button variant="outline" size="sm">
                Contact us
              </Button>
            </Link>
          </div>
        </div>
      </main>

      <LandingFooter />
    </div>
  );
}
