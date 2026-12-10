import type { Metadata } from "next";
import Link from "next/link";
import LandingNav from "@/components/LandingNav";
import LandingFooter from "@/components/LandingFooter";
import JsonLd from "@/components/JsonLd";
import GratuityCalculator from "@/components/calculators/GratuityCalculator";
import { GRATUITY_CALCULATOR_PATH } from "@/lib/calculators/gratuity";
import { RENT_INCREASE_CALCULATOR_PATH } from "@/lib/calculators/rent-increase";
import { LEAVE_SALARY_CALCULATOR_PATH } from "@/lib/calculators/leave-salary";
import { CALCULATORS_HUB_PATH } from "@/lib/calculators/registry";
import { SITE_URL, SITE_NAME, DEFAULT_OG_IMAGE } from "@/lib/seo";
import { breadcrumbSchema, ORGANIZATION_ID } from "@/lib/structured-data";

/** Update whenever the rules on this page are re-checked against the law. */
const RULES_CHECKED = "10 December 2026";

const PAGE_URL = `${SITE_URL}${GRATUITY_CALCULATOR_PATH}`;
const TITLE = "Gratuity Calculator UAE 2026 (End of Service)";
const DESCRIPTION =
  "Free UAE gratuity calculator for private-sector employees. Enter your basic salary and dates to see your end-of-service pay under the 2021 labour law.";

const LABOUR_LAW_URL =
  "https://u.ae/en/information-and-services/jobs/Sector-of-employment/employment-in-the-private-sector/end-of-service-benefits-for-employees-in-the-private-sector";
const VOLUNTARY_SCHEME_URL =
  "https://mohre.gov.ae/en/media-center/news/1/11/2023/voluntary-alternative-end-of-service-benefits-scheme-goes-into-effect-by-cabinet-resolution-aiming-t";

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

const EXAMPLES = [
  { title: "3 years", salary: "AED 6,000", steps: ["6,000 ÷ 30 = AED 200 a day", "3 × 21 = 63 days"], total: "AED 12,600" },
  {
    title: "7 years",
    salary: "AED 12,000",
    steps: ["12,000 ÷ 30 = AED 400 a day", "(5 × 21) + (2 × 30) = 165 days"],
    total: "AED 66,000",
  },
  {
    title: "4 years with 60 days unpaid leave",
    salary: "AED 10,000",
    steps: ["10,000 ÷ 30 = AED 333.33 a day", "4 − (60 ÷ 365) = 3.836 years", "3.836 × 21 = 80.55 days"],
    total: "AED 26,850",
  },
];

const FAQ = [
  {
    q: "Is gratuity calculated on basic salary or total salary?",
    a: "On basic salary only. Housing, transport, phone and other allowances, commission and bonuses are not included. Many UAE packages set basic at half the total or less, so using the total package will overstate your gratuity.",
  },
  {
    q: "Do I lose gratuity if I resign?",
    a: "No. Since the new labour law took effect on 2 February 2022, resigning after at least one year gives you the same gratuity as any other ending. The old rule that cut gratuity to one third or two thirds for early resignation on unlimited contracts no longer applies, although service before February 2022 may be split differently.",
  },
  {
    q: "Do I get gratuity if I worked less than a year?",
    a: "No. You need at least one year of continuous service. Once you pass one year, part years are paid pro rata. This calculator counts part years by the day.",
  },
  {
    q: "Does unpaid leave reduce my gratuity?",
    a: "Yes. Days of unpaid leave or unpaid absence are not counted as service. Paid annual leave still counts.",
  },
  {
    q: "Should the daily rate be basic ÷ 30 or basic × 12 ÷ 365?",
    a: "Most employers and calculators divide monthly basic by 30. Some payroll teams and courts use basic × 12 ÷ 365, which gives a slightly lower daily rate. Switch the method in the calculator to compare, and ask HR which one they use.",
  },
  {
    q: "Is there a maximum gratuity?",
    a: "Yes. Total gratuity cannot exceed two years' basic wage (24 months of basic salary). Most people only reach the cap after about 25 years with the same employer.",
  },
  {
    q: "When must my employer pay my gratuity?",
    a: "Within 14 days of the contract ending. If it isn't paid, you can complain to MOHRE through its app, website or by calling 80084.",
  },
];

