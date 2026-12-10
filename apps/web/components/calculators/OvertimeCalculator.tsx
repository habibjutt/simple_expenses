"use client";

import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { ArrowRight, Clock } from "lucide-react";
import { formatCurrency } from "@simple-expenses/utils";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  calculateOvertime,
  NORMAL_DAILY_HOURS,
  OVERTIME_CALCULATOR_PATH,
  OVERTIME_ERROR_MESSAGES,
  type DailyRateMethod,
} from "@/lib/calculators/overtime";

type FormState = {
  basic: string;
  regular: string;
  night: string;
  rest: string;
  dailyHours: string;
  method: DailyRateMethod;
};

const DEFAULTS: FormState = {
  basic: "",
  regular: "",
  night: "",
  rest: "",
  dailyHours: String(NORMAL_DAILY_HOURS),
  method: "30",
};

/** Query keys used to make results shareable (canonical stays the clean URL). */
const PARAMS = { basic: "basic", regular: "ot", night: "night", rest: "rest", dailyHours: "hours", method: "rate" } as const;

const toNumber = (v: string) => Number(v.replace(/,/g, ""));
const aed = (n: number) => formatCurrency(n, "AED");
const hrs = (n: number) => `${n.toLocaleString("en-AE", { maximumFractionDigits: 2 })} hour${n === 1 ? "" : "s"}`;

type Props = {
  /** "full" for the calculator page, "compact" for embedding in blog posts. */
  variant?: "full" | "compact";
  className?: string;
};

