import type { Metadata } from "next";
import Link from "next/link";
import LandingNav from "@/components/LandingNav";
import LandingFooter from "@/components/LandingFooter";
import JsonLd from "@/components/JsonLd";
import CalculatorHeader from "@/components/calculators/CalculatorHeader";
import RelatedCalculators from "@/components/calculators/RelatedCalculators";
import LeaveSalaryCalculator from "@/components/calculators/LeaveSalaryCalculator";
import { LEAVE_SALARY_CALCULATOR_PATH } from "@/lib/calculators/leave-salary";
import { GRATUITY_CALCULATOR_PATH } from "@/lib/calculators/gratuity";
import { OVERTIME_CALCULATOR_PATH } from "@/lib/calculators/overtime";
import { FINAL_SETTLEMENT_CALCULATOR_PATH } from "@/lib/calculators/final-settlement";
import { CALCULATORS_HUB_PATH } from "@/lib/calculators/registry";
import { SITE_URL, SITE_NAME } from "@/lib/seo";
import { breadcrumbSchema, ORGANIZATION_ID } from "@/lib/structured-data";

/** Update whenever the rules on this page are re-checked against the law. */
const RULES_CHECKED = "10 December 2026";

const IMAGE = {
  url: "/images/calculators/leave-salary-uae.jpg",
  width: 1200,
  height: 630,
  alt: "UAE Leave Salary Calculator: free, with every step shown",
};

const PAGE_URL = `${SITE_URL}${LEAVE_SALARY_CALCULATOR_PATH}`;
const TITLE = "Leave Salary Calculator UAE 2026";
const DESCRIPTION =
  "Free UAE leave salary calculator. See your pay for annual leave, what unused leave is worth when you leave a job, and how many days you've earned.";

const LEAVE_URL =
  "https://u.ae/en/information-and-services/jobs/Sector-of-employment/employment-in-the-private-sector/Types-of-leaves";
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
    title: "Taking 30 days of leave",
    salary: "basic AED 6,000 + allowances AED 3,000",
    steps: ["9,000 ÷ 30 = AED 300 a day", "300 × 30 days"],
    total: "AED 9,000 leave salary",
  },
  {
    title: "Leaving with 12 unused days",
    salary: "basic AED 6,000 + allowances AED 3,000",
    steps: ["Basic only: 6,000 ÷ 30 = AED 200 a day", "200 × 12 days"],
    total: "AED 2,400 in your final settlement",
  },
  {
    title: "Eight months into a new job",
    salary: "no leave taken yet",
    steps: ["More than 6 months but under 1 year: 2 days a month", "2 × 8 months"],
    total: "16 days earned",
  },
];

const FAQ = [
  {
    q: "Is leave salary paid on basic or full salary?",
    a: "Annual leave you take during your job is fully paid, which normally means your basic salary plus the allowances in your contract. Cash for unused leave when your job ends is paid on basic salary only. Some employers pay basic plus housing during leave, so check your contract and ask HR if your payslip looks short.",
  },
  {
    q: "How many days of annual leave do I get in the UAE?",
    a: "At least 30 calendar days a year once you have completed one year of service. Between six months and one year, you earn 2 days for each month. Your contract can give you more, but not less.",
  },
  {
    q: "Can I take leave before completing one year?",
    a: "Yes, once you pass six months you earn 2 days a month, and your employer can approve leave from that balance. Some employers also allow leave during probation.",
  },
  {
    q: "What happens to unused leave when I resign or am dismissed?",
    a: "Your employer must pay you for all the earned leave you haven't taken, however many days it adds up to, including leave earned in the final part year. It's worked out on your daily basic salary and paid with your final settlement, alongside gratuity.",
  },
  {
    q: "Can I carry leave forward to next year?",
    a: "Only with your employer's agreement and within company rules: the law expects leave to be used in the year it's due. Your employer can't stop you from using leave you've built up for more than two consecutive years, unless you choose to carry it over or take cash instead. Any cash for unused days is worked out on basic salary.",
  },
  {
    q: "Is the daily rate salary ÷ 30 or × 12 ÷ 365?",
    a: "Dividing the monthly amount by 30 is the most common method. Some payroll teams use × 12 ÷ 365, which gives a slightly lower daily rate. Switch the method in the calculator to compare.",
  },
  {
    q: "When should leave salary be paid?",
    a: "Many employers pay it with the salary before you go on leave, but the timing usually follows company policy. Unused leave is paid with your final settlement, which is due within 14 days of your contract ending.",
  },
];

