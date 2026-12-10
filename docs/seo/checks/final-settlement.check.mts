// Run from repo root: node docs/seo/checks/final-settlement.check.mts
// Checks lib/calculators/final-settlement.ts (with gratuity.ts) against Decree-Law 33/2021,
// Articles 29 (leave cash on basic), 43 (notice on full wage), 51 (gratuity) and the 14-day payment rule.
import {
  calculateFinalSettlement,
  settlementDeadline,
  daysWorkedInFinalMonth,
} from "../../../apps/web/lib/calculators/final-settlement.ts";
import { calculateGratuity } from "../../../apps/web/lib/calculators/gratuity.ts";

let fail = 0;
function check(name: string, actual: unknown, expected: unknown) {
  const pass = JSON.stringify(actual) === JSON.stringify(expected);
  if (!pass) fail++;
  console.log(`${pass ? "PASS" : "FAIL"} ${name}${pass ? "" : ` → got ${JSON.stringify(actual)}, want ${JSON.stringify(expected)}`}`);
}

const base = {
  basicSalary: 6000,
  allowances: 3000,
  method: "30" as const,
  gratuity: 0,
  unusedLeaveDays: 0,
  unpaidSalaryDays: 0,
  notice: "served" as const,
  noticeDays: 30,
  otherDues: 0,
  deductions: 0,
};
const run = (o: Record<string, unknown>) => {
  const r = calculateFinalSettlement({ ...base, ...o } as Parameters<typeof calculateFinalSettlement>[0]);
  return r.ok
    ? {
        salary: r.result.salaryOwed,
        leave: r.result.leaveEncashment,
        noticeIn: r.result.noticeToEmployee,
        noticeOut: r.result.noticeFromEmployee,
        gross: r.result.grossDue,
        net: r.result.net,
      }
    : r.error;
};

// Full daily = 9,000 / 30 = 300; basic daily = 6,000 / 30 = 200.
check("15 unpaid salary days on full wage", run({ unpaidSalaryDays: 15 }), { salary: 4500, leave: 0, noticeIn: 0, noticeOut: 0, gross: 4500, net: 4500 });
check("12 leave days on basic only", run({ unusedLeaveDays: 12 }), { salary: 0, leave: 2400, noticeIn: 0, noticeOut: 0, gross: 2400, net: 2400 });
check("employer pays 30 days notice on full wage", run({ notice: "employer-pays" }), { salary: 0, leave: 0, noticeIn: 9000, noticeOut: 0, gross: 9000, net: 9000 });
check("employee owes 30 days notice", run({ notice: "employee-pays", unpaidSalaryDays: 10 }), { salary: 3000, leave: 0, noticeIn: 0, noticeOut: 9000, gross: 3000, net: -6000 });
check("notice served: notice days ignored", run({ notice: "served", noticeDays: 500 }), { salary: 0, leave: 0, noticeIn: 0, noticeOut: 0, gross: 0, net: 0 });
check("deductions and other dues", run({ otherDues: 1000, deductions: 2500 }), { salary: 0, leave: 0, noticeIn: 0, noticeOut: 0, gross: 1000, net: -1500 });
// ÷365: full 9,000 × 12 / 365 = 295.8904 × 10 = 2,958.90; basic 197.2603 × 10 = 1,972.60
check("÷365 method", run({ method: "365", unpaidSalaryDays: 10, unusedLeaveDays: 10 }), { salary: 2958.9, leave: 1972.6, noticeIn: 0, noticeOut: 0, gross: 4931.5, net: 4931.5 });

// Combined with the gratuity module: basic 6,000, exactly 3 years → 3 × 21 × 200 = 12,600.
const g = calculateGratuity({ basicSalary: 6000, startDate: "2023-01-01", endDate: "2025-12-31", unpaidLeaveDays: 0, method: "30" });
const grat = g.ok ? g.result.amount : -1;
check("gratuity 3 years", grat, 12600);
check(
  "full settlement",
  run({ gratuity: grat, unpaidSalaryDays: 31, unusedLeaveDays: 10, notice: "employer-pays", noticeDays: 30, deductions: 1000 }),
  // 9,300 salary + 12,600 gratuity + 2,000 leave + 9,000 notice = 32,900; − 1,000
  { salary: 9300, leave: 2000, noticeIn: 9000, noticeOut: 0, gross: 32900, net: 31900 },
);

// Validation
check("no salary", run({ basicSalary: 0 }), "invalid-salary");
check("negative allowances", run({ allowances: -1 }), "invalid-allowances");
check("too many salary days", run({ unpaidSalaryDays: 32 }), "invalid-salary-days");
check("notice over 90 days", run({ notice: "employer-pays", noticeDays: 91 }), "invalid-notice");
check("negative deductions", run({ deductions: -5 }), "invalid-deductions");

// Helpers
check("deadline +14 days", settlementDeadline("2026-12-31"), "2027-01-14");
check("deadline across February", settlementDeadline("2027-02-20"), "2027-03-06");
check("bad date", settlementDeadline("2026-02-30"), null);
check("days worked in final month", daysWorkedInFinalMonth("2026-11-18"), 18);

console.log(fail ? `\n${fail} FAILED` : "\nALL PASS");
if (fail) process.exit(1);
