import type { Metadata } from "next";
import Link from "next/link";
import LandingNav from "@/components/LandingNav";
import LandingFooter from "@/components/LandingFooter";
import JsonLd from "@/components/JsonLd";
import CalculatorHeader from "@/components/calculators/CalculatorHeader";
import RelatedCalculators from "@/components/calculators/RelatedCalculators";
import InstallmentCostCalculator from "@/components/calculators/InstallmentCostCalculator";
import { INSTALLMENT_COST_CALCULATOR_PATH, INSTALLMENT_POST_PATH } from "@/lib/calculators/installment-cost";
import { CALCULATORS_HUB_PATH } from "@/lib/calculators/registry";
import { DBR_CALCULATOR_PATH } from "@/lib/calculators/dbr";
import { SITE_URL, SITE_NAME } from "@/lib/seo";
import { breadcrumbSchema, ORGANIZATION_ID } from "@/lib/structured-data";

/** Update whenever the fees quoted on this page are re-checked. Matches the comparison post. */
const APP_FEES_CHECKED = "December 2026";
const BANK_FEES_CHECKED = "September 2026";

const IMAGE = {
  url: "/images/calculators/installment-cost-uae.jpg",
  width: 1200,
  height: 630,
  alt: "Installment cost calculator UAE: Tabby, Tamara and bank 0% plans compared",
};

const PAGE_URL = `${SITE_URL}${INSTALLMENT_COST_CALCULATOR_PATH}`;
const TITLE = "Installment Cost Calculator UAE: Tabby, Tamara and 0% Plans";
const DESCRIPTION =
  "Free calculator: see what Tabby, Tamara or a bank 0% installment plan really costs in the UAE, with fees, lost cashback and the yearly interest rate it works out to.";

const ZERO_PERCENT_POST_PATH = "/blog/0-installment-plans-uae";
const CARD_CYCLE_POST_PATH = "/blog/credit-card-statement-cycle-uae";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: PAGE_URL },
  openGraph: {
    title: `${TITLE} | ${SITE_NAME}`,
    description: DESCRIPTION,
    url: PAGE_URL,
    images: [IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: `${TITLE} | ${SITE_NAME}`,
    description: DESCRIPTION,
    images: [IMAGE],
  },
};

const EXAMPLES = [
  {
    title: "AED 2,400 phone, split in 4 with no fee",
    steps: [
      "4 payments of AED 600, the first at checkout",
      "No fee, and each payment by a 1% cashback card still earns AED 24",
    ],
    total: "AED 0 extra",
  },
  {
    title: "Same phone, split in 4 with Tamara's 1% processing fee",
    steps: [
      "4 payments of AED 600, plus the fee with the first payment",
      "1% of AED 2,400 is AED 24, or AED 25.20 with VAT",
      "Works out like borrowing at about 8.5% a year",
    ],
    total: "AED 25.20 extra",
  },
  {
    title: "Same phone on a 12-month bank 0% plan",
    steps: [
      "12 payments of AED 200 on your card statement",
      "AED 51.45 processing fee, plus AED 24 cashback lost on the converted amount",
      "Works out like borrowing at about 5.9% a year",
    ],
    total: "AED 75.45 extra",
  },
  {
    title: "Same phone over 12 payments in an app, with an AED 120 service fee",
    steps: [
      "12 payments of AED 200, the first at checkout",
      "AED 120 fee (an example: the app shows the real fee before you confirm)",
      "Works out like borrowing at about 11.4% a year",
    ],
    total: "AED 120 extra",
  },
  {
    title: "AED 1,200 purchase on a 6-month bank plan",
    steps: [
      "6 payments of AED 200, with the same AED 51.45 fee",
      "A fixed fee weighs more on a small, short plan",
      "Works out like borrowing at about 15.2% a year",
    ],
    total: "AED 51.45 extra",
  },
];

const FAQ = [
  {
    q: "Does Tabby charge interest on 12-month plans?",
    a: "Tabby says there's no interest or fees on Pay in 4 when you pay on time. On longer plans of up to 12 payments, a service fee may apply, and Tabby shows it before you confirm. Enter that fee in the calculator to see what it works out to as a yearly rate.",
  },
  {
    q: "Is a 0% installment plan on a credit card really free?",
    a: "There's no interest, but most banks charge a processing fee, and many cancel the cashback or points you'd have earned on the converted amount. Emirates NBD's fee was AED 51.45 including VAT when we checked. Together those can make a 0% plan cost a few percent of the price.",
  },
  {
    q: "What does \"like borrowing at\" mean?",
    a: "It turns the fee and lost cashback into the yearly interest rate a loan would need to cost the same, given when each payment is made. It's the monthly rate times 12. It lets you compare a plan with a personal loan or your card's interest rate.",
  },
  {
    q: "Which option is cheapest?",
    a: "If you pay on time and can clear the purchase in four months, Tabby Pay in 4 has no fees. Tamara lists no fee for 2 or 3 payments, but can add a 1% processing fee on 4 or more. If you need longer, compare the app's fees with the bank's processing fee and lost cashback. Paying in full from money you already have is always the cheapest.",
  },
  {
    q: "What happens if I pay late?",
    a: "The figures here assume every payment is on time. A late bank installment means your card's late fee and interest on any unpaid balance. Tabby pauses your account and adds a charge, and Tamara says repeated late payments can affect your credit score.",
  },
  {
    q: "Can I pay off a plan early?",
    a: "Tabby and Tamara let you settle early in the app with no fee. Banks may charge an early settlement fee: at Emirates NBD it was 1.05% of the remaining balance.",
  },
];

