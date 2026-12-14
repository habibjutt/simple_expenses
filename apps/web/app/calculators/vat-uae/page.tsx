import type { Metadata } from "next";
import Link from "next/link";
import LandingNav from "@/components/LandingNav";
import LandingFooter from "@/components/LandingFooter";
import JsonLd from "@/components/JsonLd";
import CalculatorHeader from "@/components/calculators/CalculatorHeader";
import RelatedCalculators from "@/components/calculators/RelatedCalculators";
import VatCalculator from "@/components/calculators/VatCalculator";
import { VAT_CALCULATOR_PATH } from "@/lib/calculators/vat";
import { CALCULATORS_HUB_PATH } from "@/lib/calculators/registry";
import { SITE_URL, SITE_NAME } from "@/lib/seo";
import { breadcrumbSchema, ORGANIZATION_ID } from "@/lib/structured-data";

/** Update whenever the rules on this page are re-checked. */
const RULES_CHECKED = "11 December 2026";

const IMAGE = {
  url: "/images/calculators/vat-uae.jpg",
  width: 1200,
  height: 630,
  alt: "UAE VAT calculator: add or remove 5% VAT",
};

const PAGE_URL = `${SITE_URL}${VAT_CALCULATOR_PATH}`;
const TITLE = "VAT Calculator UAE: Add or Remove 5% VAT";
const DESCRIPTION =
  "Free UAE VAT calculator. Add 5% VAT to a price or work out the VAT inside a price that already includes it, with the formula and examples.";

const UAE_VAT_URL = "https://u.ae/en/information-and-services/finance-and-investment/taxation/vat/valueaddedtaxvat";
const FTA_GUIDE_URL = "https://assets.u.ae/api/public/content/83fd7b167a6c4d948c161a6c5307f316?v=bf3ffd55";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: PAGE_URL },
  openGraph: { title: `${TITLE} | ${SITE_NAME}`, description: DESCRIPTION, url: PAGE_URL, images: [IMAGE] },
  twitter: { card: "summary_large_image", title: `${TITLE} | ${SITE_NAME}`, description: DESCRIPTION, images: [IMAGE] },
};

const EXAMPLES = [
  { title: "Add VAT to AED 1,000", steps: ["VAT: 1,000 × 5% = AED 50", "Total: 1,000 + 50"], total: "AED 1,050" },
  {
    title: "Remove VAT from AED 1,050",
    steps: ["VAT: 1,050 × 5 ÷ 105 = AED 50", "Before VAT: 1,050 − 50"],
    total: "AED 1,000",
  },
  {
    title: "Remove VAT from AED 100",
    steps: ["VAT: 100 × 5 ÷ 105 = AED 4.76", "Before VAT: 100 − 4.76"],
    total: "AED 95.24",
  },
];

const FAQ = [
  {
    q: "What is the VAT rate in the UAE?",
    a: "5%. VAT was introduced in the UAE on 1 January 2018 at a standard rate of 5%.",
  },
  {
    q: "How do I calculate VAT from a total that includes VAT?",
    a: "Multiply the total by 5 and divide by 105. For AED 1,050, that's 1,050 × 5 ÷ 105 = AED 50 of VAT, so the price before VAT is AED 1,000. Taking 5% of the total gives the wrong answer (AED 52.50).",
  },
  {
    q: "How do I add VAT to a price?",
    a: "Multiply the price by 1.05. AED 2,400 becomes AED 2,520, of which AED 120 is VAT.",
  },
  {
    q: "What is zero-rated?",
    a: "Zero-rated supplies are taxable at 0%. Examples from the Federal Tax Authority include exports, international transport, the first sale or rent of a new residential building, certain investment precious metals, and certain healthcare and education services.",
  },
  {
    q: "What is exempt from VAT?",
    a: "Exempt supplies have no VAT, and the supplier can't reclaim VAT on related costs. Examples include certain financial services, residential buildings (other than those that are zero-rated), bare land and local passenger transport.",
  },
  {
    q: "When does a business have to register for VAT?",
    a: "When its taxable supplies (including zero-rated ones) go over AED 375,000 in 12 months, or are expected to in the next 30 days.",
  },
];

export default function VatCalculatorPage() {
  const webApp = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    "@id": `${PAGE_URL}#calculator`,
    name: "UAE VAT Calculator",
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
        <CalculatorHeader crumb="VAT" title="UAE VAT Calculator" image={IMAGE.url} imageAlt={IMAGE.alt}>
          The UAE charges VAT at 5%. To add it, multiply the price by 1.05. To find the VAT inside a price that already
          includes it, multiply by 5 and divide by 105. Enter an amount below to do either.
        </CalculatorHeader>

        <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
          <VatCalculator />

          <div className="blog-content mx-auto mt-14 max-w-3xl text-foreground">
            <h2>VAT formulas</h2>
            <table>
              <thead>
                <tr>
                  <th>You want</th>
                  <th>Formula</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>VAT on a price before VAT</td>
                  <td>Price × 0.05</td>
                </tr>
                <tr>
                  <td>Total including VAT</td>
                  <td>Price × 1.05</td>
                </tr>
                <tr>
                  <td>VAT inside a total</td>
                  <td>Total × 5 ÷ 105</td>
                </tr>
                <tr>
                  <td>Price before VAT from a total</td>
                  <td>Total ÷ 1.05</td>
                </tr>
              </tbody>
            </table>

            <h2>Worked examples</h2>
            {EXAMPLES.map((ex) => (
              <div key={ex.title}>
                <h3>{ex.title}</h3>
                <ul>
                  {ex.steps.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                  <li>
                    Answer: <strong>{ex.total}</strong>
                  </li>
                </ul>
              </div>
            ))}

            <h2>Questions about UAE VAT</h2>
            {FAQ.map(({ q, a }) => (
              <div key={q}>
                <h3>{q}</h3>
                <p>{a}</p>
              </div>
            ))}

            <h2>Keep VAT in your budget</h2>
            <p>
              5% adds up on large purchases and bills. Plan for it in a{" "}
              <Link href="/blog/how-to-create-a-monthly-budget-uae">monthly budget</Link>, or browse our other{" "}
              <Link href={CALCULATORS_HUB_PATH}>UAE money calculators</Link>.
            </p>

            <h2>Sources</h2>
            <ul>
              <li>
                <a href={UAE_VAT_URL} target="_blank" rel="noopener noreferrer">
                  UAE Government portal: value added tax
                </a>
              </li>
              <li>
                <a href={FTA_GUIDE_URL} target="_blank" rel="noopener noreferrer">
                  Federal Tax Authority: guidance on zero-rated and exempt supplies (PDF)
                </a>
              </li>
            </ul>
            <p className="text-sm text-muted-foreground">
              Rules last checked {RULES_CHECKED}. This calculator applies the 5% standard rate and is for general
              information, not tax advice. Businesses should follow Federal Tax Authority guidance.
            </p>
          </div>
        </div>
        <RelatedCalculators current={VAT_CALCULATOR_PATH} />
      </main>
      <LandingFooter />
      <JsonLd
        data={[
          webApp,
          breadcrumbSchema([
            ["Calculators", CALCULATORS_HUB_PATH],
            ["VAT calculator", VAT_CALCULATOR_PATH],
          ]),
        ]}
      />
    </div>
  );
}
