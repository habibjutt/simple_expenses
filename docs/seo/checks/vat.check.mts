// Run from repo root: node docs/seo/checks/vat.check.mts
import { calculateVat } from "../../../apps/web/lib/calculators/vat.ts";
let fail = 0;
function check(name: string, actual: unknown, expected: unknown) {
  const pass = JSON.stringify(actual) === JSON.stringify(expected);
  if (!pass) fail++;
  console.log(`${pass ? "PASS" : "FAIL"} ${name}${pass ? "" : ` → got ${JSON.stringify(actual)}, want ${JSON.stringify(expected)}`}`);
}
const run = (a: number, m: "add" | "remove") => { const r = calculateVat(a, m); return r.ok ? r.result : r.error; };
check("add 5% to 100", run(100, "add"), { net: 100, vat: 5, gross: 105 });
check("remove from 105", run(105, "remove"), { net: 100, vat: 5, gross: 105 });
check("add to 19.99", run(19.99, "add"), { net: 19.99, vat: 1, gross: 20.99 });
check("remove from 100", run(100, "remove"), { net: 95.24, vat: 4.76, gross: 100 });
check("remove from 1,000,000", run(1000000, "remove"), { net: 952380.95, vat: 47619.05, gross: 1000000 });
check("add to 2,400", run(2400, "add"), { net: 2400, vat: 120, gross: 2520 });
// Parts always add up to the total.
let ok = true;
for (let c = 1; c <= 100000; c += 7) {
  for (const m of ["add", "remove"] as const) {
    const r = calculateVat(c / 100, m);
    if (r.ok && Math.round((r.result.net + r.result.vat) * 100) !== Math.round(r.result.gross * 100)) ok = false;
  }
}
check("net + VAT = gross for 28,572 amounts", ok, true);
check("zero", run(0, "add"), "invalid-amount");
check("negative", run(-5, "remove"), "invalid-amount");

console.log(fail ? `\n${fail} FAILED` : "\nALL PASS");
if (fail) process.exit(1);
