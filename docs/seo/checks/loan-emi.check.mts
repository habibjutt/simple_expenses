// Run from repo root: node docs/seo/checks/loan-emi.check.mts
// Expected values come from an independent Python calculation (Newton's method for rates).
import { calculateLoan } from "../../../apps/web/lib/calculators/loan-emi.ts";
let fail = 0;
function check(name: string, actual: unknown, expected: unknown) {
  const pass = JSON.stringify(actual) === JSON.stringify(expected);
  if (!pass) fail++;
  console.log(`${pass ? "PASS" : "FAIL"} ${name}${pass ? "" : ` → got ${JSON.stringify(actual)}, want ${JSON.stringify(expected)}`}`);
}
const run = (amount: number, ratePercent: number, rateType: "reducing" | "flat", months: number) => {
  const r = calculateLoan({ amount, ratePercent, rateType, months });
  return r.ok ? r.result : r.error;
};
const pick = (r: ReturnType<typeof run>) =>
  typeof r === "string" ? r : { emi: r.emi, interest: r.totalInterest, reducing: r.reducingRatePercent, flat: r.flatRatePercent };

check("100k at 6% reducing, 48 months", pick(run(100000, 6, "reducing", 48)), { emi: 2348.5, interest: 12728.14, reducing: 6, flat: 3.18 });
check("100k at 3% flat, 48 months", pick(run(100000, 3, "flat", 48)), { emi: 2333.33, interest: 12000, reducing: 5.67, flat: 3 });
check("car 80k at 2.5% flat, 60 months", pick(run(80000, 2.5, "flat", 60)), { emi: 1500, interest: 10000, reducing: 4.73, flat: 2.5 });
check("0% loan", pick(run(12000, 0, "reducing", 12)), { emi: 1000, interest: 0, reducing: 0, flat: 0 });
const s = run(100000, 6, "reducing", 48);
if (typeof s !== "string") {
  check("year 1 split", s.schedule[0], { year: 1, principal: 22802.32, interest: 5379.71, balance: 77197.68 });
  check("4 schedule rows", s.schedule.length, 4);
  check("ends at zero", s.schedule[3].balance, 0);
  check("principal adds up", Math.round(s.schedule.reduce((a, y) => a + y.principal, 0) * 100) / 100, 100000);
}
const odd = run(50000, 5, "reducing", 30);
check("partial final year row", typeof odd === "string" ? odd : odd.schedule.map((y) => y.year), [1, 2, 3]);
check("no amount", run(0, 5, "reducing", 12), "invalid-amount");
check("rate too high", run(1000, 60, "reducing", 12), "invalid-rate");
check("fractional months", run(1000, 5, "reducing", 12.5), "invalid-months");
check("too many months", run(1000, 5, "reducing", 301), "invalid-months");

console.log(fail ? `\n${fail} FAILED` : "\nALL PASS");
if (fail) process.exit(1);
