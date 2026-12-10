import type { Metadata } from "next";
import Link from "next/link";
import LandingFooter from "@/components/LandingFooter";
import LandingNav from "@/components/LandingNav";
import { Button } from "@/components/ui/button";
import { SITE_URL, DEFAULT_OG_IMAGE, OPERATOR_NAME } from "@/lib/seo";

const MAILTO =
  "mailto:privacy@fixpenses.com?subject=" +
  encodeURIComponent("Delete my Fixpenses account") +
  "&body=" +
  encodeURIComponent(
    "Please delete my Fixpenses account and all its data. I am sending this email from the address registered on the account.",
  );

export const metadata: Metadata = {
  title: "Delete your account — Fixpenses",
  description:
    "How to delete your Fixpenses account and data from the mobile app, the website, or by email, and what is kept.",
  alternates: {
    canonical: `${SITE_URL}/delete-account`,
  },
  openGraph: {
    images: [DEFAULT_OG_IMAGE],
    title: "Delete your account — Fixpenses",
    description:
      "How to delete your Fixpenses account and data, and what is kept.",
    url: `${SITE_URL}/delete-account`,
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

export default function DeleteAccountPage() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <LandingNav />

      <main className="flex-1">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14 sm:py-20">
          <div className="mb-10 space-y-3">
            <div className="inline-flex items-center gap-2 bg-primary/10 text-primary px-3 py-1 rounded-full text-xs font-semibold border border-primary/20">
              Account
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
              Delete your Fixpenses account
            </h1>
            <p className="text-muted-foreground leading-relaxed">
              This page explains how to delete your account and data for the
              Fixpenses app (iOS and Android) and website, operated by{" "}
              {OPERATOR_NAME}. You can delete your account yourself at any time;
              no login is needed to read this page.
            </p>
          </div>

          <div className="space-y-10 border-t border-border pt-10">
            <Section title="Delete in the mobile app">
              <ol className="list-decimal pl-5 space-y-1">
                <li>Open the Fixpenses app and sign in.</li>
                <li>Go to Settings.</li>
                <li>Tap Delete Account and confirm.</li>
              </ol>
            </Section>

            <Section title="Delete on the website">
              <ol className="list-decimal pl-5 space-y-1">
                <li>
                  <Link href="/login" className="text-primary hover:underline">
                    Sign in
                  </Link>{" "}
                  to Fixpenses.
                </li>
                <li>Go to Settings.</li>
                <li>Choose Delete account and confirm.</li>
              </ol>
            </Section>

            <Section title="Delete by email">
              <p>
                If you cannot sign in, email us at{" "}
                <a
                  href={MAILTO}
                  className="text-primary hover:underline"
                >
                  privacy@fixpenses.com
                </a>{" "}
                with the subject &quot;Delete my Fixpenses account&quot;. Please
                send it from the email address registered on the account so we
                can verify it is you.
              </p>
              <a href={MAILTO}>
                <Button size="sm">Email a deletion request</Button>
              </a>
            </Section>

            <Section title="What is deleted">
              <p>
                Deleting your account removes it and all your data from our live
                database immediately: your profile, bank accounts, credit cards,
                transactions, categories, budgets and spending limits, savings
                goals, recurring transactions, preferences, subscription
                records and sessions.
              </p>
            </Section>

            <Section title="What is kept, and for how long">
              <ul className="list-disc pl-5 space-y-1">
                <li>
                  Backups of our database are kept for up to 30 days and then
                  expire. Your data is not restored from them except to recover
                  from a system failure.
                </li>
                <li>
                  Records we must keep for tax or legal reasons, such as Stripe
                  invoices for website payments, remain with Stripe.
                </li>
              </ul>
              <p>
                See our{" "}
                <Link href="/privacy" className="text-primary hover:underline">
                  Privacy Policy
                </Link>{" "}
                for more.
              </p>
            </Section>

            <Section title="Important: cancel store subscriptions yourself">
              <p>
                Deleting your account does{" "}
                <strong className="text-foreground">not</strong> cancel a
                subscription bought through the Apple App Store or Google Play.
                Cancel it in the store, or you may keep being charged.
              </p>
              <ul className="list-disc pl-5 space-y-1">
                <li>
                  iPhone: Settings → Apple ID → Subscriptions, or{" "}
                  <a
                    href="https://apps.apple.com/account/subscriptions"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline"
                  >
                    apps.apple.com/account/subscriptions
                  </a>
                  .
                </li>
                <li>
                  Android: Google Play → Payments &amp; subscriptions →
                  Subscriptions, or{" "}
                  <a
                    href="https://play.google.com/store/account/subscriptions"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline"
                  >
                    play.google.com/store/account/subscriptions
                  </a>
                  .
                </li>
              </ul>
              <p>
                A subscription bought on the website (Stripe) is cancelled
                automatically when you delete your account.
              </p>
            </Section>
          </div>

          <div className="mt-12 pt-8 border-t border-border flex flex-wrap gap-4">
            <Link href="/privacy">
              <Button variant="outline" size="sm">
                View Privacy Policy →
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
