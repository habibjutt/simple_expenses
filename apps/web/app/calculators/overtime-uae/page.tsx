import type { Metadata } from "next";
import Link from "next/link";
import LandingNav from "@/components/LandingNav";
import LandingFooter from "@/components/LandingFooter";
import JsonLd from "@/components/JsonLd";
import CalculatorHeader from "@/components/calculators/CalculatorHeader";
import RelatedCalculators from "@/components/calculators/RelatedCalculators";
import OvertimeCalculator from "@/components/calculators/OvertimeCalculator";
import { OVERTIME_CALCULATOR_PATH } from "@/lib/calculators/overtime";
import { GRATUITY_CALCULATOR_PATH } from "@/lib/calculators/gratuity";
import { LEAVE_SALARY_CALCULATOR_PATH } from "@/lib/calculators/leave-salary";
import { CALCULATORS_HUB_PATH } from "@/lib/calculators/registry";
import { SITE_URL, SITE_NAME } from "@/lib/seo";
import { breadcrumbSchema, ORGANIZATION_ID } from "@/lib/structured-data";

/** Update whenever the rules on this page are re-checked against the law. */
const RULES_CHECKED = "10 December 2026";

const IMAGE = {
  url: "/images/calculators/overtime-uae.jpg",
  width: 1200,
  height: 630,
  alt: "UAE Overtime Calculator: free, with every step shown",
};

const PAGE_URL = `${SITE_URL}${OVERTIME_CALCULATOR_PATH}`;
const TITLE = "Overtime Calculator UAE 2026";
const DESCRIPTION =
  "Free UAE overtime calculator. Enter your basic salary and hours to see your overtime pay at +25%, night hours at +50% and rest-day work under the labour law.";

const HOURS_URL =
  "https://u.ae/en/information-and-services/jobs/Sector-of-employment/employment-in-the-private-sector/working-hours";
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
    title: "10 hours of normal overtime",
    salary: "basic AED 6,000",
    steps: ["6,000 ÷ 30 ÷ 8 = AED 25 an hour", "25 × 1.25 = AED 31.25 an overtime hour", "31.25 × 10 hours"],
    total: "AED 312.50",
  },
  {
    title: "4 hours between 10 pm and 4 am",
    salary: "basic AED 6,000",
    steps: ["AED 25 an hour", "25 × 1.5 = AED 37.50 a night hour", "37.50 × 4 hours"],
    total: "AED 150",
  },
  {
    title: "A full 8-hour rest day, paid instead of a day off",
    salary: "basic AED 9,000",
    steps: ["9,000 ÷ 30 ÷ 8 = AED 37.50 an hour", "37.50 × 1.5 = AED 56.25", "56.25 × 8 hours"],
    total: "AED 450",
  },
];

const FAQ = [
  {
    q: "How is overtime calculated in the UAE?",
    a: "Work out your normal hourly pay from your basic salary (basic ÷ 30 ÷ 8 for most people), then add at least 25% for each overtime hour. Hours between 10 pm and 4 am, and hours on your rest day, get at least 50% extra.",
  },
  {
    q: "Is overtime based on basic salary or total salary?",
    a: "Basic salary. The official UAE Government portal says overtime pay is based on the remuneration for normal working hours, which is based on basic salary. Housing, transport and other allowances aren't included unless your contract says otherwise.",
  },
  {
    q: "How many hours of overtime can I work?",
    a: "No more than 2 hours a day. Total working hours, overtime included, shouldn't go over 144 hours every three weeks.",
  },
  {
    q: "What if I work on my day off?",
    a: "Your employer must either give you another rest day or pay you for the hours plus at least 50%. You also can't be made to work more than two rest days in a row, unless you're paid by the day.",
  },
  {
    q: "Do shift workers get the night overtime rate?",
    a: "No. The extra 50% for overtime between 10 pm and 4 am doesn't apply to people who work in shifts. Their overtime is paid at the normal +25%.",
  },
  {
    q: "What about overtime during Ramadan?",
    a: "Normal working hours in the private sector drop by 2 hours a day in Ramadan. Ask HR how your company counts overtime during that month.",
  },
  {
    q: "My employer doesn't pay overtime. What can I do?",
    a: "Raise it with HR first and keep a record of your hours. If it isn't resolved, you can complain to MOHRE through its app, website or by calling 80084.",
  },
];