export default function InstallmentCostCalculatorPage() {
  const webApp = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    "@id": `${PAGE_URL}#calculator`,
    name: "UAE Installment Cost Calculator",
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
        <CalculatorHeader
          crumb="Installment cost"
          title="UAE Installment Cost Calculator"
          image={IMAGE.url}
          imageAlt={IMAGE.alt}
        >
          Tabby, Tamara and bank 0% plans charge no interest, but fees and lost cashback can still make them cost
          money. Enter the price and the plan details to see what each one really costs if you pay on time, and the
          yearly interest rate that cost works out to.
        </CalculatorHeader>

        <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
          <InstallmentCostCalculator variant="full" />

          <div className="blog-content mx-auto mt-14 max-w-3xl text-foreground">
            <h2>How the true cost is worked out</h2>
            <p>Each plan is compared with paying the full price today with the same card:</p>
            <ol>
              <li>
                <strong>Fees:</strong> any service fee from the app, or the bank&apos;s processing fee (VAT
                included).
              </li>
              <li>
                <strong>Cashback lost:</strong> the price × your card&apos;s cashback rate, if the plan cancels it.
                Paying each app installment by cashback card still earns it; banks often don&apos;t pay it on 0% plans.
              </li>
              <li>
                <strong>Extra cost</strong> = fees + cashback lost.
              </li>
              <li>
                <strong>Like borrowing at:</strong> the yearly rate (monthly × 12) at which the payments are worth
                what you effectively borrowed. Apps take the first payment at checkout; bank plans start on your next
                statement.
              </li>
            </ol>

            <h2>Worked examples</h2>
            {EXAMPLES.map((ex) => (
              <div key={ex.title}>
                <h3>{ex.title}</h3>
                <ul>
                  {ex.steps.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                  <li>
                    True cost: <strong>{ex.total}</strong>
                  </li>
                </ul>
              </div>
            ))}

            <h2>Tabby vs Tamara vs bank plans at a glance</h2>
            <table>
              <thead>
                <tr>
                  <th></th>
                  <th>Fees on time</th>
                  <th>Length</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Tabby Pay in 4</td>
                  <td>None</td>
                  <td>4 payments</td>
                </tr>
                <tr>
                  <td>Tabby longer plans</td>
                  <td>Service fee may apply, shown before you confirm</td>
                  <td>Up to 12 payments at some stores</td>
                </tr>
                <tr>
                  <td>Tamara</td>
                  <td>
                    None on 2 or 3 payments. A 1% processing fee can apply on 4 or more, and longer plans can add a
                    service fee (<a href="https://tamara.co/en-ae/key-fact-statement">Tamara&apos;s key facts</a>)
                  </td>
                  <td>2 to 12 payments, depending on the store and your eligibility</td>
                </tr>
                <tr>
                  <td>Bank 0% plan</td>
                  <td>Processing fee is common (e.g. AED 51.45), cashback often lost</td>
                  <td>3 to 24 months</td>
                </tr>
              </tbody>
            </table>
            <p>
              For late fees, credit limits, refunds and which to choose, read our full{" "}
              <Link href={INSTALLMENT_POST_PATH}>Tabby vs Tamara vs bank installments comparison</Link>, and our
              guide to <Link href={ZERO_PERCENT_POST_PATH}>0% installment plans in the UAE</Link>. Installments on a
              credit card also interact with your billing cycle: see{" "}
              <Link href={CARD_CYCLE_POST_PATH}>how UAE credit card statement cycles work</Link>. Card limits and
              installments also count towards your <Link href={DBR_CALCULATOR_PATH}>debt burden ratio</Link>.
            </p>

            <h2>Questions about installment costs</h2>
            {FAQ.map(({ q, a }) => (
              <div key={q}>
                <h3>{q}</h3>
                <p>{a}</p>
              </div>
            ))}

            <h2>Keep track of every plan</h2>
            <p>
              One plan is easy. Three plans in three apps, each due on a different day, is how payments get missed.{" "}
              <Link href="/signup">Fixpenses</Link> keeps your cards, installments and due dates in one place.
            </p>

            <p className="text-sm text-muted-foreground">
              Tabby and Tamara fees on this page were checked in {APP_FEES_CHECKED} and bank fees in{" "}
              {BANK_FEES_CHECKED}. They change often, so confirm them with the
              provider or your bank. This calculator gives an estimate for general information and is not financial
              advice.
            </p>
          </div>
        </div>
        <RelatedCalculators current={INSTALLMENT_COST_CALCULATOR_PATH} />
      </main>
      <LandingFooter />
      <JsonLd
        data={[
          webApp,
          breadcrumbSchema([
            ["Calculators", CALCULATORS_HUB_PATH],
            ["Installment cost calculator", INSTALLMENT_COST_CALCULATOR_PATH],
          ]),
        ]}
      />
    </div>
  );
}
