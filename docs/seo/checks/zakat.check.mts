// Run from repo root: node docs/seo/checks/zakat.check.mts
// Checks lib/calculators/zakat.ts: 2.5%, nisab 85 g gold / 595 g silver, gold by purity, debts deducted.
import { calculateZakat } from "../../../apps/web/lib/calculators/zakat.ts";

let fail = 0;
function check(name: string, actual: unknown, expected: unknown) {
  const pass = JSON.stringify(actual) === JSON.stringify(expected);
  if (!pass) fail++;
  console.log(`${pass ? "PASS" : "FAIL"} ${name}${pass ? "" : ` → got ${JSON.stringify(actual)}, want ${JSON.stringify(expected)}`}`);
}
type In = Parameters<typeof calculateZakat>[0];
const base: In = {
  nisabBasis: "gold", goldPricePerGram: 400, silverPricePerGram: 5, cash: 0, goldGrams: {},
  silverGrams: 0, investments: 0, tradeGoods: 0, receivables: 0, debts: 0,
};
const run = (o: Partial<In>) => {
  const r = calculateZakat({ ...base, ...o });
  return r.ok ? { net: r.result.netWealth, nisab: r.result.nisabValue, due: r.result.dueAboveNisab, zakat: r.result.zakat } : r.error;
};

// Example prices: 24K gold AED 400/g → nisab 34,000; silver AED 5/g → nisab 2,975
check("cash 50,000 − debts 5,000", run({ cash: 50000, debts: 5000 }), { net: 45000, nisab: 34000, due: true, zakat: 1125 });
check("exactly at nisab", run({ cash: 34000 }), { net: 34000, nisab: 34000, due: true, zakat: 850 });
check("just below nisab", run({ cash: 33999 }), { net: 33999, nisab: 34000, due: false, zakat: 0 });
check("20,000 savings, gold nisab", run({ cash: 20000 }), { net: 20000, nisab: 34000, due: false, zakat: 0 });
check("20,000 savings, silver nisab", run({ cash: 20000, nisabBasis: "silver" }), { net: 20000, nisab: 2975, due: true, zakat: 500 });
// 100 g of 21K = 87.5 g pure × 400 = 35,000 → 875
check("100 g 21K gold", run({ goldGrams: { 21: 100 } }), { net: 35000, nisab: 34000, due: true, zakat: 875 });
// 50 g 22K (45.833 g) + 40 g 18K (30 g) = 75.833 g × 400 = 30,333.33; + cash 10,000 = 40,333.33 → 1,008.33
check("mixed karats + cash", run({ goldGrams: { 22: 50, 18: 40 }, cash: 10000 }), { net: 40333.33, nisab: 34000, due: true, zakat: 1008.33 });
check("silver 700 g", run({ silverGrams: 700, nisabBasis: "silver" }), { net: 3500, nisab: 2975, due: true, zakat: 87.5 });
check("all asset types", run({ cash: 10000, investments: 20000, tradeGoods: 5000, receivables: 5000 }), { net: 40000, nisab: 34000, due: true, zakat: 1000 });
check("debts above assets", run({ cash: 10000, debts: 20000 }), { net: 0, nisab: 34000, due: false, zakat: 0 });
check("silver nisab without gold price", run({ nisabBasis: "silver", goldPricePerGram: 0, cash: 5000 }), { net: 5000, nisab: 2975, due: true, zakat: 125 });
check("gold nisab needs gold price", run({ goldPricePerGram: 0, cash: 5000 }), "invalid-gold-price");
check("silver held needs silver price", run({ silverPricePerGram: 0, silverGrams: 10, cash: 5000 }), "invalid-silver-price");
check("negative amount", run({ cash: -1 }), "invalid-amount");
check("nothing entered", run({}), "nothing-entered");

console.log(fail ? `${fail} FAILED` : "ALL PASS");
if (fail) process.exit(1);
