// Run from repo root: node docs/seo/checks/leave-salary.check.mts
// Checks lib/calculators/leave-salary.ts against Article 29 of Decree-Law 33/2021.
import {
  calculateLeaveEntitlement,
  calculateLeaveSalary,
} from "../../../apps/web/lib/calculators/leave-salary.ts";

let fail = 0;
function check(name: string, actual: unknown, expected: unknown) {
  const pass = JSON.stringify(actual) === JSON.stringify(expected);
  if (!pass) fail++;
  console.log(`${pass ? "PASS" : "FAIL"} ${name}${pass ? "" : ` → got ${JSON.stringify(actual)}, want ${JSON.stringify(expected)}`}`);
}
const sal = (i: Parameters<typeof calculateLeaveSalary>[0]) => {
  const r = calculateLeaveSalary(i);
  return r.ok ? { pay: r.result.leavePay, cash: r.result.encashment } : r.error;
};
const ent = (i: Parameters<typeof calculateLeaveEntitlement>[0]) => {
  const r = calculateLeaveEntitlement(i);
  return r.ok ? { tier: r.result.tier, earned: r.result.earnedDays, balance: r.result.balanceDays } : r.error;
};

// Pay: 6,000 basic + 3,000 allowances, 30 days, ÷30 → full 9,000; cash on basic 6,000
check("30 days, ÷30", sal({ basicSalary: 6000, allowances: 3000, leaveDays: 30, method: "30" }), { pay: 9000, cash: 6000 });
check("10 days, ÷30", sal({ basicSalary: 6000, allowances: 3000, leaveDays: 10, method: "30" }), { pay: 3000, cash: 2000 });
// ÷365: 9,000 × 12 / 365 = 295.8904 × 30 = 8876.71; 6,000 → 197.2603 × 30 = 5917.81
check("30 days, ÷365", sal({ basicSalary: 6000, allowances: 3000, leaveDays: 30, method: "365" }), { pay: 8876.71, cash: 5917.81 });
check("no allowances", sal({ basicSalary: 10000, allowances: 0, leaveDays: 15, method: "30" }), { pay: 5000, cash: 5000 });
check("half day", sal({ basicSalary: 6000, allowances: 0, leaveDays: 2.5, method: "30" }), { pay: 500, cash: 500 });
check("zero salary", sal({ basicSalary: 0, allowances: 0, leaveDays: 5, method: "30" }), "invalid-salary");
check("negative allowances", sal({ basicSalary: 5000, allowances: -1, leaveDays: 5, method: "30" }), "invalid-allowances");
check("zero days", sal({ basicSalary: 5000, allowances: 0, leaveDays: 0, method: "30" }), "invalid-days");

// Entitlement
check("5 months → none", ent({ startDate: "2026-01-01", endDate: "2026-05-31", daysTaken: 0 }), { tier: "none", earned: 0, balance: 0 });
check("exactly 6 months → none", ent({ startDate: "2026-01-01", endDate: "2026-06-30", daysTaken: 0 }), { tier: "none", earned: 0, balance: 0 });
check("6 months + 1 day → 12", ent({ startDate: "2026-01-01", endDate: "2026-07-01", daysTaken: 0 }), { tier: "monthly", earned: 12, balance: 12 });
check("8 months → 16", ent({ startDate: "2026-01-01", endDate: "2026-08-31", daysTaken: 0 }), { tier: "monthly", earned: 16, balance: 16 });
check("11 months, 5 taken → 22 − 5", ent({ startDate: "2026-01-01", endDate: "2026-11-30", daysTaken: 5 }), { tier: "monthly", earned: 22, balance: 17 });
check("1 year → 30", ent({ startDate: "2025-01-01", endDate: "2025-12-31", daysTaken: 0 }), { tier: "annual", earned: 30, balance: 30 });
check("leap year spanning 1 year → 30", ent({ startDate: "2024-01-01", endDate: "2024-12-31", daysTaken: 0 }), { tier: "annual", earned: 30, balance: 30 });
// 1.5 years: 1 Jan 2025 → 1 Jul 2026 exclusive = 1 yr + 181 days → 30 + 30×181/365 = 44.88
check("18 months → 44.88", ent({ startDate: "2025-01-01", endDate: "2026-06-30", daysTaken: 0 }), { tier: "annual", earned: 44.88, balance: 44.88 });
check("3 years, 75 taken → 15", ent({ startDate: "2023-01-01", endDate: "2025-12-31", daysTaken: 75 }), { tier: "annual", earned: 90, balance: 15 });
check("taken more than earned → 0", ent({ startDate: "2025-01-01", endDate: "2025-12-31", daysTaken: 40 }), { tier: "annual", earned: 30, balance: 0 });
check("31 Jan start, month clamp", ent({ startDate: "2026-01-31", endDate: "2026-08-30", daysTaken: 0 }), { tier: "monthly", earned: 14, balance: 14 });
check("end before start", ent({ startDate: "2026-02-01", endDate: "2026-01-01", daysTaken: 0 }), "end-before-start");
check("bad date", ent({ startDate: "2026-02-30", endDate: "2026-03-01", daysTaken: 0 }), "invalid-dates");

console.log(fail ? `${fail} FAILED` : "ALL PASS");
if (fail) process.exit(1);
