import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { Calculator } from "@/lib/calculators/registry";

type Props = {
  calculator: Calculator;
  /** Heading level for the name, so it fits the page's outline. */
  heading: "h2" | "h3";
};

/** Image card linking to a calculator; used on the hub and in "Related calculators". */
export default function CalculatorCard({ calculator, heading: Heading }: Props) {
  return (
    <Link
      href={calculator.path}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-[#1a9e5c]/25 bg-background shadow-sm transition-colors hover:border-[#1a9e5c]"
    >
      <div className="aspect-[1200/630] overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element -- static 1200x630 JPEG, same as blog cards */}
        <img
          src={calculator.image}
          alt=""
          width={1200}
          height={630}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
        />
      </div>
      <div className="flex flex-1 flex-col p-6">
        <Heading className="text-lg font-bold text-foreground">{calculator.name}</Heading>
        <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">{calculator.description}</p>
        <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[#1a9e5c]">
          Open calculator <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
        </span>
      </div>
    </Link>
  );
}
