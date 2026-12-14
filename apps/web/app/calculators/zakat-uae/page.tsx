import type { Metadata } from "next";
import Link from "next/link";
import LandingNav from "@/components/LandingNav";
import LandingFooter from "@/components/LandingFooter";
import JsonLd from "@/components/JsonLd";
import CalculatorHeader from "@/components/calculators/CalculatorHeader";
import RelatedCalculators from "@/components/calculators/RelatedCalculators";
import ZakatCalculator from "@/components/calculators/ZakatCalculator";
import { GOLD_NISAB_GRAMS, SILVER_NISAB_GRAMS, ZAKAT_CALCULATOR_PATH } from "@/lib/calculators/zakat";
import { CALCULATORS_HUB_PATH } from "@/lib/calculators/registry";
import { SITE_URL, SITE_NAME } from "@/lib/seo";
import { breadcrumbSchema, ORGANIZATION_ID } from "@/lib/structured-data";

/** Update whenever the rules on this page are re-checked. */
const RULES_CHECKED = "10 December 2026";

const IMAGE = {
  url: "/images/calculators/zakat-uae.jpg",
  width: 1200,
  height: 630,
  alt: "UAE Zakat Calculator: free, with every step shown",
};

const PAGE_URL = `${SITE_URL}${ZAKAT_CALCULATOR_PATH}`;
const TITLE = "Zakat Calculator UAE 2027";
const DESCRIPTION =
  "Free UAE zakat calculator. Add your cash, gold by karat, silver and investments, deduct debts due, and check them against the nisab to see the 2.5% zakat due.";

const AWQAF_URL = "https://www.awqaf.gov.ae/en";
const KT_GUIDE_URL = "https://www.khaleejtimes.com/ramadan/zakat-calculator";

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
    title: "Savings with a card balance due",
    steps: [
      "Cash and bank: AED 50,000; credit card due: AED 5,000",
      "Net wealth: 50,000 − 5,000 = AED 45,000",
      "Nisab: 85 g × AED 400 = AED 34,000, so zakat is due",
      "45,000 × 2.5%",
    ],
    total: "AED 1,125",
  },
  {
    title: "100 g of 21K gold",
    steps: ["Pure gold: 100 × 21 ÷ 24 = 87.5 g", "Value: 87.5 × AED 400 = AED 35,000", "35,000 × 2.5%"],
    total: "AED 875",
  },
  {
    title: "AED 20,000 in savings, gold or silver nisab",
    steps: [
      "Gold nisab: AED 34,000, so no zakat is due on the gold standard",
      "Silver nisab: 595 g × AED 5 = AED 2,975, so zakat is due on the silver standard",
      "20,000 × 2.5%",
    ],
    total: "AED 0 or AED 500, depending on the standard",
  },
];

const FAQ = [
  {
    q: "What is the nisab in the UAE?",
    a: "UAE Awqaf sets the nisab at 85 grams of pure gold, or 595 grams of silver. For cash and trading assets, Awqaf uses the value of 85 grams of gold, so the amount in dirhams changes with the gold price. Multiply 85 by today's 24K price per gram to get it.",
  },
  {
    q: "Should I use the gold or silver nisab?",
    a: "Awqaf uses gold for cash and trading assets. Some scholars, especially in the Hanafi school, prefer the silver standard for cash because its lower threshold means more people pay. Follow your own school or ask a scholar, then choose that standard in the calculator.",
  },
  {
    q: "Is zakat due on gold jewellery I wear?",
    a: "Scholars differ. Many say gold held as savings or beyond normal use should be included, and some exempt jewellery worn regularly. Enter only the gold you've decided zakat is due on.",
  },
  {
    q: "Do debts reduce my zakat?",
    a: "Debts that are due now, such as a credit card balance or this month's loan payment, can usually be deducted before checking the nisab. Not every liability counts, for example the full remaining balance of a long-term loan, so ask a scholar if you have large debts.",
  },
  {
    q: "Is zakat due on my home, car and furniture?",
    a: "No. Things you own for your own use, like the home you live in, your car and household items, aren't zakatable. Property you hold to sell is treated as trade goods, and rental income is assessed separately.",
  },
  {
    q: "Do I have to pay zakat in Ramadan?",
    a: "No. Zakat is due when a full lunar year (hawl) has passed since your wealth reached the nisab, which may fall at any time of year. Many people choose to work it out and pay in Ramadan.",
  },
  {
    q: "Is zakat the same as zakat al-fitr?",
    a: "No. Zakat al-fitr is a separate, small payment made for each family member before the Eid al-Fitr prayer. This calculator covers zakat on wealth only.",
  },
  {
    q: "Where can I pay zakat in the UAE?",
    a: "Through official channels such as the UAE Zakat Fund, the General Authority of Islamic Affairs, Endowments and Zakat (Awqaf) and its app, the national zakat platform, or licensed UAE charities. Using an official channel helps make sure your zakat reaches eligible recipients.",
  },
];