export default function LeaveSalaryCalculatorPage() {
  const webApp = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    "@id": `${PAGE_URL}#calculator`,
    name: "UAE Leave Salary Calculator",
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
        <CalculatorHeader crumb="Leave salary" title="UAE Leave Salary Calculator" image={IMAGE.url} imageAlt={IMAGE.alt}>
              UAE private-sector employees get at least 30 days of fully paid annual leave a year after their first
              year, and 2 days a month between six months and one year. Leave you take is paid on your full salary;
              unused leave paid out when you leave is worked out on basic salary. Enter your salary and days below.
        </CalculatorHeader>

        <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
          <LeaveSalaryCalculator variant="full" />

          <div className="blog-content mx-auto mt-14 max-w-3xl text-foreground">
            <h2>How leave salary is calculated in the UAE</h2>
            <p>
              Article 29 of Federal Decree-Law No. 33 of 2021 sets the minimum annual leave for private-sector
              employees:
            </p>
            <table>
              <thead>
                <tr>
                  <th>Length of service</th>
                  <th>Annual leave earned</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Six months or less</td>
                  <td>None by law (your employer may still approve leave)</td>
                </tr>
                <tr>
                  <td>More than six months, less than one year</td>
                  <td>2 days for each month</td>
                </tr>
                <tr>
                  <td>One year or more</td>
                  <td>30 days a year (2.5 days a month), part years pro rata</td>
                </tr>
              </tbody>
            </table>
            <p>The money side has two formulas:</p>
            <ol>
              <li>
                <strong>Leave you take:</strong> (basic salary + allowances) ÷ 30 × leave days.
              </li>
              <li>
                <strong>Unused leave when your job ends:</strong> basic salary ÷ 30 × unused days.
              </li>
            </ol>
            <p>
              The calculator also offers the × 12 ÷ 365 daily rate that some payroll teams use, and works out your
              balance from your start date and the days you&apos;ve taken.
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
                    Result: <strong>{ex.total}</strong>
                  </li>
                </ul>
              </div>
            ))}

            <h2>Leave pay and your final settlement</h2>
            <p>
              When you resign or your contract ends, your final settlement usually includes your last salary, cash
              for unused leave and your end-of-service gratuity. Use our{" "}
              <Link href={GRATUITY_CALCULATOR_PATH}>UAE gratuity calculator</Link> for the gratuity part. Both use
              basic salary, so a package with a low basic gives a smaller payout than the total salary suggests. Overtime works the same way: check yours with the{" "}
              <Link href={OVERTIME_CALCULATOR_PATH}>UAE overtime calculator</Link>. To add everything up in one go,
              notice pay included, use the{" "}
              <Link href={FINAL_SETTLEMENT_CALCULATOR_PATH}>UAE final settlement calculator</Link>.
            </p>

            <h2>Who this calculator doesn&apos;t cover</h2>
            <ul>
              <li>Government employees, who follow federal or emirate HR laws.</li>
              <li>Domestic workers, who are covered by a separate law.</li>
              <li>Part-time employees, whose leave is based on the hours they actually work.</li>
              <li>DIFC and ADGM employees, whose free-zone employment laws set their own leave rules.</li>
            </ul>

            <h2>Questions about UAE leave salary</h2>
            {FAQ.map(({ q, a }) => (
              <div key={q}>
                <h3>{q}</h3>
                <p>{a}</p>
              </div>
            ))}

            <h2>Make the most of your leave</h2>
            <p>
              A month of leave often means flights home and a lot of spending at once. Set a{" "}
              <Link href="/features/financial-savings-goals">savings goal in Fixpenses</Link> for your trip, and read
              how to build one with <Link href="/blog/sinking-funds-uae-rent-cheques-school-fees">sinking funds</Link>.
            </p>

            <h2>Sources</h2>
            <ul>
              <li>
                <a href={LEAVE_URL} target="_blank" rel="noopener noreferrer">
                  UAE Government portal: types of leave in the private sector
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
        <RelatedCalculators current={LEAVE_SALARY_CALCULATOR_PATH} />
      </main>
      <LandingFooter />
      <JsonLd
        data={[
          webApp,
          breadcrumbSchema([
            ["Calculators", CALCULATORS_HUB_PATH],
            ["Leave salary calculator", LEAVE_SALARY_CALCULATOR_PATH],
          ]),
        ]}
      />
    </div>
  );
}
