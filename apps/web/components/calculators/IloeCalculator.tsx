"use client";

import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { ArrowRight, Calculator, Check, X } from "lucide-react";
import { formatCurrency } from "@simple-expenses/utils";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  calculateIloe,
  ILOE_BENEFIT_MONTHS,
  ILOE_CLAIM_DAYS,
  ILOE_ERROR_MESSAGES,
  ILOE_MIN_SUBSCRIPTION_MONTHS,
  type JobEndReason,
} from "@/lib/calculators/iloe";

const REASONS: [JobEndReason, string, string][] = [
  ["terminated", "Employer ended it", "Termination, redundancy, contract not renewed"],
  ["resigned", "I resigned", "Not covered"],
  ["disciplinary", "Dismissed for misconduct", "Not covered"],
];

const AED = (n: number) => formatCurrency(n, "AED");

export default function IloeCalculator({ className }: { className?: string }) {
  const id = useId();
  const [basic, setBasic] = useState("");
  const [months, setMonths] = useState(String(ILOE_MIN_SUBSCRIPTION_MONTHS));
  const [reason, setReason] = useState<JobEndReason>("terminated");

  // Read shared inputs from the URL once.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const b = q.get("basic");
    const m = q.get("months");
    const r = q.get("reason");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration from URL
    if (b) setBasic(b);
    if (m) setMonths(m);
    if (r === "resigned" || r === "disciplinary") setReason(r);
  }, []);

  // Keep the URL in step so results can be shared.
  useEffect(() => {
    if (!basic) return;
    const q = new URLSearchParams({ basic: basic.replace(/,/g, "") });
    if (months !== String(ILOE_MIN_SUBSCRIPTION_MONTHS)) q.set("months", months);
    if (reason !== "terminated") q.set("reason", reason);
    window.history.replaceState(null, "", `${window.location.pathname}?${q.toString()}`);
  }, [basic, months, reason]);

  const ready = basic.trim() !== "";
  const calc = ready
    ? calculateIloe({
        basicSalary: Number(basic.replace(/,/g, "")),
        subscribedMonths: months.trim() === "" ? 0 : Number(months),
        reason,
      })
    : null;
  const result = calc?.ok ? calc.result : null;

  return (
    <section
      aria-labelledby={`${id}-title`}
      className={cn("not-prose rounded-2xl border border-[#1a9e5c]/25 bg-background p-5 shadow-sm sm:p-8", className)}
    >
      <div className="mb-5 flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1a9e5c]/10 text-[#1a9e5c]">
          <Calculator className="h-5 w-5" aria-hidden />
        </span>
        <div>
          <h2 id={`${id}-title`} className="text-lg font-bold leading-tight text-foreground sm:text-xl">
            Calculate your ILOE premium and payout
          </h2>
          <p className="text-sm text-muted-foreground">Federal Decree-Law No. 13 of 2022</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-8">
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor={`${id}-basic`}>Monthly basic salary (AED)</Label>
              <Input
                id={`${id}-basic`}
                inputMode="decimal"
                placeholder="e.g. 10,000"
                value={basic}
                onChange={(e) => setBasic(e.target.value.replace(/[^\d.,]/g, ""))}
                className="h-11 text-base"
                aria-describedby={`${id}-basic-hint`}
              />
              <p id={`${id}-basic-hint`} className="text-xs text-muted-foreground">
                Basic only, without allowances.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${id}-months`}>Months subscribed</Label>
              <Input
                id={`${id}-months`}
                inputMode="numeric"
                value={months}
                onChange={(e) => setMonths(e.target.value.replace(/\D/g, ""))}
                className="h-11 text-base"
                aria-describedby={`${id}-months-hint`}
              />
              <p id={`${id}-months-hint`} className="text-xs text-muted-foreground">
                Continuous months with premiums paid.
              </p>
            </div>
          </div>
          <fieldset className="space-y-1.5">
            <legend className="text-sm font-semibold text-foreground">How the job ended (or would end)</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {REASONS.map(([value, label, hint]) => (
                <label
                  key={value}
                  className={cn(
                    "flex min-h-11 cursor-pointer flex-col justify-center rounded-lg border px-3 py-2 text-sm transition-colors",
                    reason === value
                      ? "border-[#1a9e5c] bg-[#1a9e5c]/8 text-foreground"
                      : "border-input text-muted-foreground hover:border-[#1a9e5c]/40",
                  )}
                >
                  <input
                    type="radio"
                    name={`${id}-reason`}
                    value={value}
                    checked={reason === value}
                    onChange={() => setReason(value)}
                    className="sr-only"
                  />
                  <span className="font-semibold text-foreground">{label}</span>
                  <span className="text-xs">{hint}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        <div className="lg:sticky lg:top-24 lg:self-start">
          <div aria-live="polite" className="rounded-xl bg-[#eaf7f0] p-5 dark:bg-[#0c2418] sm:p-6">
            {!ready ? (
              <p className="text-sm text-muted-foreground">Enter your basic salary to see your premium and payout.</p>
            ) : calc && !calc.ok ? (
              <p className="text-sm font-medium text-destructive">{ILOE_ERROR_MESSAGES[calc.error]}</p>
            ) : result ? (
              <div className="space-y-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">
                    {result.eligible ? "You could receive" : "Payout if you qualify"}
                  </p>
                  <p className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
                    {AED(result.monthlyBenefit)}
                    <span className="text-base font-semibold text-muted-foreground"> a month</span>
                  </p>
                  <p className="mt-1 text-sm text-foreground">
                    For up to {ILOE_BENEFIT_MONTHS} months: {AED(result.totalBenefit)} in total.
                  </p>
                </div>

                <dl className="grid gap-2 border-t border-[#1a9e5c]/20 pt-4 text-sm">
                  <Row label="Category">{result.category === "first" ? "First (basic up to AED 16,000)" : "Second (basic over AED 16,000)"}</Row>
                  <Row label="Premium">
                    Up to {AED(result.monthlyPremium)} a month ({AED(result.yearlyPremium)} a year)
                  </Row>
                  <Row label="60% of basic">{AED(result.uncappedBenefit)}</Row>
                  {result.capApplied && <Row label="Monthly cap">{AED(result.monthlyCap)}</Row>}
                </dl>

                <ul className="grid gap-1.5 border-t border-[#1a9e5c]/20 pt-4 text-sm">
                  <Condition ok={result.monthsToEligibility === 0}>
                    {result.monthsToEligibility === 0
                      ? `At least ${ILOE_MIN_SUBSCRIPTION_MONTHS} months subscribed`
                      : `${result.monthsToEligibility} more month${result.monthsToEligibility === 1 ? "" : "s"} of subscription needed`}
                  </Condition>
                  <Condition ok={result.reasonQualifies}>
                    {result.reasonQualifies
                      ? "Job ended by the employer"
                      : reason === "resigned"
                        ? "Resignation isn't covered"
                        : "Dismissal for disciplinary reasons isn't covered"}
                  </Condition>
                </ul>

                <p className="text-xs text-muted-foreground">
                  Claim within {ILOE_CLAIM_DAYS} days of your job ending, and stay in the UAE. Payments stop if you
                  start a new job. Estimate only: the insurer confirms the final amount.
                </p>

                <Link
                  href="/blog/emergency-fund-uae"
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-[#1a9e5c] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#158a4f]"
                >
                  Build an emergency fund too <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}

function Condition({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2">
      {ok ? (
        <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#1a9e5c]" aria-label="Met" />
      ) : (
        <X className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-label="Not met" />
      )}
      <span className="text-foreground">{children}</span>
    </li>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap justify-between gap-x-4 gap-y-0.5">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium text-foreground">{children}</dd>
    </div>
  );
}
