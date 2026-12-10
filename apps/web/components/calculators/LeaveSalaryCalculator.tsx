"use client";

import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { ArrowRight, CalendarDays } from "lucide-react";
import { formatCurrency } from "@simple-expenses/utils";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  calculateLeaveEntitlement,
  calculateLeaveSalary,
  LEAVE_ENTITLEMENT_ERROR_MESSAGES,
  LEAVE_SALARY_CALCULATOR_PATH,
  LEAVE_SALARY_ERROR_MESSAGES,
  type DailyRateMethod,
} from "@/lib/calculators/leave-salary";

type FormState = {
  basic: string;
  allowances: string;
  days: string;
  method: DailyRateMethod;
  start: string;
  asOf: string;
  taken: string;
};

const DEFAULTS: FormState = { basic: "", allowances: "", days: "", method: "30", start: "", asOf: "", taken: "" };

/** Query keys used to make results shareable (canonical stays the clean URL). */
const PARAMS = { basic: "basic", allowances: "allow", days: "days", method: "rate" } as const;

const toNumber = (v: string) => Number(v.replace(/,/g, ""));
const aed = (n: number) => formatCurrency(n, "AED");
const days = (n: number) => `${n.toLocaleString("en-AE", { maximumFractionDigits: 2 })} day${n === 1 ? "" : "s"}`;

type Props = {
  /** "full" for the calculator page, "compact" for embedding in blog posts. */
  variant?: "full" | "compact";
  className?: string;
};

