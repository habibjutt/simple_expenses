// Run from repo root: node docs/seo/checks/iloe.check.mts
// Checks lib/calculators/iloe.ts against the u.ae "Insurance against job loss" page (updated 8 Dec 2025).
import { calculateIloe } from "../../../apps/web/lib/calculators/iloe.ts";
let fail = 0;
function check(name: string, actual: unknown, expected: unknown) {
  const pass = JSON.stringify(actual) === JSON.stringify(expected);
  if (!pass) fail++;
  console.log(`${pass ? "PASS" : "FAIL"} ${name}${pass ? "" : ` → got ${JSON.stringify(actual)}, want ${JSON.stringify(expected)}`}`);
}
const run = (basicSalary: number, subscribedMonths = 12, reason: "terminated" | "resigned" | "disciplinary" = "terminated") => {
  const r = calculateIloe({ basicSalary, subscribedMonths, reason });
  return r.ok
    ? { cat: r.result.category, prem: r.result.monthlyPremium, monthly: r.result.monthlyBenefit, total: r.result.totalBenefit, capped: r.result.capApplied, eligible: r.result.eligible }
    : r.error;
};
check("basic 10,000 (The National example: 6,000 a month)", run(10000), { cat: "first", prem: 5, monthly: 6000, total: 18000, capped: false, eligible: true });
check("basic 16,000 is first category", run(16000), { cat: "first", prem: 5, monthly: 9600, total: 28800, capped: false, eligible: true });
check("basic 16,001 is second category", run(16001), { cat: "second", prem: 10, monthly: 9600.6, total: 28801.8, capped: false, eligible: true });
check("basic 40,000 capped at 20,000", run(40000), { cat: "second", prem: 10, monthly: 20000, total: 60000, capped: true, eligible: true });
check("basic 33,333.34 just over cap", run(33333.34), { cat: "second", prem: 10, monthly: 20000, total: 60000, capped: true, eligible: true });
check("11 months subscribed: not yet", run(10000, 11), { cat: "first", prem: 5, monthly: 6000, total: 18000, capped: false, eligible: false });
check("resigned: not covered", run(10000, 24, "resigned"), { cat: "first", prem: 5, monthly: 6000, total: 18000, capped: false, eligible: false });
check("disciplinary: not covered", run(10000, 24, "disciplinary"), { cat: "first", prem: 5, monthly: 6000, total: 18000, capped: false, eligible: false });
const r = calculateIloe({ basicSalary: 8000, subscribedMonths: 5, reason: "terminated" });
check("months to go", r.ok ? r.result.monthsToEligibility : -1, 7);
check("yearly premium", r.ok ? r.result.yearlyPremium : -1, 60);
check("no salary", run(0), "invalid-salary");
check("fractional months", run(5000, 2.5), "invalid-months");

console.log(fail ? `\n${fail} FAILED` : "\nALL PASS");
if (fail) process.exit(1);
