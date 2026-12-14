import type { Metadata } from "next";
import Link from "next/link";
import LandingNav from "@/components/LandingNav";
import LandingFooter from "@/components/LandingFooter";
import JsonLd from "@/components/JsonLd";
import CalculatorHeader from "@/components/calculators/CalculatorHeader";
import RelatedCalculators from "@/components/calculators/RelatedCalculators";
import DbrCalculator from "@/components/calculators/DbrCalculator";
import { DBR_CALCULATOR_PATH } from "@/lib/calculators/dbr";
import { LOAN_EMI_CALCULATOR_PATH } from "@/lib/calculators/loan-emi";
import { INSTALLMENT_COST_CALCULATOR_PATH } from "@/lib/calculators/installment-cost";
import { CALCULATORS_HUB_PATH } from "@/lib/calculators/registry";
import { SITE_URL, SITE_NAME } from "@/lib/seo";
import { breadcrumbSchema, ORGANIZATION_ID } from "@/lib/structured-data";

/** Update whenever the rules on this page are re-checked against the regulation. */
const RULES_CHECKED = "11 December 2026";

const IMAGE = {
  url: "/images/calculators/dbr-uae.jpg",
  width: 1200,
  height: 630,
  alt: "DBR calculator UAE: your debt burden ratio against the 50% limit",
};

const PAGE_URL = `${SITE_URL}${DBR_CALCULATOR_PATH}`;
const TITLE = "DBR Calculator UAE: Debt Burden Ratio and Loan Eligibility";
const DESCRIPTION =
  "Free UAE DBR calculator. Check your debt burden ratio against the Central Bank's 50% limit, see how card limits count and how much more you could borrow.";

const REGULATION_URL = "https://rulebook.centralbank.ae/en/entiresection/1793";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: PAGE_URL },
  openGraph: { title: `${TITLE} | ${SITE_NAME}`, description: DESCRIPTION, url: PAGE_URL, images: [IMAGE] },
  twitter: { card: "summary_large_image", title: `${TITLE} | ${SITE_NAME}`, description: DESCRIPTION, images: [IMAGE] },
};

const EXAMPLES = [
  {
    title: "Salary AED 20,000, car loan AED 3,000 a month, cards with AED 30,000 of limits",
    steps: [
      "Cards counted at 5% of the limit: 30,000 × 5% = AED 1,500",
      "Total counted: 3,000 + 1,500 = AED 4,500",
      "DBR: 4,500 ÷ 20,000 = 22.5%",
      "Room under 50%: 10,000 − 4,500 = AED 5,500 a month",
      "That repays about AED 234,192 over 48 months at 6%, below the 20 × salary limit of AED 400,000",
    ],
    total: "DBR 22.5%",
  },
  {
    title: "Same person with AED 9,000 of loan installments",
    steps: ["Total counted: 9,000 + 1,500 = AED 10,500", "DBR: 10,500 ÷ 20,000 = 52.5%"],
    total: "Over the 50% limit: no new loans until it comes down",
  },
];

const FAQ = [
  {
    q: "What is the maximum DBR in the UAE?",
    a: "50%. Central Bank Regulation 29/2011 says repayments on all loans and credit facilities together, including car loans, home loans, overdrafts and credit cards, must not go over 50% of your gross salary and other regular income.",
  },
  {
    q: "How do credit cards count towards DBR?",
    a: "The regulation counts card repayments but doesn't set a formula. Many UAE banks count a share of your total card limit, often 5% a month, even if you don't carry a balance. Lowering or closing unused cards can free up room.",
  },
  {
    q: "How much personal loan can I get in the UAE?",
    a: "At most 20 times your monthly salary or total income, repaid over at most 48 months, and only if the new installment keeps your DBR within 50%. The bank also checks your credit score and employer.",
  },
  {
    q: "What changes near retirement?",
    a: "If a loan's repayment period runs past retirement age, the bank must schedule it so repayments take no more than 30% of your income or pension from then on.",
  },
  {
    q: "Is DBR worked out on gross or net salary?",
    a: "Gross salary plus any regular income from a defined source, according to the regulation. Banks check income with your employer, so use the figure on your salary certificate.",
  },
  {
    q: "How can I lower my DBR?",
    a: "Pay off or consolidate a loan, reduce credit card limits you don't use, or add verifiable regular income.",
  },
];