export default function LeaveSalaryCalculator({ variant = "full", className }: Props) {
  const id = useId();
  const full = variant === "full";
  const [form, setForm] = useState<FormState>(DEFAULTS);

  // Read shared inputs from the URL once; "today" is set client-side to avoid hydration mismatch.
  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10);
    const q = full ? new URLSearchParams(window.location.search) : null;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time client-only values
    setForm((f) => ({
      ...f,
      asOf: today,
      basic: q?.get(PARAMS.basic) ?? f.basic,
      allowances: q?.get(PARAMS.allowances) ?? f.allowances,
      days: q?.get(PARAMS.days) ?? f.days,
      method: q?.get(PARAMS.method) === "365" ? "365" : f.method,
    }));
  }, [full]);

  // Keep the URL in step on the full page so results can be shared.
  useEffect(() => {
    if (!full || !form.basic || !form.days) return;
    const q = new URLSearchParams();
    q.set(PARAMS.basic, form.basic.replace(/,/g, ""));
    if (form.allowances) q.set(PARAMS.allowances, form.allowances.replace(/,/g, ""));
    q.set(PARAMS.days, form.days);
    if (form.method !== "30") q.set(PARAMS.method, form.method);
    window.history.replaceState(null, "", `${window.location.pathname}?${q.toString()}`);
  }, [full, form.basic, form.allowances, form.days, form.method]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }));
  const money = (v: string) => v.replace(/[^\d.,]/g, "");
  const num = (v: string) => v.replace(/[^\d.]/g, "");

  const ready = form.basic.trim() !== "" && form.days.trim() !== "";
  const calc = ready
    ? calculateLeaveSalary({
        basicSalary: toNumber(form.basic),
        allowances: form.allowances ? toNumber(form.allowances) : 0,
        leaveDays: Number(form.days),
        method: form.method,
      })
    : null;
  const result = calc?.ok ? calc.result : null;

  const entitlement =
    full && form.start && form.asOf
      ? calculateLeaveEntitlement({ startDate: form.start, endDate: form.asOf, daysTaken: Number(form.taken || 0) })
      : null;

  return (
    <section
      aria-labelledby={`${id}-title`}
      className={cn(
        "not-prose rounded-2xl border border-[#1a9e5c]/25 bg-background shadow-sm",
        full ? "p-5 sm:p-8" : "p-5 sm:p-6 my-8",
        className,
      )}
    >
      <div className="mb-5 flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1a9e5c]/10 text-[#1a9e5c]">
          <CalendarDays className="h-5 w-5" aria-hidden />
        </span>
        <div>
          <h2 id={`${id}-title`} className="text-lg font-bold leading-tight text-foreground sm:text-xl">
            {full ? "Calculate your leave salary" : "Quick UAE leave salary check"}
          </h2>
          <p className="text-sm text-muted-foreground">UAE Labour Law, Federal Decree-Law No. 33 of 2021</p>
        </div>
      </div>

      <div className={cn("grid gap-6", full && "lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-8")}>
        {/* Inputs */}
        <div className="grid content-start gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-basic`}>Monthly basic salary (AED)</Label>
            <Input
              id={`${id}-basic`}
              inputMode="decimal"
              placeholder="e.g. 8,000"
              value={form.basic}
              onChange={(e) => set("basic", money(e.target.value))}
              className="h-11 text-base"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-allow`}>Monthly allowances (AED)</Label>
            <Input
              id={`${id}-allow`}
              inputMode="decimal"
              placeholder="Housing, transport…"
              value={form.allowances}
              onChange={(e) => set("allowances", money(e.target.value))}
              className="h-11 text-base"
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor={`${id}-days`}>Leave days</Label>
            <Input
              id={`${id}-days`}
              inputMode="decimal"
              placeholder="e.g. 30"
              value={form.days}
              onChange={(e) => set("days", num(e.target.value))}
              className="h-11 text-base"
            />
          </div>

          {full && (
            <>
              <fieldset className="sm:col-span-2 space-y-1.5">
                <legend className="text-sm font-medium">Daily rate method</legend>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ["30", "Salary ÷ 30", "Most common"],
                      ["365", "Salary × 12 ÷ 365", "Some payroll teams"],
                    ] as const
                  ).map(([value, label, hint]) => (
                    <label
                      key={value}
                      className={cn(
                        "flex min-h-11 cursor-pointer flex-col justify-center rounded-lg border px-3 py-2 text-sm transition-colors",
                        form.method === value
                          ? "border-[#1a9e5c] bg-[#1a9e5c]/8 text-foreground"
                          : "border-input text-muted-foreground hover:border-[#1a9e5c]/40",
                      )}
                    >
                      <input
                        type="radio"
                        name={`${id}-method`}
                        value={value}
                        checked={form.method === value}
                        onChange={() => set("method", value)}
                        className="sr-only"
                      />
                      <span className="font-semibold text-foreground">{label}</span>
                      <span className="text-xs">{hint}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <details className="group sm:col-span-2 rounded-lg border border-input p-4">
                <summary className="cursor-pointer text-sm font-semibold text-foreground">
                  Don&apos;t know your leave balance? Work it out
                </summary>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor={`${id}-start`}>Start date</Label>
                    <Input
                      id={`${id}-start`}
                      type="date"
                      value={form.start}
                      onChange={(e) => set("start", e.target.value)}
                      className="h-11 text-base"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor={`${id}-asof`}>Count up to</Label>
                    <Input
                      id={`${id}-asof`}
                      type="date"
                      value={form.asOf}
                      onChange={(e) => set("asOf", e.target.value)}
                      className="h-11 text-base"
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor={`${id}-taken`}>Annual leave days already taken</Label>
                    <Input
                      id={`${id}-taken`}
                      inputMode="decimal"
                      placeholder="0"
                      value={form.taken}
                      onChange={(e) => set("taken", num(e.target.value))}
                      className="h-11 text-base"
                    />
                  </div>
                  {entitlement && (
                    <div className="sm:col-span-2 text-sm" aria-live="polite">
                      {!entitlement.ok ? (
                        <p className="font-medium text-destructive">
                          {LEAVE_ENTITLEMENT_ERROR_MESSAGES[entitlement.error]}
                        </p>
                      ) : entitlement.result.tier === "none" ? (
                        <p className="text-foreground">
                          No statutory leave yet: it starts once you pass six months of service. Your employer may
                          still approve leave earlier.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          <p className="text-foreground">
                            Earned <strong>{days(entitlement.result.earnedDays)}</strong>
                            {entitlement.result.tier === "monthly"
                              ? ` (2 days × ${entitlement.result.completedMonths} months)`
                              : " (30 days a year, part years pro rata)"}
                            , minus {days(entitlement.result.daysTaken)} taken ={" "}
                            <strong>{days(entitlement.result.balanceDays)}</strong> left.
                          </p>
                          {entitlement.result.balanceDays > 0 && (
                            <button
                              type="button"
                              onClick={() => set("days", String(entitlement.result.balanceDays))}
                              className="inline-flex min-h-11 items-center rounded-lg border border-[#1a9e5c] px-3 text-sm font-semibold text-[#1a9e5c] hover:bg-[#1a9e5c]/8"
                            >
                              Use {days(entitlement.result.balanceDays)} as my leave days
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </details>
            </>
          )}
        </div>

        {/* Result */}
        <div aria-live="polite" className="rounded-xl bg-[#eaf7f0] p-5 dark:bg-[#0c2418] sm:p-6">
          {!ready ? (
            <p className="text-sm text-muted-foreground">
              Enter your basic salary, any allowances and the number of leave days to see your leave pay and what
              unused days are worth when you leave.
            </p>
          ) : calc && !calc.ok ? (
            <p className="text-sm font-medium text-destructive">{LEAVE_SALARY_ERROR_MESSAGES[calc.error]}</p>
          ) : result ? (
            <div className="space-y-4">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Leave salary if you take the leave</p>
                <p className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
                  {aed(result.leavePay)}
                </p>
                <p className="mt-1 text-sm text-foreground">
                  {aed(result.fullDailyRate)} a day (basic + allowances) × {days(Number(form.days))}
                </p>
              </div>

              <div className="border-t border-[#1a9e5c]/20 pt-4">
                <p className="text-sm font-medium text-muted-foreground">Cash for unused days when you leave the job</p>
                <p className="text-2xl font-bold tracking-tight text-foreground">{aed(result.encashment)}</p>
                <p className="mt-1 text-sm text-foreground">
                  {aed(result.basicDailyRate)} a day (basic only) × {days(Number(form.days))}
                </p>
              </div>

              <p className="text-xs text-muted-foreground">
                Estimate only, not legal advice. Your contract or company rules may be more generous. Confirm with HR
                or MOHRE.
              </p>

              {full && (
                <Link
                  href="/signup"
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-[#1a9e5c] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#158a4f]"
                >
                  Plan your holiday budget in Fixpenses <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              )}
            </div>
          ) : null}

          {!full && (
            <Link
              href={LEAVE_SALARY_CALCULATOR_PATH}
              className="mt-4 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-[#1a9e5c] hover:underline"
            >
              Open the full calculator (leave balance, daily rate) <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
