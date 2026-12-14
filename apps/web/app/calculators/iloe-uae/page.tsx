import type { Metadata } from "next";
import Link from "next/link";
import LandingNav from "@/components/LandingNav";
import LandingFooter from "@/components/LandingFooter";
import JsonLd from "@/components/JsonLd";
import CalculatorHeader from "@/components/calculators/CalculatorHeader";
import RelatedCalculators from "@/components/calculators/RelatedCalculators";
import IloeCalculator from "@/components/calculators/IloeCalculator";
import { ILOE_CALCULATOR_PATH } from "@/lib/calculators/iloe";
import { FINAL_SETTLEMENT_CALCULATOR_PATH } from "@/lib/calculators/final-settlement";
import { GRATUITY_CALCULATOR_PATH } from "@/lib/calculators/gratuity";
import { CALCULATORS_HUB_PATH } from "@/lib/calculators/registry";
import { SITE_URL, SITE_NAME } from "@/lib/seo";
import { breadcrumbSchema, ORGANIZATION_ID } from "@/lib/structured-data";

/** Update whenever the rules on this page are re-checked. */
const RULES_CHECKED = "11 December 2026";

const IMAGE = {
  url: "/images/calculators/iloe-uae.jpg",
  width: 1200,
  height: 630,
  alt: "ILOE calculator UAE: unemployment insurance premium and payout",
};

const PAGE_URL = `${SITE_URL}${ILOE_CALCULATOR_PATH}`;
const TITLE = "ILOE Calculator UAE: Unemployment Insurance Payout";
const DESCRIPTION =
  "Free UAE unemployment insurance (ILOE) calculator. See your premium, your monthly payout at 60% of basic salary, the caps, and whether you'd qualify to claim.";

const ILOE_URL =
  "https://u.ae/en/information-and-services/jobs/Workplace-regulations/insurance/unemployment-insurance-scheme";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: PAGE_URL },
  openGraph: { title: `${TITLE} | ${SITE_NAME}`, description: DESCRIPTION, url: PAGE_URL, images: [IMAGE] },
  twitter: { card: "summary_large_image", title: `${TITLE} | ${SITE_NAME}`, description: DESCRIPTION, images: [IMAGE] },
};

const EXAMPLES = [
  {
    title: "Basic salary AED 10,000",
    steps: ["First category: premium up to AED 5 a month", "60% of 10,000 = AED 6,000 a month, under the AED 10,000 cap"],
    total: "AED 6,000 a month, AED 18,000 over 3 months",
  },
  {
    title: "Basic salary AED 25,000",
    steps: ["Second category: premium up to AED 10 a month", "60% of 25,000 = AED 15,000 a month, under the AED 20,000 cap"],
    total: "AED 15,000 a month, AED 45,000 over 3 months",
  },
  {
    title: "Basic salary AED 40,000",
    steps: ["Second category", "60% of 40,000 = AED 24,000, above the cap"],
    total: "AED 20,000 a month, AED 60,000 over 3 months",
  },
];

const FAQ = [
  {
    q: "How much does ILOE pay?",
    a: "60% of your basic salary for up to 3 months, capped at AED 10,000 a month if your basic salary is AED 16,000 or less, and AED 20,000 a month if it's more.",
  },
  {
    q: "How much is the ILOE premium?",
    a: "Up to AED 5 a month if your basic salary is AED 16,000 or less, and up to AED 10 a month if it's more. You can pay through the ILOE website or app, Tasheel and Tawjeeh centres, kiosks, exchange houses, some bank apps, du and Etisalat SMS, and BOTIM.",
  },
  {
    q: "Who can claim?",
    a: "Someone who has been subscribed for at least 12 continuous months, has paid every premium, lost their job for a reason other than resignation, wasn't dismissed for disciplinary reasons, has no open work absence complaint, and is in the UAE. The claim must be made within 30 days of the job ending.",
  },
  {
    q: "Can I claim ILOE if I resign?",
    a: "No. The scheme only pays when the job ends for reasons other than resignation, such as termination or redundancy.",
  },
  {
    q: "Who doesn't need to subscribe?",
    a: "Investors who own the company they work for, domestic workers, people on temporary contracts, under-18s, and retirees who receive a pension and have taken a new job.",
  },
  {
    q: "What is the fine for not subscribing?",
    a: "AED 400 for not subscribing, and AED 400 for not paying the premiums.",
  },
  {
    q: "What happens if I find a new job?",
    a: "The payments stop once you start the new job.",
  },
];

