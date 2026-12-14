import Link from "next/link";
import CalculatorCard from "@/components/calculators/CalculatorCard";
import { CALCULATORS_HUB_PATH, relatedCalculators, type CalculatorPath } from "@/lib/calculators/registry";

/** Cards at the bottom of a calculator page, linking to the calculators people need next. */
export default function RelatedCalculators({ current }: { current: CalculatorPath }) {
  return (
    <section aria-labelledby="related-calculators" className="border-t border-[#1a9e5c]/15">
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="related-calculators" className="text-2xl font-bold tracking-tight text-foreground">
            Related calculators
          </h2>
          <Link href={CALCULATORS_HUB_PATH} className="text-sm font-semibold text-[#1a9e5c] hover:underline">
            All calculators
          </Link>
        </div>
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {relatedCalculators(current).map((c) => (
            <li key={c.path}>
              <CalculatorCard calculator={c} heading="h3" />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
