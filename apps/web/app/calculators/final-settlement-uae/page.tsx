import type { Metadata } from "next";
import Link from "next/link";
import LandingNav from "@/components/LandingNav";
import LandingFooter from "@/components/LandingFooter";
import JsonLd from "@/components/JsonLd";
import CalculatorHeader from "@/components/calculators/CalculatorHeader";
import RelatedCalculators from "@/components/calculators/RelatedCalculators";
import FinalSettlementCalculator from "@/components/calculators/FinalSettlementCalculator";
import { FINAL_SETTLEMENT_CALCULATOR_PATH } from "@/lib/calculators/final-settlement";
import { GRATUITY_CALCULATOR_PATH } from "@/lib/calculators/gratuity";
import { LEAVE_SALARY_CALCULATOR_PATH } from "@/lib/calculators/leave-salary";
import { OVERTIME_CALCULATOR_PATH } from "@/lib/calculators/overtime";
import { ILOE_CALCULATOR_PATH } from "@/lib/calculators/iloe";
import { CALCULATORS_HUB_PATH } from "@/lib/calculators/registry";
import { SITE_URL, SITE_NAME } from "@/lib/seo";
import { breadcrumbSchema, ORGANIZATION_ID } from "@/lib/structured-data";

/** Update whenever the rules on this page are re-checked against the law. */
const RULES_CHECKED = "11 December 2026";

const IMAGE = {
  url: "/images/calculators/final-settlement-uae.jpg",
  width: 1200,
  height: 630,
  alt: "UAE Final Settlement Calculator: salary, gratuity, leave and notice pay",
};

const PAGE_URL = `${SITE_URL}${FINAL_SETTLEMENT_CALCULATOR_PATH}`;
const TITLE = "Final Settlement Calculator UAE 2026";
const DESCRIPTION =
  "Free UAE final settlement calculator. Add up unpaid salary, gratuity, unused leave and notice pay when you resign or are let go, and see when it must be paid.";

const U_AE = "https://u.ae/en/information-and-services/jobs/Sector-of-employment/employment-in-the-private-sector";
const TERMINATION_URL = `${U_AE}/terminating-employment-contracts`;
const EOS_URL = `${U_AE}/end-of-service-benefits-for-employees-in-the-private-sector`;
const LEAVE_URL = `${U_AE}/Types-of-leaves`;
const LAW_SUMMARY_URL = "https://dda.gov.ae/-/media/218BD60807934D8F888B472B2FDB78E7.pdf";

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
    title: "Resigned after 3 years and worked the notice",
    salary: "basic AED 6,000 + allowances AED 3,000",
    steps: [
      "15 unpaid salary days × (9,000 ÷ 30 = AED 300) = AED 4,500",
      "Gratuity: 3 years × 21 days × (6,000 ÷ 30 = AED 200) = AED 12,600",
      "10 unused leave days × AED 200 (basic) = AED 2,000",
    ],
    total: "AED 19,100",
  },
  {
    title: "Let go after 3 years without working the 30-day notice",
    salary: "same salary",
    steps: ["Everything in the first example: AED 19,100", "Notice pay: 30 days × AED 300 (full salary) = AED 9,000"],
    total: "AED 28,100",
  },
  {
    title: "Left after 8 months without serving the 30-day notice",
    salary: "basic AED 5,000 + allowances AED 2,000",
    steps: [
      "10 unpaid salary days × (7,000 ÷ 30 = AED 233.33) = AED 2,333.33",
      "No gratuity: less than a year of service",
      "Leave: 8 months × 2 days = 16 earned, 4 taken, so 12 days × AED 166.67 (basic) = AED 2,000",
      "Notice owed to the employer: 30 × AED 233.33 = AED 7,000",
    ],
    total: "AED 2,666.67 owed to the employer",
  },
];

const FAQ = [
  {
    q: "What is included in a final settlement in the UAE?",
    a: "Any salary you've earned but not been paid, your end-of-service gratuity if you've worked at least a year, cash for annual leave you haven't taken, notice pay if your employer didn't let you work your notice, and any other pay still owed, such as overtime or commission. Your employer can deduct amounts you owe, such as a loan or salary advance.",
  },
  {
    q: "How long does my employer have to pay my final settlement?",
    a: "14 days from the end of the contract. The official UAE Government portal says employers must pay all outstanding wages, other entitlements and gratuity within 14 days of the contract ending.",
  },
  {
    q: "Is notice pay based on basic or full salary?",
    a: "Full salary. The law says notice pay is worked out on the last wage the employee received, which includes allowances. Gratuity and cash for unused leave use basic salary only.",
  },
  {
    q: "Do I lose my gratuity if I resign?",
    a: "No. Since February 2022, people who resign get the same gratuity as people who are let go, as long as they've worked at least one full year.",
  },
  {
    q: "What happens if I leave without serving notice?",
    a: "You have to compensate your employer with your wage for the notice days you didn't work. In practice this is usually taken out of your final settlement. Both sides can agree in writing to shorten or skip the notice.",
  },
  {
    q: "Is unused leave paid at the end of service?",
    a: "Yes. You're paid for annual leave days you haven't taken, worked out on your basic salary, whatever the length of your service.",
  },
  {
    q: "My employer hasn't paid my final settlement. What can I do?",
    a: "Ask HR in writing first. If you're not paid within 14 days, you can file a complaint with MOHRE through its app, website or by calling 80084.",
  },
];

