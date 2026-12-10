import type { Metadata } from "next";
import Link from "next/link";
import LandingNav from "@/components/LandingNav";
import LandingFooter from "@/components/LandingFooter";
import JsonLd from "@/components/JsonLd";
import RentIncreaseCalculator from "@/components/calculators/RentIncreaseCalculator";
import {
  DLD_RENTAL_INDEX_URL,
  RENT_INCREASE_BANDS,
  RENT_INCREASE_CALCULATOR_PATH,
} from "@/lib/calculators/rent-increase";
import { GRATUITY_CALCULATOR_PATH } from "@/lib/calculators/gratuity";
import { CALCULATORS_HUB_PATH } from "@/lib/calculators/registry";
import { SITE_URL, SITE_NAME, DEFAULT_OG_IMAGE } from "@/lib/seo";
import { breadcrumbSchema, ORGANIZATION_ID } from "@/lib/structured-data";

/** Update whenever the rules on this page are re-checked against the law. */
const RULES_CHECKED = "10 December 2026";

const PAGE_URL = `${SITE_URL}${RENT_INCREASE_CALCULATOR_PATH}`;
const TITLE = "Dubai Rent Increase Calculator 2026 (RERA)";
const DESCRIPTION =
  "Free Dubai rent increase calculator. Compare your rent with the DLD rental index average to see the maximum increase allowed at renewal and your 90-day notice date.";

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
  {
    title: "Rent close to the average",
    steps: ["Current rent AED 95,000, average AED 100,000", "Gap: 5% below average"],
    total: "No increase allowed",
  },
  {
    title: "Rent 15% below the average",
    steps: ["Current rent AED 85,000, average AED 100,000", "Gap: 15% below, so the cap is 5%", "85,000 × 5% = AED 4,250"],
    total: "New rent up to AED 89,250",
  },
  {
    title: "Rent 45% below the average",
    steps: ["Current rent AED 55,000, average AED 100,000", "Gap: 45% below, so the cap is 20%", "55,000 × 20% = AED 11,000"],
    total: "New rent up to AED 66,000",
  },
];

const FAQ = [
  {
    q: "How much can a landlord increase rent in Dubai?",
    a: "Between 0% and 20% at renewal, depending on how far your rent is below the average for similar units on the DLD rental index. If your rent is within 10% of the average, or above it, no increase is allowed.",
  },
  {
    q: "How much notice must my landlord give for a rent increase?",
    a: "At least 90 days' written notice before the contract ends. If the notice comes later than that, the increase can't apply at this renewal, though the landlord can raise it with proper notice before the next one.",
  },
  {
    q: "Where do I find the average rent for my building?",
    a: "Use the official DLD rental index calculator on the Dubai Land Department website or in the Dubai REST app. Enter your contract details (area, building, unit type and bedrooms) and it shows the average rent and the increase allowed.",
  },
  {
    q: "What changed with the Smart Rental Index?",
    a: "Since January 2025, the DLD's Smart Rental Index rates buildings by quality and compares rents with similar units in buildings of a similar rating, instead of by area alone. The increase bands themselves didn't change.",
  },
  {
    q: "What if my rent is exactly 10% below the average?",
    a: "The DLD calculator's table treats exactly 10% as no increase, and this calculator follows it. Some news reports phrase the first band as 'less than 10%', so if your gap sits right on a boundary, check the DLD calculator for the official result.",
  },
  {
    q: "Does this apply in free zones and other emirates?",
    a: "These rules cover rental properties across Dubai, including most free zones. Abu Dhabi, Sharjah and the other emirates have their own rent laws, so this calculator doesn't apply there.",
  },
  {
    q: "What can I do if my landlord asks for more than the cap?",
    a: "Show them the DLD calculator result. If you can't agree, you can file a case with the Rental Disputes Centre in Dubai. Keep paying your current rent while the case is open.",
  },
];

