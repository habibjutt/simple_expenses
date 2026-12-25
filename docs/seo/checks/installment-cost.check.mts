// Run from repo root: node docs/seo/checks/installment-cost.check.mts
// Checks lib/calculators/installment-cost.ts against the worked example in
// /blog/tabby-vs-tamara-vs-bank-installments and an independent Newton's-method rate calculation.
import { calculatePlanCost } from "../../../apps/web/lib/calculators/installment-cost.ts";

let fail = 0;
function check(name: string, actual: unknown, expected: unknown) {
  const pass = JSON.stringify(actual) === JSON.stringify(expected);
  if (!pass) fail++;
  console.log(`${pass ? "PASS" : "FAIL"} ${name}${pass ? "" : ` → got ${JSON.stringify(actual)}, want ${JSON.stringify(expected)}`}`);
}
const base = { price: 2400, payments: 4, fee: 0, firstPaymentAtCheckout: true, cashbackPercent: 1, loseRewards: false };
const run = (o: Record<string, unknown>) => {
  const r = calculatePlanCost({ ...base, ...o } as Parameters<typeof calculatePlanCost>[0]);
  return r.ok
    ? { each: r.result.installment, lost: r.result.rewardsLost, extra: r.result.extraCost, pct: r.result.costPercent, apr: r.result.aprPercent }
    : r.error;
};

// Blog example: AED 2,400 phone, 1% cashback card.
check("Pay in 4, no fee, keeps rewards: costs nothing", run({}), { each: 600, lost: 0, extra: 0, pct: 0, apr: null });
// Bank 12 months: AED 51.45 fee + AED 24 cashback lost = AED 75.45 ("about AED 75" in the post).
check(
  "bank 0% plan, 12 months",
  run({ payments: 12, fee: 51.45, firstPaymentAtCheckout: false, loseRewards: true }),
  { each: 200, lost: 24, extra: 75.45, pct: 3.1, apr: 5.9 },
);
check(
  "bank plan, rewards kept",
  run({ payments: 12, fee: 51.45, firstPaymentAtCheckout: false }),
  { each: 200, lost: 0, extra: 51.45, pct: 2.1, apr: 4 },
);
// Tamara split in 4 with 1% fee + 5% VAT (key facts statement, April 2026): Newton gives 8.5%.
check("split in 4 with 1% fee plus VAT", run({ fee: 25.2 }), { each: 600, lost: 0, extra: 25.2, pct: 1, apr: 8.5 });
// BNPL 12 payments, first at checkout, AED 120 service fee: Newton gives 11.4%.
check("BNPL 12 months with AED 120 fee", run({ payments: 12, fee: 120 }), { each: 200, lost: 0, extra: 120, pct: 5, apr: 11.4 });
// Same fee hurts more on a shorter, smaller plan: 6 × 200 on 1,200, Newton gives 15.2%.
check(
  "bank 6 months on AED 1,200",
  run({ price: 1200, payments: 6, fee: 51.45, firstPaymentAtCheckout: false, cashbackPercent: 0, loseRewards: true }),
  { each: 200, lost: 0, extra: 51.45, pct: 4.3, apr: 15.2 },
);
check("rounding to fils", run({ price: 1000, payments: 3 }), { each: 333.33, lost: 0, extra: 0, pct: 0, apr: null });
check("single payment at checkout borrows nothing", run({ payments: 1, fee: 10 }), { each: 2400, lost: 0, extra: 10, pct: 0.4, apr: null });

// Validation
check("no price", run({ price: 0 }), "invalid-price");
check("fractional payments", run({ payments: 2.5 }), "invalid-payments");
check("too many payments", run({ payments: 49 }), "invalid-payments");
check("negative fee", run({ fee: -1 }), "invalid-fee");
check("silly cashback", run({ cashbackPercent: 50 }), "invalid-cashback");

console.log(fail ? `\n${fail} FAILED` : "\nALL PASS");
if (fail) process.exit(1);
