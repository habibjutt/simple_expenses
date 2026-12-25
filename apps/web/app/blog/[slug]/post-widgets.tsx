import type { ReactNode } from "react";
import GratuityCalculator from "@/components/calculators/GratuityCalculator";
import RentIncreaseCalculator from "@/components/calculators/RentIncreaseCalculator";
import InstallmentCostCalculator from "@/components/calculators/InstallmentCostCalculator";

/**
 * Interactive widgets keyed by post slug, rendered above the post's body
 * unless the slug is in WIDGET_AFTER_INTRO.
 * Post bodies are sanitised HTML from the database, so widgets live here in code.
 * See docs/seo/PROGRESS.md for the planned widget list.
 */
export const POST_WIDGETS: Record<string, () => ReactNode> = {
  "gratuity-calculation-uae": () => <GratuityCalculator variant="compact" className="mt-0" />,
  "rent-cheques-dubai": () => <RentIncreaseCalculator variant="compact" className="mt-0" />,
  "tabby-vs-tamara-vs-bank-installments": () => <InstallmentCostCalculator variant="compact" className="mt-0" />,
  "0-installment-plans-uae": () => <InstallmentCostCalculator variant="compact" className="mt-0" />,
};

/** Posts whose intro answers the question directly: the widget goes after it, before the first heading. */
export const WIDGET_AFTER_INTRO = new Set(["tabby-vs-tamara-vs-bank-installments"]);
