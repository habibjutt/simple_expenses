import type { Metadata } from "next";
import Link from "next/link";
import LandingNav from "@/components/LandingNav";
import LandingFooter from "@/components/LandingFooter";
import JsonLd from "@/components/JsonLd";
import CalculatorHeader from "@/components/calculators/CalculatorHeader";
import RelatedCalculators from "@/components/calculators/RelatedCalculators";
import LoanEmiCalculator from "@/components/calculators/LoanEmiCalculator";
import { LOAN_EMI_CALCULATOR_PATH } from "@/lib/calculators/loan-emi";
import { DBR_CALCULATOR_PATH } from "@/lib/calculators/dbr";
import { INSTALLMENT_COST_CALCULATOR_PATH } from "@/lib/calculators/installment-cost";
import { CALCULATORS_HUB_PATH } from "@/lib/calculators/registry";
import { SITE_URL, SITE_NAME } from "@/lib/seo";
import { breadcrumbSchema, ORGANIZATION_ID } from "@/lib/structured-data";

/** Update whenever the rules on this page are re-checked against the regulation. */
const RULES_CHECKED = "11 December 2026";

const IMAGE = {
  url: "/images/calculators/loan-emi-uae.jpg",
  width: 1200,
  height: 630,
  alt: "Loan EMI calculator UAE: personal and car loans, flat and reducing rates",
};

const PAGE_URL = `${SITE_URL}${LOAN_EMI_CALCULATOR_PATH}`;
const TITLE = "Loan EMI Calculator UAE: Personal and Car Loans";
const DESCRIPTION =
  "Free UAE loan calculator. Work out the monthly EMI on a personal or car loan, total interest, and what a flat rate really costs on a reducing balance.";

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
    title: "Personal loan of AED 100,000 at 6% (reducing) over 48 months",
    steps: ["Monthly rate: 6% ÷ 12 = 0.5%", "EMI = 100,000 × 0.005 × 1.005⁴⁸ ÷ (1.005⁴⁸ − 1)", "Total interest: AED 12,728.14"],
    total: "AED 2,348.50 a month",
  },
  {
    title: "Same loan at a 3% flat rate",
    steps: [
      "Interest: 100,000 × 3% × 4 years = AED 12,000",
      "EMI: (100,000 + 12,000) ÷ 48 = AED 2,333.33",
      "On a reducing balance, that's about 5.67% a year",
    ],
    total: "AED 2,333.33 a month",
  },
  {
    title: "AED 100,000 car with AED 20,000 down, 2.5% flat over 60 months",
    steps: ["Loan: AED 80,000 (the most banks can lend: 80% of the price)", "Interest: 80,000 × 2.5% × 5 = AED 10,000", "About 4.73% a year on a reducing balance"],
    total: "AED 1,500 a month",
  },
];

const FAQ = [
  {
    q: "How is EMI calculated?",
    a: "On a reducing balance, EMI = P × r × (1 + r)ⁿ ÷ ((1 + r)ⁿ − 1), where P is the amount borrowed, r the monthly rate (yearly rate ÷ 12) and n the number of months. Each payment covers that month's interest first, and the rest reduces the balance.",
  },
  {
    q: "What's the difference between a flat and a reducing rate?",
    a: "A flat rate charges interest on the full amount for the whole term, even as you repay it. A reducing rate charges interest only on what you still owe. A flat rate is roughly half the equivalent reducing rate, so 3% flat is about 5.7% reducing over 4 years. UAE banks that advertise a flat rate must show the reducing (effective) rate beside it.",
  },
  {
    q: "What is the maximum personal loan term in the UAE?",
    a: "48 months, and the loan can be at most 20 times your monthly salary or income. Car loans can run for up to 60 months.",
  },
  {
    q: "How much down payment do I need for a car loan?",
    a: "At least 20%, because Central Bank rules let banks lend at most 80% of the car's value. Some banks ask for more on used cars.",
  },
  {
    q: "Can I pay off my loan early?",
    a: "Yes. The Central Bank caps the early settlement fee at 1% of the outstanding amount, and at AED 10,000 for personal loans. Check your loan agreement for the exact fee.",
  },
  {
    q: "How much can I afford to borrow?",
    a: "All your loan and card repayments together can't go over 50% of your gross salary. Check how much room you have with the DBR calculator before you apply.",
  },
];

export default function LoanEmiCalculatorPage() {
  const webApp = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    "@id": `${PAGE_URL}#calculator`,
    name: "UAE Loan EMI Calculator",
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
        <CalculatorHeader crumb="Loan EMI" title="UAE Loan EMI Calculator" image={IMAGE.url} imageAlt={IMAGE.alt}>
          Your EMI is the fixed monthly payment on a loan. Enter the amount, rate and term to see the EMI on a personal
          or car loan in the UAE, the total interest, and what a flat rate works out to on a reducing balance.
        </CalculatorHeader>

        <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
          <LoanEmiCalculator />

          <div className="blog-content mx-auto mt-14 max-w-3xl text-foreground">
            <h2>How the EMI is calculated</h2>
            <p>
              <strong>EMI = P × r × (1 + r)ⁿ ÷ ((1 + r)ⁿ − 1)</strong>
            </p>
            <ul>
              <li>
                <strong>P:</strong> the amount you borrow.
              </li>
              <li>
                <strong>r:</strong> the monthly interest rate, the yearly reducing rate ÷ 12.
              </li>
              <li>
                <strong>n:</strong> the number of monthly payments.
              </li>
            </ul>
            <p>
              For a flat rate, interest is the amount × the rate × the number of years, and the EMI is the amount plus
              that interest, divided by the months. The calculator then finds the reducing rate with the same EMI.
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
                    EMI: <strong>{ex.total}</strong>
                  </li>
                </ul>
              </div>
            ))}

            <h2>UAE loan rules</h2>
            <table>
              <thead>
                <tr>
                  <th></th>
                  <th>Personal loan</th>
                  <th>Car loan</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Longest term</td>
                  <td>48 months</td>
                  <td>60 months</td>
                </tr>
                <tr>
                  <td>Largest loan</td>
                  <td>20 × monthly salary or income</td>
                  <td>80% of the car&apos;s value</td>
                </tr>
                <tr>
                  <td>Early settlement fee</td>
                  <td>Up to 1%, max AED 10,000</td>
                  <td>Up to 1% of the outstanding amount</td>
                </tr>
              </tbody>
            </table>
            <p>All your repayments together must also stay within 50% of your gross salary.</p>

            <h2>Questions about loan EMIs</h2>
            {FAQ.map(({ q, a }) => (
              <div key={q}>
                <h3>{q}</h3>
                <p>{a}</p>
              </div>
            ))}

            <h2>Related calculators</h2>
            <p>
              Check that a new payment fits under the 50% limit with the{" "}
              <Link href={DBR_CALCULATOR_PATH}>UAE DBR calculator</Link>. For smaller purchases, compare Tabby, Tamara and
              bank 0% plans with the <Link href={INSTALLMENT_COST_CALCULATOR_PATH}>installment cost calculator</Link>.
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
              financial advice. Your bank&apos;s offer may include fees and insurance not shown here.
            </p>
          </div>
        </div>
        <RelatedCalculators current={LOAN_EMI_CALCULATOR_PATH} />
      </main>
      <LandingFooter />
      <JsonLd
        data={[
          webApp,
          breadcrumbSchema([
            ["Calculators", CALCULATORS_HUB_PATH],
            ["Loan EMI calculator", LOAN_EMI_CALCULATOR_PATH],
          ]),
        ]}
      />
    </div>
  );
}
