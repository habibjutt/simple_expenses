// Run from repo root: node docs/seo/checks/dbr.check.mts
// Checks lib/calculators/dbr.ts against CBUAE Regulation 29/2011 (Articles 2 and 7). PVs from Python.
import { calculateDbr } from "../../../apps/web/lib/calculators/dbr.ts";
let fail = 0;
function check(name: string, actual: unknown, expected: unknown) {
  const pass = JSON.stringify(actual) === JSON.stringify(expected);
  if (!pass) fail++;
  console.log(`${pass ? "PASS" : "FAIL"} ${name}${pass ? "" : ` → got ${JSON.stringify(actual)}, want ${JSON.stringify(expected)}`}`);
}
const base = { salary: 20000, otherIncome: 0, loanPayments: 3000, cardLimits: 30000, cardLimitPercent: 5, capPercent: 50, newLoanRatePercent: 6, newLoanMonths: 48 };
const run = (o: Record<string, unknown>) => {
  const r = calculateDbr({ ...base, ...o } as Parameters<typeof calculateDbr>[0]);
  return r.ok
    ? { card: r.result.cardPayment, owed: r.result.obligations, dbr: r.result.dbrPercent, room: r.result.headroom, over: r.result.overCap, byRoom: r.result.maxByHeadroom, max: r.result.maxNewPersonalLoan }
    : r.error;
};
// 30,000 × 5% = 1,500; 3,000 + 1,500 = 4,500 → 22.5%; 10,000 − 4,500 = 5,500 room → PV 234,191.75 at 6%/48m.
check("typical", run({}), { card: 1500, owed: 4500, dbr: 22.5, room: 5500, over: false, byRoom: 234191.75, max: 234191.75 });
check("20× salary cap binds", run({ loanPayments: 0, cardLimits: 0, newLoanRatePercent: 0 }), { card: 0, owed: 0, dbr: 0, room: 10000, over: false, byRoom: 480000, max: 400000 });
check("over the cap", run({ loanPayments: 9000 }), { card: 1500, owed: 10500, dbr: 52.5, room: -500, over: true, byRoom: 0, max: 0 });
check("exactly at the cap", run({ loanPayments: 8500 }), { card: 1500, owed: 10000, dbr: 50, room: 0, over: false, byRoom: 0, max: 0 });
// Retirement: 30% of 20,000 = 6,000 − 4,500 = 1,500 → PV at 7%/36m = 48,579.70
check("30% retirement cap", run({ capPercent: 30, newLoanRatePercent: 7, newLoanMonths: 36 }), { card: 1500, owed: 4500, dbr: 22.5, room: 1500, over: false, byRoom: 48579.7, max: 48579.7 });
check("other income counts", run({ otherIncome: 5000 }), { card: 1500, owed: 4500, dbr: 18, room: 8000, over: false, byRoom: 340642.54, max: 340642.54 });
check("card share 0%", run({ cardLimitPercent: 0 }), { card: 0, owed: 3000, dbr: 15, room: 7000, over: false, byRoom: 298062.22, max: 298062.22 });
check("no salary", run({ salary: 0 }), "invalid-income");
check("negative loans", run({ loanPayments: -1 }), "invalid-amount");
check("card share over 100", run({ cardLimitPercent: 101 }), "invalid-card-percent");
check("term over 48 months", run({ newLoanMonths: 60 }), "invalid-months");

console.log(fail ? `\n${fail} FAILED` : "\nALL PASS");
if (fail) process.exit(1);