export default function GratuityCalculatorPage() {
  const webApp = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    "@id": `${PAGE_URL}#calculator`,
    name: "UAE Gratuity Calculator",
    url: PAGE_URL,
    description: DESCRIPTION,
    applicationCategory: "FinanceApplication",
    operatingSystem: "Any",
    browserRequirements: "Requires JavaScript",
    isAccessibleForFree: true,
    inLanguage: "en-AE",
    offers: { "@type": "Offer", price: "0", priceCurrency: "AED" },
    publisher: { "@id": ORGANIZATION_ID },
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <LandingNav />
      <main id="main" className="flex-1">
        <header className="relative overflow-hidden border-b border-[#1a9e5c]/15 bg-[#eaf7f0] dark:bg-[#0c2418]">
          <div className="relative mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
            <nav aria-label="Breadcrumb" className="mb-4 text-sm text-muted-foreground">
              <Link href="/" className="hover:text-[#1a9e5c]">Home</Link>
              <span aria-hidden> / </span>
              <Link href={CALCULATORS_HUB_PATH} className="hover:text-[#1a9e5c]">Calculators</Link>
              <span aria-hidden> / </span>
              <span className="text-foreground">Gratuity calculator</span>
            </nav>
            <h1 className="text-balance text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl lg:text-[2.75rem] lg:leading-[1.12]">
              UAE Gratuity Calculator
            </h1>
            <p className="mt-4 max-w-3xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              UAE private-sector employees with at least one year of service get 21 days of basic salary for each
              of their first five years and 30 days for each year after, capped at two years&apos; basic pay.
              Enter your basic salary and dates below to see your end-of-service gratuity, with every step shown.
            </p>
          </div>
        </header>

        <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
          <GratuityCalculator variant="full" />

          <div className="blog-content mx-auto mt-14 max-w-3xl text-foreground">
            <h2>How UAE gratuity is calculated</h2>
            <p>
              Under <a href={LABOUR_LAW_URL} target="_blank" rel="noopener noreferrer">Federal Decree-Law No. 33 of 2021, Article 51</a>,
              full-time private-sector employees who complete one year of continuous service are entitled to:
            </p>
            <ul>
              <li>21 days of basic salary for each of the first 5 years</li>
              <li>30 days of basic salary for each year after 5 years</li>
              <li>A pro rata amount for part years, once the first year is complete</li>
              <li>No more than two years&apos; basic salary in total</li>
            </ul>
            <p>The calculator follows four steps:</p>
            <ol>
              <li><strong>Daily rate:</strong> monthly basic salary ÷ 30 (or × 12 ÷ 365).</li>
              <li><strong>Service:</strong> start date to last working day, minus unpaid leave, counted by the day.</li>
              <li><strong>Gratuity days:</strong> (21 × years up to 5) + (30 × years after 5).</li>
              <li><strong>Amount:</strong> gratuity days × daily rate, then checked against the two-year cap.</li>
            </ol>

            <h2>Worked examples</h2>
            {EXAMPLES.map((ex) => (
              <div key={ex.title}>
                <h3>{ex.title}, basic {ex.salary}</h3>
                <ul>
                  {ex.steps.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                  <li>
                    Gratuity: <strong>{ex.total}</strong>
                  </li>
                </ul>
              </div>
            ))}
            <p>
              More examples, including part years, resignation and the two-year cap, are in our{" "}
              <Link href="/blog/gratuity-calculation-uae">step-by-step guide to UAE gratuity calculation</Link>.
            </p>

            <h2>Who this calculator doesn&apos;t cover</h2>
            <ul>
              <li>
                <strong>DIFC employees:</strong> gratuity is paid monthly into the DEWS savings plan instead of as a
                lump sum.
              </li>
              <li>
                <strong>The voluntary savings scheme:</strong> some mainland employers pay into an approved fund under{" "}
                <a href={VOLUNTARY_SCHEME_URL} target="_blank" rel="noopener noreferrer">Cabinet Resolution No. 96 of 2023</a>{" "}
                instead of paying gratuity.
              </li>
              <li>
                <strong>UAE and GCC nationals</strong> are generally covered by a pension scheme, and government
                employees follow separate rules.
              </li>
            </ul>

            <h2>Why your final settlement may be lower</h2>
            <p>
              Your employer can deduct amounts you owe, such as an unpaid salary advance. If you have a personal loan
              or credit card tied to your salary transfer, your bank may have arranged for your final settlement to
              go towards repaying it, so contact your bank before your last day. Unpaid leave and the ÷ 365 daily-rate
              method also lower the figure.
            </p>
            <p>
              Your settlement should also pay you for any annual leave you haven&apos;t taken, on basic salary. Work
              out that part with our <Link href={LEAVE_SALARY_CALCULATOR_PATH}>UAE leave salary calculator</Link>.
            </p>

            <h2>Questions about UAE gratuity</h2>
            {FAQ.map(({ q, a }) => (
              <div key={q}>
                <h3>{q}</h3>
                <p>{a}</p>
              </div>
            ))}

            <h2>Put your gratuity to work</h2>
            <p>
              A gratuity is often the biggest lump sum UAE residents receive. If you are between jobs, read how it
              fits with unemployment insurance in our <Link href="/blog/emergency-fund-uae">emergency fund guide</Link>.
              If you are staying, give it a job: set a{" "}
              <Link href="/features/financial-savings-goals">savings goal in Fixpenses</Link> and watch it grow.
            </p>
            <p>
              Moving home too? Check the most your landlord can raise the rent with our{" "}
              <Link href={RENT_INCREASE_CALCULATOR_PATH}>Dubai rent increase calculator</Link>.
            </p>

            <h2>Sources</h2>
            <ul>
              <li>
                <a href={LABOUR_LAW_URL} target="_blank" rel="noopener noreferrer">
                  UAE Government portal: end-of-service benefits for private-sector employees
                </a>
              </li>
              <li>
                <a href={VOLUNTARY_SCHEME_URL} target="_blank" rel="noopener noreferrer">
                  MOHRE: voluntary alternative end-of-service benefits scheme
                </a>
              </li>
            </ul>
            <p className="text-sm text-muted-foreground">
              Rules last checked {RULES_CHECKED}. This calculator gives an estimate for general information and is
              not legal or financial advice. Confirm your figure with your employer or MOHRE.
            </p>
          </div>
        </div>
      </main>
      <LandingFooter />
      <JsonLd data={[webApp, breadcrumbSchema([["Calculators", CALCULATORS_HUB_PATH], ["Gratuity calculator", GRATUITY_CALCULATOR_PATH]])]} />
    </div>
  );
}