export default function OvertimeCalculator({ variant = "full", className }: Props) {
  const id = useId();
  const full = variant === "full";
  const [form, setForm] = useState<FormState>(DEFAULTS);

  // Read shared inputs from the URL once.
  useEffect(() => {
    if (!full) return;
    const q = new URLSearchParams(window.location.search);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time client-only values
    setForm((f) => ({
      basic: q.get(PARAMS.basic) ?? f.basic,
      regular: q.get(PARAMS.regular) ?? f.regular,
      night: q.get(PARAMS.night) ?? f.night,
      rest: q.get(PARAMS.rest) ?? f.rest,
      dailyHours: q.get(PARAMS.dailyHours) ?? f.dailyHours,
      method: q.get(PARAMS.method) === "365" ? "365" : f.method,
    }));
  }, [full]);

  // Keep the URL in step on the full page so results can be shared.
  useEffect(() => {
    if (!full || !form.basic) return;
    const q = new URLSearchParams();
    q.set(PARAMS.basic, form.basic.replace(/,/g, ""));
    if (form.regular) q.set(PARAMS.regular, form.regular);
    if (form.night) q.set(PARAMS.night, form.night);
    if (form.rest) q.set(PARAMS.rest, form.rest);
    if (form.dailyHours !== String(NORMAL_DAILY_HOURS)) q.set(PARAMS.dailyHours, form.dailyHours);
    if (form.method !== "30") q.set(PARAMS.method, form.method);
    window.history.replaceState(null, "", `${window.location.pathname}?${q.toString()}`);
  }, [full, form]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }));
  const money = (v: string) => v.replace(/[^\d.,]/g, "");
  const num = (v: string) => v.replace(/[^\d.]/g, "");

  const ready = form.basic.trim() !== "" && (form.regular || form.night || form.rest) !== "";
  const calc = ready
    ? calculateOvertime({
        basicSalary: toNumber(form.basic),
        dailyHours: Number(form.dailyHours),
        regularHours: Number(form.regular || 0),
        nightHours: full ? Number(form.night || 0) : 0,
        restDayHours: full ? Number(form.rest || 0) : 0,
        method: form.method,
      })
    : null;
  const result = calc?.ok ? calc.result : null;

  const hourField = (key: "regular" | "night" | "rest", label: string, hint: string) => (
    <div className="space-y-1.5">
      <Label htmlFor={`${id}-${key}`}>{label}</Label>
      <Input
        id={`${id}-${key}`}
        inputMode="decimal"
        placeholder="0"
        value={form[key]}
        onChange={(e) => set(key, num(e.target.value))}
        className="h-11 text-base"
        aria-describedby={`${id}-${key}-hint`}
      />
      <p id={`${id}-${key}-hint`} className="text-xs text-muted-foreground">
        {hint}
      </p>
    </div>
  );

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
          <Clock className="h-5 w-5" aria-hidden />
        </span>
        <div>
          <h2 id={`${id}-title`} className="text-lg font-bold leading-tight text-foreground sm:text-xl">
            {full ? "Calculate your overtime pay" : "Quick UAE overtime check"}
          </h2>
          <p className="text-sm text-muted-foreground">UAE Labour Law, Federal Decree-Law No. 33 of 2021, Article 19</p>
        </div>
      </div>

      <div className={cn("grid gap-6", full && "lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-8")}>
        {/* Inputs */}
        <div className="grid content-start gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor={`${id}-basic`}>Monthly basic salary (AED)</Label>
            <Input
              id={`${id}-basic`}
              inputMode="decimal"
              placeholder="e.g. 6,000"
              value={form.basic}
              onChange={(e) => set("basic", money(e.target.value))}
              className="h-11 text-base"
              aria-describedby={`${id}-basic-hint`}
            />
            <p id={`${id}-basic-hint`} className="text-xs text-muted-foreground">
              Basic only. Overtime is worked out on basic salary, not allowances.
            </p>
          </div>
          {hourField("regular", "Overtime hours", full ? "Normal overtime, paid at +25%." : "Paid at +25%.")}
          {full && (
            <>
              {hourField("night", "Night overtime hours", "Between 10 pm and 4 am, paid at +50%.")}
              {hourField("rest", "Rest-day hours", "Worked on your day off and paid, at +50%.")}
              <div className="space-y-1.5">
                <Label htmlFor={`${id}-daily`}>Normal hours a day</Label>
                <Input
                  id={`${id}-daily`}
                  inputMode="decimal"
                  value={form.dailyHours}
                  onChange={(e) => set("dailyHours", num(e.target.value))}
                  className="h-11 text-base"
                  aria-describedby={`${id}-daily-hint`}
                />
                <p id={`${id}-daily-hint`} className="text-xs text-muted-foreground">
                  8 under the law, unless your contract says fewer.
                </p>
              </div>
              <fieldset className="sm:col-span-2 space-y-1.5">
                <legend className="text-sm font-medium">Daily rate method</legend>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ["30", "Basic ÷ 30", "Most common"],
                      ["365", "Basic × 12 ÷ 365", "Some payroll teams"],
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
            </>
          )}
        </div>

        {/* Result */}
        <div aria-live="polite" className="rounded-xl bg-[#eaf7f0] p-5 dark:bg-[#0c2418] sm:p-6">
          {!ready ? (
            <p className="text-sm text-muted-foreground">
              Enter your basic salary and the overtime hours you worked to see what you should be paid.
            </p>
          ) : calc && !calc.ok ? (
            <p className="text-sm font-medium text-destructive">{OVERTIME_ERROR_MESSAGES[calc.error]}</p>
          ) : result ? (
            <div className="space-y-4">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Overtime pay</p>
                <p className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">{aed(result.total)}</p>
                <p className="mt-1 text-sm text-foreground">
                  for {hrs(result.totalHours)}, at a normal hourly rate of {aed(result.hourlyRate)}
                </p>
              </div>

              <dl className="grid gap-2 border-t border-[#1a9e5c]/20 pt-4 text-sm">
                {(
                  [
                    ["Overtime (+25%)", result.regular],
                    ["Night, 10 pm to 4 am (+50%)", result.night],
                    ["Rest day (+50%)", result.restDay],
                  ] as const
                )
                  .filter(([, line]) => line.hours > 0)
                  .map(([label, line]) => (
                    <div key={label} className="flex flex-wrap justify-between gap-x-4 gap-y-0.5">
                      <dt className="text-muted-foreground">
                        {label}: {hrs(line.hours)} × {aed(line.rate)}
                      </dt>
                      <dd className="font-medium text-foreground">{aed(line.amount)}</dd>
                    </div>
                  ))}
              </dl>

              <p className="text-xs text-muted-foreground">
                These are legal minimums: your contract may pay more. Overtime is capped at 2 hours a day. Estimate
                only, not legal advice.
              </p>

              {full && (
                <Link
                  href="/signup"
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-[#1a9e5c] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#158a4f]"
                >
                  Track your income in Fixpenses <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              )}
            </div>
          ) : null}

          {!full && (
            <Link
              href={OVERTIME_CALCULATOR_PATH}
              className="mt-4 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-[#1a9e5c] hover:underline"
            >
              Open the full calculator (night and rest-day hours) <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