export default function DbrCalculatorPage() {
  const webApp = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    "@id": `${PAGE_URL}#calculator`,
    name: "UAE DBR Calculator",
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
        <CalculatorHeader crumb="DBR" title="UAE DBR Calculator" image={IMAGE.url} imageAlt={IMAGE.alt}>
          Your debt burden ratio (DBR) is the share of your monthly income that goes on loan and card repayments. UAE
          Central Bank rules cap it at 50%. Enter your salary and what you already pay to see your DBR and roughly how
          much more you could borrow.
        </CalculatorHeader>

        <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
          <DbrCalculator />

          <div className="blog-content mx-auto mt-14 max-w-3xl text-foreground">
            <h2>How DBR is calculated</h2>
            <p>
              <strong>DBR = monthly debt payments ÷ monthly income × 100</strong>
            </p>
            <ul>
              <li>
                <strong>Debt payments:</strong> installments on personal, car and home loans, plus a monthly amount for
                each credit card, usually a share of the card limit.
              </li>
              <li>
                <strong>Income:</strong> gross salary plus regular income from a defined source.
              </li>
            </ul>
            <p>The Central Bank&apos;s rules for loans to individuals set these limits:</p>
            <table>
              <thead>
                <tr>
                  <th>Rule</th>
                  <th>Limit</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>All loan and card repayments together</td>
                  <td>50% of gross salary and regular income</td>
                </tr>
                <tr>
                  <td>Loans that run past retirement age</td>
                  <td>30% of income or pension</td>
                </tr>
                <tr>
                  <td>Personal loan size</td>
                  <td>20 × monthly salary or income</td>
                </tr>
                <tr>
                  <td>Personal loan term</td>
                  <td>48 months</td>
                </tr>
                <tr>
                  <td>Car loan</td>
                  <td>80% of the car&apos;s value, 60 months</td>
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
                    Result: <strong>{ex.total}</strong>
                  </li>
                </ul>
              </div>
            ))}

            <h2>Questions about DBR</h2>
            {FAQ.map(({ q, a }) => (
              <div key={q}>
                <h3>{q}</h3>
                <p>{a}</p>
              </div>
            ))}

            <h2>Related calculators</h2>
            <p>
              Work out the monthly payment on a new loan with the{" "}
              <Link href={LOAN_EMI_CALCULATOR_PATH}>UAE loan EMI calculator</Link>, and see what a Tabby, Tamara or bank
              0% plan really costs with the <Link href={INSTALLMENT_COST_CALCULATOR_PATH}>installment cost calculator</Link>.
            </p>

            <h2>Sources</h2>
            <ul>
              <li>
                <a href={REGULATION_URL} target="_blank" rel="noopener noreferrer">
                  Central Bank of the UAE: Regulation 29/2011 on bank loans and services for individual customers
                </a>
              </li>
            </ul>
            <p className="text-sm text-muted-foreground">
              Rules last checked {RULES_CHECKED}. This calculator gives an estimate for general information and is not
              financial advice. Each bank sets its own lending policy within the Central Bank&apos;s limits.
            </p>
          </div>
        </div>
        <RelatedCalculators current={DBR_CALCULATOR_PATH} />
      </main>
      <LandingFooter />
      <JsonLd
        data={[
          webApp,
          breadcrumbSchema([
            ["Calculators", CALCULATORS_HUB_PATH],
            ["DBR calculator", DBR_CALCULATOR_PATH],
          ]),
        ]}
      />
    </div>
  );
}