export default function ZakatCalculatorPage() {
  const webApp = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    "@id": `${PAGE_URL}#calculator`,
    name: "UAE Zakat Calculator",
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
        <CalculatorHeader crumb="Zakat" title="UAE Zakat Calculator" image={IMAGE.url} imageAlt={IMAGE.alt}>
          Zakat is 2.5% of your zakatable wealth (cash, gold, silver, investments and trade goods, minus debts due
          now) once it has stayed above the nisab for a full lunar year. In the UAE, Awqaf sets the nisab at the
          value of {GOLD_NISAB_GRAMS} grams of gold. Enter today&apos;s gold price and what you own below.
        </CalculatorHeader>

        <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
          <ZakatCalculator />

          <div className="blog-content mx-auto mt-14 max-w-3xl text-foreground">
            <h2>How zakat is calculated</h2>
            <ol>
              <li>
                <strong>Add up what you own:</strong> cash and bank balances, gold and silver at today&apos;s price,
                shares and funds at market value, goods held for sale, and money owed to you that you expect to get
                back.
              </li>
              <li>
                <strong>Take away debts due now,</strong> such as a credit card balance or a bill you have to pay.
              </li>
              <li>
                <strong>Check the nisab:</strong> {GOLD_NISAB_GRAMS} g of gold × today&apos;s 24K price per gram (or{" "}
                {SILVER_NISAB_GRAMS} g of silver × the silver price).
              </li>
              <li>
                <strong>Pay 2.5%</strong> of the total if it&apos;s at or above the nisab and has been for a full
                lunar year.
              </li>
            </ol>
            <p>
              Gold is valued by how much pure gold it contains: grams × karat ÷ 24 × the 24K price. 22K gold is about
              92% pure, 21K is 87.5% and 18K is 75%.
            </p>

            <h2>Worked examples</h2>
            <p>These use example prices of AED 400 a gram for 24K gold and AED 5 a gram for silver, not today&apos;s rates.</p>
            {EXAMPLES.map((ex) => (
              <div key={ex.title}>
                <h3>{ex.title}</h3>
                <ul>
                  {ex.steps.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                  <li>
                    Zakat: <strong>{ex.total}</strong>
                  </li>
                </ul>
              </div>
            ))}

            <h2>What counts and what doesn&apos;t</h2>
            <table>
              <thead>
                <tr>
                  <th>Usually included</th>
                  <th>Usually not included</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Cash at home and in bank accounts</td>
                  <td>The home you live in</td>
                </tr>
                <tr>
                  <td>Gold and silver held as savings</td>
                  <td>Your car, furniture and personal belongings</td>
                </tr>
                <tr>
                  <td>Shares and investment funds</td>
                  <td>Money you&apos;ve already spent or that&apos;s due on bills now</td>
                </tr>
                <tr>
                  <td>Goods held for sale and money owed to you</td>
                  <td>Wealth below the nisab or held for less than a lunar year</td>
                </tr>
              </tbody>
            </table>
            <p>
              Shares can be treated differently depending on whether you bought them to trade or to hold, and rental
              property follows its own rules, so check those with a scholar if they&apos;re a big part of your
              wealth.
            </p>

            <h2>Questions about zakat in the UAE</h2>
            {FAQ.map(({ q, a }) => (
              <div key={q}>
                <h3>{q}</h3>
                <p>{a}</p>
              </div>
            ))}

            <h2>Plan for Ramadan</h2>
            <p>
              Ramadan and Eid bring extra spending on top of zakat: iftars, gifts, Eid clothes and often travel. Put
              money aside each month with a{" "}
              <Link href="/features/financial-savings-goals">savings goal in Fixpenses</Link>, or read how{" "}
              <Link href="/blog/sinking-funds-uae-rent-cheques-school-fees">sinking funds</Link> spread big yearly
              costs out. More tools are on our <Link href={CALCULATORS_HUB_PATH}>calculators page</Link>.
            </p>

            <h2>Sources</h2>
            <ul>
              <li>
                <a href={AWQAF_URL} target="_blank" rel="noopener noreferrer">
                  General Authority of Islamic Affairs, Endowments and Zakat (UAE Awqaf)
                </a>
              </li>
              <li>
                <a href={KT_GUIDE_URL} target="_blank" rel="noopener noreferrer">
                  Khaleej Times: zakat in the UAE, citing UAE Awqaf and Dar Al Ber Society
                </a>
              </li>
            </ul>
            <p className="text-sm text-muted-foreground">
              Rules last checked {RULES_CHECKED}. This calculator gives an estimate for general guidance and is not a
              religious ruling or financial advice. For your own situation, ask a qualified scholar or the Awqaf fatwa
              service.
            </p>
          </div>
        </div>
        <RelatedCalculators current={ZAKAT_CALCULATOR_PATH} />
      </main>
      <LandingFooter />
      <JsonLd
        data={[
          webApp,
          breadcrumbSchema([
            ["Calculators", CALCULATORS_HUB_PATH],
            ["Zakat calculator", ZAKAT_CALCULATOR_PATH],
          ]),
        ]}
      />
    </div>
  );
}
