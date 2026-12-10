import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import LandingNav from "@/components/LandingNav";
import LandingFooter from "@/components/LandingFooter";
import JsonLd from "@/components/JsonLd";
import { CALCULATORS, CALCULATORS_HUB_PATH } from "@/lib/calculators/registry";
import { SITE_URL, SITE_NAME, DEFAULT_OG_IMAGE } from "@/lib/seo";
import { breadcrumbSchema } from "@/lib/structured-data";

const PAGE_URL = `${SITE_URL}${CALCULATORS_HUB_PATH}`;
const TITLE = "Free UAE Money Calculators";
const DESCRIPTION =
  "Free calculators for life in the UAE: gratuity, final settlement, leave salary, overtime, unemployment insurance, zakat, loans and DBR, installment plans, VAT and the maximum Dubai rent increase allowed at renewal.";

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

export default function CalculatorsPage() {
  const itemList = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: TITLE,
    itemListElement: CALCULATORS.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.name,
      url: `${SITE_URL}${c.path}`,
    })),
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <LandingNav />
      <main id="main" className="flex-1">
        <header className="border-b border-[#1a9e5c]/15 bg-[#eaf7f0] dark:bg-[#0c2418]">
          <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
            <nav aria-label="Breadcrumb" className="mb-4 text-sm text-muted-foreground">
              <Link href="/" className="hover:text-[#1a9e5c]">Home</Link>
              <span aria-hidden> / </span>
              <span className="text-foreground">Calculators</span>
            </nav>
            <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">UAE Money Calculators</h1>
            <p className="mt-4 max-w-3xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Free tools for the money questions UAE residents ask most. Each one shows its working and links to the
              official source, so you can check the result.
            </p>
          </div>
        </header>

        <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {CALCULATORS.map((c) => (
              <li key={c.path}>
                <Link
                  href={c.path}
                  className="group flex h-full flex-col overflow-hidden rounded-2xl border border-[#1a9e5c]/25 bg-background shadow-sm transition-colors hover:border-[#1a9e5c]"
                >
                  <div className="aspect-[1200/630] overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element -- static 1200x630 JPEG, same as blog cards */}
                    <img
                      src={c.image}
                      alt=""
                      width={1200}
                      height={630}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                    />
                  </div>
                  <div className="flex flex-1 flex-col p-6">
                    <h2 className="text-lg font-bold text-foreground">{c.name}</h2>
                    <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">{c.description}</p>
                    <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[#1a9e5c]">
                      Open calculator <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </main>
      <LandingFooter />
      <JsonLd data={[itemList, breadcrumbSchema([["Calculators", CALCULATORS_HUB_PATH]])]} />
    </div>
  );
}
