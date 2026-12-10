import type { ReactNode } from "react";
import GratuityCalculator from "@/components/calculators/GratuityCalculator";
import RentIncreaseCalculator from "@/components/calculators/RentIncreaseCalculator";
import InstallmentCostCalculator from "@/components/calculators/InstallmentCostCalculator";

/**
 * Interactive widgets rendered above a post's body, keyed by post slug.
 * Post bodies are sanitised HTML from the database, so widgets live here in code.
 * See docs/seo/PROGRESS.md for the planned widget list.
 */
export const POST_WIDGETS: Record<string, () => ReactNode> = {
  "gratuity-calculation-uae": () => <GratuityCalculator variant="compact" className="mt-0" />,
  "rent-cheques-dubai": () => <RentIncreaseCalculator variant="compact" className="mt-0" />,
  "tabby-vs-tamara-vs-bank-installments": () => <InstallmentCostCalculator variant="compact" className="mt-0" />,
  "0-installment-plans-uae": () => <InstallmentCostCalculator variant="compact" className="mt-0" />,
};
