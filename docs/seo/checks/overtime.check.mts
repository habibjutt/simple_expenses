// Run from repo root: node docs/seo/checks/overtime.check.mts
// Checks lib/calculators/overtime.ts against Article 19 of Decree-Law 33/2021.
import { calculateOvertime } from "../../../apps/web/lib/calculators/overtime.ts";

let fail = 0;
function check(name: string, actual: unknown, expected: unknown) {
  const pass = JSON.stringify(actual) === JSON.stringify(expected);
  if (!pass) fail++;
  console.log(`${pass ? "PASS" : "FAIL"} ${name}${pass ? "" : ` → got ${JSON.stringify(actual)}, want ${JSON.stringify(expected)}`}`);
}
const base = { basicSalary: 6000, dailyHours: 8, regularHours: 0, nightHours: 0, restDayHours: 0, method: "30" as const };
const run = (o: Partial<typeof base> | Record<string, unknown>) => {
  const r = calculateOvertime({ ...base, ...o } as Parameters<typeof calculateOvertime>[0]);
  return r.ok
    ? { hourly: r.result.hourlyRate, reg: r.result.regular.amount, night: r.result.night.amount, rest: r.result.restDay.amount, total: r.result.total }
    : r.error;
};

// 6,000 ÷ 30 = 200 a day ÷ 8 = 25 an hour; ×1.25 = 31.25; ×1.5 = 37.5
check("10 regular hours", run({ regularHours: 10 }), { hourly: 25, reg: 312.5, night: 0, rest: 0, total: 312.5 });
check("4 night hours", run({ nightHours: 4 }), { hourly: 25, reg: 0, night: 150, rest: 0, total: 150 });
check("8 rest-day hours", run({ restDayHours: 8 }), { hourly: 25, reg: 0, night: 0, rest: 300, total: 300 });
check("mixed", run({ regularHours: 20, nightHours: 6, restDayHours: 8 }), { hourly: 25, reg: 625, night: 225, rest: 300, total: 1150 });
// 9,000 basic: 300 a day ÷ 8 = 37.5; 2h × 46.875 = 93.75
check("9,000 basic, 2 hours", run({ basicSalary: 9000, regularHours: 2 }), { hourly: 37.5, reg: 93.75, night: 0, rest: 0, total: 93.75 });
// ÷365: 6,000 × 12 / 365 = 197.2603 / 8 = 24.6575 → ×1.25 = 30.8219 × 10 = 308.22
check("÷365, 10 regular hours", run({ regularHours: 10, method: "365" }), { hourly: 24.66, reg: 308.22, night: 0, rest: 0, total: 308.22 });
// 9-hour contract day: 200 / 9 = 22.2222 → ×1.25 = 27.7778 × 9 = 250
check("9-hour day, 9 hours", run({ dailyHours: 9, regularHours: 9 }), { hourly: 22.22, reg: 250, night: 0, rest: 0, total: 250 });
check("half hour", run({ regularHours: 0.5 }), { hourly: 25, reg: 15.63, night: 0, rest: 0, total: 15.63 });
check("zero salary", run({ basicSalary: 0, regularHours: 1 }), "invalid-salary");
check("zero daily hours", run({ dailyHours: 0, regularHours: 1 }), "invalid-daily-hours");
check("negative hours", run({ regularHours: -1 }), "invalid-hours");
check("no hours", run({}), "no-hours");

console.log(fail ? `${fail} FAILED` : "ALL PASS");
if (fail) process.exit(1);
