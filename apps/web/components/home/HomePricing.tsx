import { PLAN_LIMITS } from "@/lib/plans";
import { PRICES, TRIAL_COPY } from "@/lib/pricing";
import PricingBoard, { type PlanCard } from "./PricingBoard";

const count = (n: number | null, noun: string) =>
  n === null ? `Unlimited ${noun}s` : `${n} ${noun}${n === 1 ? "" : "s"}`;

/** Server wrapper: limits come from lib/plans.ts, prices from lib/pricing.ts. */
export default function HomePricing() {
  const { free, pro, premium } = PLAN_LIMITS;
  const plans: PlanCard[] = [
    {
      id: "starter",
      name: "Starter",
      description: "For getting started with a single card and account.",
      price: null,
      features: [
        count(free.creditCards, "credit card"),
        count(free.bankAccounts, "bank account"),
        `${free.transactionsPerMonth} transactions per month`,
      ],
    },
    {
      id: "pro",
      name: "Pro",
      description: "For tracking more than one card or bank account.",
      price: PRICES.pro,
      featured: true,
      features: [
        count(pro.creditCards, "credit card").replace("credit cards", "cards"),
        count(pro.bankAccounts, "bank account"),
        pro.transactionsPerMonth === null ? "Unlimited transactions" : `${pro.transactionsPerMonth} transactions per month`,
      ],
    },
    {
      id: "premium",
      name: "Premium",
      description: "For keeping an export of your transaction history.",
      price: PRICES.premium,
      features: ["Everything in Pro", ...(premium.csvExport ? ["CSV export of all transactions"] : [])],
    },
  ];
  return <PricingBoard plans={plans} trial={TRIAL_COPY} />;
}