export default function RentIncreaseCalculatorPage() {
  const webApp = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    "@id": `${PAGE_URL}#calculator`,
    name: "Dubai Rent Increase Calculator",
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
              <span className="text-foreground">Dubai rent increase</span>
            </nav>
            <h1 className="text-balance text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl lg:text-[2.75rem] lg:leading-[1.12]">
              Dubai Rent Increase Calculator
            </h1>
            <p className="mt-4 max-w-3xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              In Dubai, your landlord can raise the rent at renewal by 0% to 20%, depending on how far your current
              rent is below the average for similar units on the Dubai Land Department rental index. They must also
              give you 90 days&apos; written notice. Enter your rent and the DLD average below to see your maximum
              increase.
            </p>
          </div>
        </header>

        <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
          <RentIncreaseCalculator variant="full" />

          <div className="blog-content mx-auto mt-14 max-w-3xl text-foreground">
            <h2>How the Dubai rent increase cap works</h2>
            <p>
              Dubai Decree No. 43 of 2013 links the increase allowed at renewal to the gap between your current rent
              and the average rent for a similar unit:
            </p>
            <table>
              <thead>
                <tr>
                  <th>Your rent compared with the average</th>
                  <th>Maximum increase</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>At or above the average</td>
                  <td>0%</td>
                </tr>
                {RENT_INCREASE_BANDS.map((b) => (
                  <tr key={b.label}>
                    <td>{b.label}</td>
                    <td>{b.increase}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p>The calculator follows three steps:</p>
            <ol>
              <li><strong>Gap:</strong> (average rent − current rent) ÷ average rent × 100.</li>
              <li><strong>Band:</strong> find the gap in the table above to get the maximum increase.</li>
              <li><strong>New rent:</strong> current rent × (1 + maximum increase).</li>
            </ol>
            <p>
              The increase is a ceiling, not an automatic rise. Your landlord can ask for less, and you can negotiate.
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
                    Result: <strong>{ex.total}</strong>
                  </li>
                </ul>
              </div>
            ))}

            <h2>Finding the average rent</h2>
            <p>
              The average comes from the{" "}
              <a href={DLD_RENTAL_INDEX_URL} target="_blank" rel="noopener noreferrer">official DLD rental index calculator</a>,
              also in the Dubai REST app. Since January 2025 it uses the Smart Rental Index, which rates
              each building by quality and compares your rent with similar units in similarly rated buildings. The
              bands in the table didn&apos;t change; only the way the average is set did.
            </p>
            <p>
              The DLD calculator shows the allowed increase itself. Use this page to understand the result, check
              your notice date and plan the new cheques.
            </p>

            <h2>The 90-day notice rule</h2>
            <p>
              A landlord who wants to change any term of the contract at renewal, including the rent, must tell you in
              writing at least 90 days before the contract ends. Add your contract end date to the calculator to see
              that deadline. If notice arrives later, the increase can&apos;t apply at this renewal.
            </p>

            <h2>Questions about Dubai rent increases</h2>
            {FAQ.map(({ q, a }) => (
              <div key={q}>
                <h3>{q}</h3>
                <p>{a}</p>
              </div>
            ))}

            <h2>Plan for your next rent cheque</h2>
            <p>
              Fewer cheques usually means a lower rent, but a bigger payment at once. Our guide to{" "}
              <Link href="/blog/rent-cheques-dubai">1 vs 4 vs 12 rent cheques</Link> compares the real cost, and{" "}
              <Link href="/blog/sinking-funds-uae-rent-cheques-school-fees">sinking funds for rent and school fees</Link>{" "}
              shows how to save for each one. You can track it with a{" "}
              <Link href="/features/financial-savings-goals">savings goal in Fixpenses</Link>.
            </p>
            <p>
              Changing jobs as well as homes? Our <Link href={GRATUITY_CALCULATOR_PATH}>UAE gratuity calculator</Link>{" "}
              shows what your end-of-service pay should be.
            </p>

            <h2>Sources</h2>
            <ul>
              <li>
                <a href={DLD_RENTAL_INDEX_URL} target="_blank" rel="noopener noreferrer">
                  Dubai Land Department: rental index calculator
                </a>
              </li>
              <li>Dubai Decree No. 43 of 2013 determining rent increases for real estate in the Emirate of Dubai</li>
              <li>Dubai Law No. 26 of 2007 regulating relations between landlords and tenants, as amended by Law No. 33 of 2008</li>
            </ul>
            <p className="text-sm text-muted-foreground">
              Rules last checked {RULES_CHECKED}. This calculator gives an estimate for general information and is
              not legal advice. The DLD rental index calculator gives the official figure.
            </p>
          </div>
        </div>
      </main>
      <LandingFooter />
      <JsonLd
        data={[
          webApp,
          breadcrumbSchema([
            ["Calculators", CALCULATORS_HUB_PATH],
            ["Dubai rent increase calculator", RENT_INCREASE_CALCULATOR_PATH],
          ]),
        ]}
      />
    </div>
  );
}