export default function OvertimeCalculatorPage() {
  const webApp = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    "@id": `${PAGE_URL}#calculator`,
    name: "UAE Overtime Calculator",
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
        <CalculatorHeader crumb="Overtime" title="UAE Overtime Calculator" image={IMAGE.url} imageAlt={IMAGE.alt}>
          UAE private-sector employees are paid their normal hourly rate plus at least 25% for overtime, and plus at
          least 50% for overtime between 10 pm and 4 am or on their rest day. The hourly rate comes from basic salary.
          Enter your salary and hours below to see what you should be paid.
        </CalculatorHeader>

        <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
          <OvertimeCalculator variant="full" />

          <div className="blog-content mx-auto mt-14 max-w-3xl text-foreground">
            <h2>How overtime is calculated in the UAE</h2>
            <p>
              Article 19 of Federal Decree-Law No. 33 of 2021 sets the minimum overtime pay for private-sector
              employees:
            </p>
            <table>
              <thead>
                <tr>
                  <th>When you work the extra hours</th>
                  <th>Minimum pay per hour</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Beyond your normal hours</td>
                  <td>Normal hourly pay + 25%</td>
                </tr>
                <tr>
                  <td>Between 10 pm and 4 am (not for shift workers)</td>
                  <td>Normal hourly pay + 50%</td>
                </tr>
                <tr>
                  <td>On your rest day</td>
                  <td>Another day off, or normal hourly pay + 50%</td>
                </tr>
              </tbody>
            </table>
            <p>The calculator follows three steps:</p>
            <ol>
              <li>
                <strong>Daily rate:</strong> basic salary ÷ 30 (or × 12 ÷ 365).
              </li>
              <li>
                <strong>Hourly rate:</strong> daily rate ÷ normal hours a day (8 under the law).
              </li>
              <li>
                <strong>Overtime pay:</strong> hours × hourly rate × 1.25, or × 1.5 for night and rest-day hours.
              </li>
            </ol>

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
                    Overtime pay: <strong>{ex.total}</strong>
                  </li>
                </ul>
              </div>
            ))}

            <h2>Limits on working hours</h2>
            <ul>
              <li>Normal hours are 8 a day or 48 a week, 2 hours shorter a day during Ramadan.</li>
              <li>Overtime can&apos;t be more than 2 hours a day.</li>
              <li>Total hours shouldn&apos;t go over 144 every three weeks.</li>
              <li>After 5 hours in a row you&apos;re entitled to a break of at least an hour, which isn&apos;t counted as work.</li>
            </ul>

            <h2>Who this calculator doesn&apos;t cover</h2>
            <ul>
              <li>Government employees, who follow federal or emirate HR laws.</li>
              <li>Domestic workers, who are covered by a separate law.</li>
              <li>DIFC and ADGM employees, whose free-zone employment laws set their own rules.</li>
            </ul>

            <h2>Questions about UAE overtime</h2>
            {FAQ.map(({ q, a }) => (
              <div key={q}>
                <h3>{q}</h3>
                <p>{a}</p>
              </div>
            ))}

            <h2>More pay calculators</h2>
            <p>
              Overtime, leave and gratuity all use your basic salary. See what your annual leave is worth with the{" "}
              <Link href={LEAVE_SALARY_CALCULATOR_PATH}>UAE leave salary calculator</Link>, and your end-of-service pay
              with the <Link href={GRATUITY_CALCULATOR_PATH}>UAE gratuity calculator</Link>. Extra income from
              overtime goes further with a plan: set a{" "}
              <Link href="/features/financial-savings-goals">savings goal in Fixpenses</Link>.
            </p>

            <h2>Sources</h2>
            <ul>
              <li>
                <a href={HOURS_URL} target="_blank" rel="noopener noreferrer">
                  UAE Government portal: working hours and overtime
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
        <RelatedCalculators current={OVERTIME_CALCULATOR_PATH} />
      </main>
      <LandingFooter />
      <JsonLd
        data={[
          webApp,
          breadcrumbSchema([
            ["Calculators", CALCULATORS_HUB_PATH],
            ["Overtime calculator", OVERTIME_CALCULATOR_PATH],
          ]),
        ]}
      />
    </div>
  );
}
