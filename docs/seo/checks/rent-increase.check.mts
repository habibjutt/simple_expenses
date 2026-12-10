// Run from repo root: node docs/seo/checks/rent-increase.check.mts
// Checks lib/calculators/rent-increase.ts against the Decree 43/2013 bands.
import { calculateRentIncrease } from "../../../apps/web/lib/calculators/rent-increase.ts";

type Expect = { pct?: number; newRent?: number; deadline?: string; error?: string };
const cases: [string, Parameters<typeof calculateRentIncrease>[0], Expect][] = [
  ["at average", { currentRent: 100000, averageRent: 100000 }, { pct: 0, newRent: 100000 }],
  ["above average", { currentRent: 120000, averageRent: 100000 }, { pct: 0, newRent: 120000 }],
  ["5% below", { currentRent: 95000, averageRent: 100000 }, { pct: 0 }],
  ["exactly 10% below (DLD: no increase)", { currentRent: 90000, averageRent: 100000 }, { pct: 0, newRent: 90000 }],
  ["just over 10% below", { currentRent: 89990, averageRent: 100000 }, { pct: 5 }],
  ["15% below", { currentRent: 85000, averageRent: 100000 }, { pct: 5, newRent: 89250 }],
  ["exactly 20% below", { currentRent: 80000, averageRent: 100000 }, { pct: 5, newRent: 84000 }],
  ["25% below", { currentRent: 75000, averageRent: 100000 }, { pct: 10, newRent: 82500 }],
  ["exactly 30% below", { currentRent: 70000, averageRent: 100000 }, { pct: 10, newRent: 77000 }],
  ["35% below", { currentRent: 65000, averageRent: 100000 }, { pct: 15, newRent: 74750 }],
  ["exactly 40% below", { currentRent: 60000, averageRent: 100000 }, { pct: 15, newRent: 69000 }],
  ["50% below", { currentRent: 50000, averageRent: 100000 }, { pct: 20, newRent: 60000 }],
  ["float boundary 10% (63,000 vs 70,000)", { currentRent: 63000, averageRent: 70000 }, { pct: 0 }],
  ["notice deadline", { currentRent: 85000, averageRent: 100000, contractEnd: "2027-03-31" }, { deadline: "2026-12-31" }],
  ["bad date", { currentRent: 85000, averageRent: 100000, contractEnd: "2027-02-30" }, { error: "invalid-date" }],
  ["zero rent", { currentRent: 0, averageRent: 100000 }, { error: "invalid-current" }],
  ["zero average", { currentRent: 1000, averageRent: 0 }, { error: "invalid-average" }],
];

let fail = 0;
for (const [name, input, exp] of cases) {
  const r = calculateRentIncrease(input);
  let pass = true;
  if (exp.error) pass = !r.ok && r.error === exp.error;
  else if (!r.ok) pass = false;
  else {
    if (exp.pct !== undefined && r.result.maxIncreasePercent !== exp.pct) pass = false;
    if (exp.newRent !== undefined && Math.abs(r.result.maxNewRent - exp.newRent) > 0.01) pass = false;
    if (exp.deadline !== undefined && r.result.noticeDeadline !== exp.deadline) pass = false;
  }
  if (!pass) fail++;
  console.log(
    pass ? "PASS" : "FAIL",
    name,
    "→",
    r.ok ? `gap ${r.result.gapPercent}% → +${r.result.maxIncreasePercent}% → ${r.result.maxNewRent}${r.result.noticeDeadline ? `, notice by ${r.result.noticeDeadline}` : ""}` : r.error,
  );
}
console.log(fail ? `${fail} FAILED` : "ALL PASS");
