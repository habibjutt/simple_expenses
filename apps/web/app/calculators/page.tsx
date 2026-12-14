import type { Metadata } from "next";
import Link from "next/link";
import LandingNav from "@/components/LandingNav";
import LandingFooter from "@/components/LandingFooter";
import JsonLd from "@/components/JsonLd";
import CalculatorCard from "@/components/calculators/CalculatorCard";
import { CALCULATORS, CALCULATORS_HUB_PATH } from "@/lib/calculators/registry";
import { SITE_URL, SITE_NAME, DEFAULT_OG_IMAGE } from "@/lib/seo";
import { breadcrumbSchema } from "@/lib/structured-data";

const PAGE_URL = `${SITE_URL}${CALCULATORS_HUB_PATH}`;
const TITLE = "Free UAE Money Calculators";
const DESCRIPTION =
  "Free calculators for life in the UAE: gratuity, final settlement, leave salary, overtime, unemployment insurance, zakat, loans and DBR, installment plans, VAT and the maximum Dubai rent increase allowed at renewal.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: PAGE_URL },
  openGraph: {
    title: `${TITLE} | ${SITE_NAME}`,
    description: DESCRIPTION,
    url: PAGE_URL,
    images: [DEFAULT_OG_IMAGE],
  },
};

export default function CalculatorsPage() {
  const itemList = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: TITLE,
    itemListElement: CALCULATORS.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.name,
      url: `${SITE_URL}${c.path}`,
    })),
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <LandingNav />
      <main id="main" className="flex-1">
        <header className="border-b border-[#1a9e5c]/15 bg-[#eaf7f0] dark:bg-[#0c2418]">
          <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
            <nav aria-label="Breadcrumb" className="mb-4 text-sm text-muted-foreground">
              <Link href="/" className="hover:text-[#1a9e5c]">Home</Link>
              <span aria-hidden> / </span>
              <span className="text-foreground">Calculators</span>
            </nav>
            <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">UAE Money Calculators</h1>
            <p className="mt-4 max-w-3xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Free tools for the money questions UAE residents ask most. Each one shows its working and links to the
              official source, so you can check the result.
            </p>
          </div>
        </header>

        <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {CALCULATORS.map((c) => (
              <li key={c.path}>
                <CalculatorCard calculator={c} heading="h2" />
              </li>
            ))}
          </ul>
        </div>
      </main>
      <LandingFooter />
      <JsonLd data={[itemList, breadcrumbSchema([["Calculators", CALCULATORS_HUB_PATH]])]} />
    </div>
  );
}