export default function FinalSettlementCalculatorPage() {
  const webApp = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    "@id": `${PAGE_URL}#calculator`,
    name: "UAE Final Settlement Calculator",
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
          crumb="Final settlement"
          title="UAE Final Settlement Calculator"
          image={IMAGE.url}
          imageAlt={IMAGE.alt}
        >
          When a job ends in the UAE private sector, your employer must pay any unpaid salary, your gratuity, cash for
          unused leave and, if they didn&apos;t let you work your notice, notice pay. All of it is due within 14 days.
          Enter your details below to add it up.
        </CalculatorHeader>

        <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
          <FinalSettlementCalculator />

          <div className="blog-content mx-auto mt-14 max-w-3xl text-foreground">
            <h2>What goes into a UAE final settlement</h2>
            <p>Under Federal Decree-Law No. 33 of 2021, a final settlement is made up of:</p>
            <table>
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Worked out on</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Salary for days worked but not yet paid</td>
                  <td>Full salary (basic + allowances)</td>
                </tr>
                <tr>
                  <td>End-of-service gratuity (after 1 year)</td>
                  <td>Basic salary: 21 days a year for 5 years, then 30</td>
                </tr>
                <tr>
                  <td>Unused annual leave</td>
                  <td>Basic salary</td>
                </tr>
                <tr>
                  <td>Notice pay, if the employer didn&apos;t let you work it</td>
                  <td>Full salary (last wage)</td>
                </tr>
                <tr>
                  <td>Other pay owed (overtime, commission)</td>
                  <td>As earned</td>
                </tr>
              </tbody>
            </table>
            <p>
              Your employer can then deduct money you owe, such as a salary advance or a loan, and the value of any
              notice you didn&apos;t serve.
            </p>

            <h2>Worked examples</h2>
            {EXAMPLES.map((ex) => (
              <div key={ex.title}>
                <h3>
                  {ex.title}, {ex.salary}
                </h3>
                <ul>
                  {ex.steps.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                  <li>
                    Final settlement: <strong>{ex.total}</strong>
                  </li>
                </ul>
              </div>
            ))}

            <h2>Notice period rules</h2>
            <ul>
              <li>Notice must be given in writing and be between 30 and 90 days.</li>
              <li>The contract carries on during the notice, and you&apos;re paid your full salary for it.</li>
              <li>
                The side that doesn&apos;t give or serve the notice pays the other your wage for those days, even if
                no harm was done.
              </li>
              <li>
                If your employer ends the contract, you can take one unpaid day a week during the notice to look for a
                new job, telling them at least 3 days before.
              </li>
              <li>Both sides can agree to shorten or skip the notice.</li>
            </ul>

            <h2>Who this calculator doesn&apos;t cover</h2>
            <ul>
              <li>Government employees, who follow federal or emirate HR laws.</li>
              <li>Domestic workers, who are covered by a separate law.</li>
              <li>DIFC and ADGM employees, whose free-zone employment laws set their own rules.</li>
              <li>
                Anyone whose employer pays into the voluntary savings scheme instead of a lump-sum gratuity: ask HR for
                your fund balance.
              </li>
            </ul>

            <h2>Questions about final settlement</h2>
            {FAQ.map(({ q, a }) => (
              <div key={q}>
                <h3>{q}</h3>
                <p>{a}</p>
              </div>
            ))}

            <h2>Check each part in detail</h2>
            <p>
              See every step of your end-of-service pay with the{" "}
              <Link href={GRATUITY_CALCULATOR_PATH}>UAE gratuity calculator</Link>, how many leave days you&apos;ve
              earned with the <Link href={LEAVE_SALARY_CALCULATOR_PATH}>UAE leave salary calculator</Link>, and any
              unpaid extra hours with the <Link href={OVERTIME_CALCULATOR_PATH}>UAE overtime calculator</Link>. If your
              employer ended the job, check what unemployment insurance pays with the{" "}
              <Link href={ILOE_CALCULATOR_PATH}>ILOE calculator</Link>. If
              you&apos;re between jobs, a plan helps the money last: track it with{" "}
              <Link href="/features/financial-savings-goals">savings goals in Fixpenses</Link>.
            </p>

            <h2>Sources</h2>
            <ul>
              <li>
                <a href={TERMINATION_URL} target="_blank" rel="noopener noreferrer">
                  UAE Government portal: terminating employment contracts (notice period)
                </a>
              </li>
              <li>
                <a href={EOS_URL} target="_blank" rel="noopener noreferrer">
                  UAE Government portal: end-of-service benefits (gratuity and the 14-day rule)
                </a>
              </li>
              <li>
                <a href={LEAVE_URL} target="_blank" rel="noopener noreferrer">
                  UAE Government portal: types of leave
                </a>
              </li>
              <li>
                <a href={LAW_SUMMARY_URL} target="_blank" rel="noopener noreferrer">
                  Dubai Development Authority: summary of Federal Decree-Law No. 33 of 2021 (PDF)
                </a>
              </li>
            </ul>
            <p className="text-sm text-muted-foreground">
              Rules last checked {RULES_CHECKED}. This calculator gives an estimate for general information and is
              not legal or financial advice. Confirm your figure with your employer or MOHRE.
            </p>
          </div>
        </div>
        <RelatedCalculators current={FINAL_SETTLEMENT_CALCULATOR_PATH} />
      </main>
      <LandingFooter />
      <JsonLd
        data={[
          webApp,
          breadcrumbSchema([
            ["Calculators", CALCULATORS_HUB_PATH],
            ["Final settlement calculator", FINAL_SETTLEMENT_CALCULATOR_PATH],
          ]),
        ]}
      />
    </div>
  );
}
