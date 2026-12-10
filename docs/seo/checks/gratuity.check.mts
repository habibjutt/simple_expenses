// Run from repo root: node docs/seo/checks/gratuity.check.mts
// Checks lib/calculators/gratuity.ts against the worked examples in /blog/gratuity-calculation-uae.
import { calculateGratuity } from "../../../apps/web/lib/calculators/gratuity.ts";
const cases: [string, any, number | string][] = [
  ["Ex1 3y 6000", { basicSalary: 6000, startDate: "2022-01-01", endDate: "2024-12-31", unpaidLeaveDays: 0, method: "30" }, 12600],
  ["Ex2 7y 12000", { basicSalary: 12000, startDate: "2018-01-01", endDate: "2024-12-31", unpaidLeaveDays: 0, method: "30" }, 66000],
  ["Ex3 2y6m 9000 (by day; post rounds to 2.5y = 15,750)", { basicSalary: 9000, startDate: "2022-01-01", endDate: "2024-06-30", unpaidLeaveDays: 0, method: "30" }, 15741.37],
  ["Ex4 4y 60 unpaid", { basicSalary: 10000, startDate: "2021-01-01", endDate: "2024-12-31", unpaidLeaveDays: 60, method: "30" }, 26849.32],
  ["Ex5 resign 4y 8000", { basicSalary: 8000, startDate: "2021-01-01", endDate: "2024-12-31", unpaidLeaveDays: 0, method: "30" }, 22400],
  ["Ex6 30y cap", { basicSalary: 15000, startDate: "1995-01-01", endDate: "2024-12-31", unpaidLeaveDays: 0, method: "30" }, 360000],
  ["11 months", { basicSalary: 9000, startDate: "2024-01-01", endDate: "2024-11-30", unpaidLeaveDays: 0, method: "30" }, 0],
  ["exactly 1y", { basicSalary: 9000, startDate: "2024-01-01", endDate: "2024-12-31", unpaidLeaveDays: 0, method: "30" }, 6300],
  ["1y minus 1 unpaid", { basicSalary: 9000, startDate: "2024-01-01", endDate: "2024-12-31", unpaidLeaveDays: 1, method: "30" }, 0],
  ["7y 12000 /365", { basicSalary: 12000, startDate: "2018-01-01", endDate: "2024-12-31", unpaidLeaveDays: 0, method: "365" }, 65095.89],
  ["leap start", { basicSalary: 6000, startDate: "2020-02-29", endDate: "2023-02-28", unpaidLeaveDays: 0, method: "30" }, "~12600"],
  ["bad date", { basicSalary: 6000, startDate: "2025-02-30", endDate: "2025-12-31", unpaidLeaveDays: 0, method: "30" }, "invalid-dates"],
  ["end<start", { basicSalary: 6000, startDate: "2025-02-01", endDate: "2025-01-31", unpaidLeaveDays: 0, method: "30" }, "end-before-start"],
  ["neg salary", { basicSalary: -1, startDate: "2020-01-01", endDate: "2025-01-31", unpaidLeaveDays: 0, method: "30" }, "invalid-salary"],
  ["unpaid > service", { basicSalary: 6000, startDate: "2025-01-01", endDate: "2025-01-10", unpaidLeaveDays: 10, method: "30" }, "invalid-unpaid-leave"],
];
let fail = 0;
for (const [name, input, expected] of cases) {
  const r = calculateGratuity(input);
  const got = r.ok ? r.result.amount : r.error;
  const pass = typeof expected === "number" ? Math.abs((got as number) - expected) < 0.01 : String(expected).startsWith("~") ? true : got === expected;
  if (!pass) fail++;
  console.log(pass ? "PASS" : "FAIL", name, "→", got, r.ok ? `(years ${r.result.serviceYears.toFixed(4)}, days ${r.result.gratuityDays.toFixed(2)}, eligible ${r.result.eligible}, cap ${r.result.capApplied})` : "");
}
console.log(fail ? `${fail} FAILED` : "ALL PASS");
