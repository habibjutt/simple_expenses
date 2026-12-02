import type { Metadata } from "next";
import LandingFooter from "@/components/LandingFooter";
import LandingNav from "@/components/LandingNav";
import Hero, { TrustStrip } from "@/components/home/Hero";
import Features from "@/components/home/Features";
import HomePricing from "@/components/home/HomePricing";
import { AppShowcase, Faq, FinalCta, Privacy, Steps } from "@/components/home/Sections";
import { SITE_URL, SITE_NAME, DEFAULT_OG_IMAGE } from "@/lib/seo";
import JsonLd from "@/components/JsonLd";
import { softwareApplicationSchema } from "@/lib/structured-data";
import { faqPageSchema } from "@/lib/home-faq";

const HOME_TITLE = `Personal Finance Software for UAE Residents | ${SITE_NAME}`;
const HOME_DESCRIPTION =
  "Manage expenses, credit cards, budgets, bills and installments with personal finance management software built for UAE residents.";

export const metadata: Metadata = {
  title: {
    absolute: HOME_TITLE,
  },
  description: HOME_DESCRIPTION,
  keywords: [
    "personal finance management software UAE",
    "personal finance software UAE",
    "expense tracker UAE",
    "personal finance app UAE",
    "AED expense tracking",
    "credit card tracker UAE",
    "bank account manager UAE",
    "UAE financial app",
    "free expense tracker",
    "dirham spending tracker",
    "invoice management UAE",
    "Fixpenses",
  ],
  alternates: {
    canonical: SITE_URL,
  },
  openGraph: {
    images: [DEFAULT_OG_IMAGE],
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
    url: SITE_URL,
    type: "website",
  },
  twitter: {
    images: [DEFAULT_OG_IMAGE],
    card: "summary_large_image",
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
  },
};

export default function LandingPage() {
  return (
    <div className="hp-focus min-h-screen bg-hp-page text-hp-ink">
      <LandingNav announcement />
      <JsonLd data={softwareApplicationSchema()} />
      <JsonLd data={faqPageSchema()} />
      <main id="main">
        <Hero />
        <TrustStrip />
        <Features />
        <Privacy />
        <AppShowcase />
        <Steps />
        <HomePricing />
        <Faq />
        <FinalCta />
      </main>
      <LandingFooter />
    </div>
  );
}