export default function IloeCalculatorPage() {
  const webApp = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    "@id": `${PAGE_URL}#calculator`,
    name: "UAE ILOE Calculator",
    url: PAGE_URL,
    description: DESCRIPTION,
    applicationCategory: "FinanceApplication",
    operatingSystem: "Any",
    browserRequirements: "Requires JavaScript",
    isAccessibleForFree: true,
    inLanguage: "en-AE",
    image: `${SITE_URL}${IMAGE.url}`,
    offers: { "@type": "Offer", price: "0", priceCurrency: "AED" },
    publisher: { "@id": ORGANIZATION_ID },
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <LandingNav />
      <main id="main" className="flex-1">
        <CalculatorHeader crumb="ILOE" title="UAE ILOE Calculator" image={IMAGE.url} imageAlt={IMAGE.alt}>
          The UAE unemployment insurance scheme (Involuntary Loss of Employment, ILOE) pays 60% of your basic salary for
          up to 3 months if you lose your job, capped at AED 10,000 or AED 20,000 a month. Enter your basic salary to see
          your premium, your payout and whether you&apos;d qualify.
        </CalculatorHeader>

        <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
          <IloeCalculator />

          <div className="blog-content mx-auto mt-14 max-w-3xl text-foreground">
            <h2>ILOE premiums and payouts</h2>
            <table>
              <thead>
                <tr>
                  <th></th>
                  <th>First category</th>
                  <th>Second category</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Basic salary</td>
                  <td>AED 16,000 or less</td>
                  <td>More than AED 16,000</td>
                </tr>
                <tr>
                  <td>Premium</td>
                  <td>Up to AED 5 a month</td>
                  <td>Up to AED 10 a month</td>
                </tr>
                <tr>
                  <td>Payout</td>
                  <td>60% of basic, max AED 10,000 a month</td>
                  <td>60% of basic, max AED 20,000 a month</td>
                </tr>
                <tr>
                  <td>For how long</td>
                  <td>Up to 3 months</td>
                  <td>Up to 3 months</td>
                </tr>
              </tbody>
            </table>
            <p>
              The official portal describes the first category as a basic salary &quot;less than&quot; AED 16,000 and the
              second as &quot;more than&quot; AED 16,000. This calculator puts exactly AED 16,000 in the first category.
            </p>

            <h2>Worked examples</h2>
            {EXAMPLES.map((ex) => (
              <div key={ex.title}>
                <h3>{ex.title}</h3>
                <ul>
                  {ex.steps.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                  <li>
                    Payout: <strong>{ex.total}</strong>
                  </li>
                </ul>
              </div>
            ))}

            <h2>Questions about ILOE</h2>
            {FAQ.map(({ q, a }) => (
              <div key={q}>
                <h3>{q}</h3>
                <p>{a}</p>
              </div>
            ))}

            <h2>Plan for a gap between jobs</h2>
            <p>
              ILOE covers up to 3 months. See what else you&apos;d receive when a job ends with the{" "}
              <Link href={FINAL_SETTLEMENT_CALCULATOR_PATH}>final settlement calculator</Link> and the{" "}
              <Link href={GRATUITY_CALCULATOR_PATH}>gratuity calculator</Link>, and read how to build an{" "}
              <Link href="/blog/emergency-fund-uae">emergency fund in the UAE</Link>.
            </p>

            <h2>Sources</h2>
            <ul>
              <li>
                <a href={ILOE_URL} target="_blank" rel="noopener noreferrer">
                  UAE Government portal: insurance against job loss
                </a>
              </li>
            </ul>
            <p className="text-sm text-muted-foreground">
              Rules last checked {RULES_CHECKED}. This calculator gives an estimate for general information. The insurer
              decides each claim and confirms the amount.
            </p>
          </div>
        </div>
        <RelatedCalculators current={ILOE_CALCULATOR_PATH} />
      </main>
      <LandingFooter />
      <JsonLd
        data={[
          webApp,
          breadcrumbSchema([
            ["Calculators", CALCULATORS_HUB_PATH],
            ["ILOE calculator", ILOE_CALCULATOR_PATH],
          ]),
        ]}
      />
    </div>
  );
}
