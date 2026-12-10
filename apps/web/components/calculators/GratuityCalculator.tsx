"use client";

import { useEffect, useId, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Calculator, Info } from "lucide-react";
import { formatCurrency } from "@simple-expenses/utils";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  calculateGratuity,
  GRATUITY_CALCULATOR_PATH,
  GRATUITY_ERROR_MESSAGES,
  type DailyRateMethod,
} from "@/lib/calculators/gratuity";

type Scheme = "mainland" | "difc" | "voluntary";

type FormState = {
  salary: string;
  start: string;
  end: string;
  unpaid: string;
  method: DailyRateMethod;
  scheme: Scheme;
};

const todayIso = () => new Date().toISOString().slice(0, 10);

const DEFAULTS: FormState = {
  salary: "",
  start: "",
  end: "",
  unpaid: "0",
  method: "30",
  scheme: "mainland",
};

/** Query keys used to make results shareable (canonical stays the clean URL). */
const PARAMS = { salary: "basic", start: "from", end: "to", unpaid: "unpaid", method: "rate", scheme: "scheme" } as const;

const fmtNum = (n: number, dp = 2) =>
  n.toLocaleString("en-AE", { minimumFractionDigits: dp, maximumFractionDigits: dp });

type Props = {
  /** "full" for the calculator page, "compact" for embedding in blog posts. */
  variant?: "full" | "compact";
  className?: string;
};

export default function GratuityCalculator({ variant = "full", className }: Props) {
  const id = useId();
  const full = variant === "full";
  const [form, setForm] = useState<FormState>(DEFAULTS);

  // Read shared inputs from the URL once, and default the last working day to today.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration from URL
    setForm((f) => ({
      salary: full ? q.get(PARAMS.salary) ?? f.salary : f.salary,
      start: full ? q.get(PARAMS.start) ?? f.start : f.start,
      end: (full && q.get(PARAMS.end)) || f.end || todayIso(),
      unpaid: full ? q.get(PARAMS.unpaid) ?? f.unpaid : f.unpaid,
      method: full && q.get(PARAMS.method) === "365" ? "365" : f.method,
      scheme: full && ["difc", "voluntary"].includes(q.get(PARAMS.scheme) ?? "")
        ? (q.get(PARAMS.scheme) as Scheme)
        : f.scheme,
    }));
  }, [full]);

  // Keep the URL in step on the full page so results can be shared.
  useEffect(() => {
    if (!full || !form.salary || !form.start) return;
    const q = new URLSearchParams();
    q.set(PARAMS.salary, form.salary.replace(/,/g, ""));
    q.set(PARAMS.start, form.start);
    q.set(PARAMS.end, form.end);
    if (form.unpaid !== "0") q.set(PARAMS.unpaid, form.unpaid);
    if (form.method !== "30") q.set(PARAMS.method, form.method);
    if (form.scheme !== "mainland") q.set(PARAMS.scheme, form.scheme);
    window.history.replaceState(null, "", `${window.location.pathname}?${q.toString()}`);
  }, [full, form]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const ready = form.salary.trim() !== "" && form.start !== "" && form.end !== "";

  const calc = useMemo(() => {
    if (!ready) return null;
    return calculateGratuity({
      basicSalary: Number(form.salary.replace(/,/g, "")),
      startDate: form.start,
      endDate: form.end,
      unpaidLeaveDays: form.unpaid.trim() === "" ? 0 : Number(form.unpaid),
      method: form.method,
    });
  }, [ready, form]);

  const result = calc?.ok ? calc.result : null;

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
          <Calculator className="h-5 w-5" aria-hidden />
        </span>
        <div>
          <h2 id={`${id}-title`} className="text-lg font-bold leading-tight text-foreground sm:text-xl">
            {full ? "Calculate your gratuity" : "Quick UAE gratuity calculator"}
          </h2>
          <p className="text-sm text-muted-foreground">
            Private sector, Federal Decree-Law No. 33 of 2021, Article 51
          </p>
        </div>
      </div>

      <div className={cn("grid gap-6", full && "lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-8")}>
        {/* Inputs */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2 space-y-1.5">
            <Label htmlFor={`${id}-salary`}>Monthly basic salary (AED)</Label>
            <Input
              id={`${id}-salary`}
              inputMode="decimal"
              placeholder="e.g. 9,000"
              value={form.salary}
              onChange={(e) => set("salary", e.target.value.replace(/[^\d.,]/g, ""))}
              className="h-11 text-base"
              aria-describedby={`${id}-salary-hint`}
            />
            <p id={`${id}-salary-hint`} className="text-xs text-muted-foreground">
              Basic only, as shown on your contract or payslip. Not housing, transport or other allowances.
            </p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-start`}>Start date</Label>
            <Input
              id={`${id}-start`}
              type="date"
              value={form.start}
              max={form.end || undefined}
              onChange={(e) => set("start", e.target.value)}
              className="h-11 text-base"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-end`}>Last working day</Label>
            <Input
              id={`${id}-end`}
              type="date"
              value={form.end}
              min={form.start || undefined}
              onChange={(e) => set("end", e.target.value)}
              className="h-11 text-base"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-unpaid`}>Unpaid leave (days)</Label>
            <Input
              id={`${id}-unpaid`}
              inputMode="numeric"
              value={form.unpaid}
              onChange={(e) => set("unpaid", e.target.value.replace(/\D/g, ""))}
              className="h-11 text-base"
              aria-describedby={`${id}-unpaid-hint`}
            />
            <p id={`${id}-unpaid-hint`} className="text-xs text-muted-foreground">
              Paid annual leave still counts as service.
            </p>
          </div>

          {full && (
            <>
              <div className="space-y-1.5">
                <Label htmlFor={`${id}-scheme`}>Where you work</Label>
                <select
                  id={`${id}-scheme`}
                  value={form.scheme}
                  onChange={(e) => set("scheme", e.target.value as Scheme)}
                  className="h-11 w-full rounded-md border border-input bg-background px-3 text-base shadow-xs focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  <option value="mainland">Mainland or most free zones</option>
                  <option value="difc">DIFC (DEWS scheme)</option>
                  <option value="voluntary">Employer uses the voluntary savings scheme</option>
                </select>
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
          {form.scheme !== "mainland" ? (
            <SchemeNotice scheme={form.scheme} />
          ) : !ready ? (
            <p className="text-sm text-muted-foreground">
              Enter your basic salary and start date to see your end-of-service gratuity.
            </p>
          ) : calc && !calc.ok ? (
            <p className="text-sm font-medium text-destructive">{GRATUITY_ERROR_MESSAGES[calc.error]}</p>
          ) : result ? (
            <div className="space-y-4">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Estimated gratuity</p>
                <p className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
                  {formatCurrency(result.amount, "AED")}
                </p>
                {!result.eligible && (
                  <p className="mt-2 text-sm text-foreground">
                    No gratuity yet: you need at least one full year of service
                    {result.unpaidLeaveDays > 0 ? " after unpaid leave is removed" : ""}. You have{" "}
                    {fmtNum(result.serviceYears)} years.
                  </p>
                )}
                {result.capApplied && (
                  <p className="mt-2 text-sm text-foreground">
                    Capped at two years&apos; basic salary. Before the cap it would be{" "}
                    {formatCurrency(result.uncappedAmount, "AED")}.
                  </p>
                )}
              </div>

              <dl className="grid gap-2 border-t border-[#1a9e5c]/20 pt-4 text-sm">
                <Row label="Service counted">
                  {fmtNum(result.serviceYears)} years ({result.totalDays.toLocaleString("en-AE")} days
                  {result.unpaidLeaveDays > 0 ? `, minus ${result.unpaidLeaveDays} unpaid` : ""})
                </Row>
                <Row label="Daily basic rate">
                  {formatCurrency(result.dailyRate, "AED")}
                  <span className="text-muted-foreground"> ({form.method === "30" ? "÷ 30" : "× 12 ÷ 365"})</span>
                </Row>
                {result.eligible && (
                  <>
                    <Row label="First 5 years">
                      {fmtNum(result.yearsAt21)} × 21 = {fmtNum(result.daysAt21)} days
                    </Row>
                    {result.yearsAt30 > 0 && (
                      <Row label="After 5 years">
                        {fmtNum(result.yearsAt30)} × 30 = {fmtNum(result.daysAt30)} days
                      </Row>
                    )}
                    <Row label="Gratuity days">{fmtNum(result.gratuityDays)} days</Row>
                  </>
                )}
              </dl>

              <p className="text-xs text-muted-foreground">
                Estimate only, not legal advice. Your employer can deduct amounts you owe, and service on an
                unlimited contract before 2 Feb 2022 may be split differently. Check with HR or MOHRE.
              </p>

              {full ? (
                <Link
                  href="/signup"
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-[#1a9e5c] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#158a4f]"
                >
                  Plan where your gratuity goes <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              ) : null}
            </div>
          ) : null}

          {!full && (
            <Link
              href={GRATUITY_CALCULATOR_PATH}
              className="mt-4 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-[#1a9e5c] hover:underline"
            >
              Open the full calculator (DIFC, daily-rate options) <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap justify-between gap-x-4 gap-y-0.5">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium text-foreground">{children}</dd>
    </div>
  );
}

function SchemeNotice({ scheme }: { scheme: Exclude<Scheme, "mainland"> }) {
  return (
    <div className="flex gap-3 text-sm text-foreground">
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1a9e5c]" aria-hidden />
      {scheme === "difc" ? (
        <p>
          In the DIFC, gratuity is not paid as a lump sum. Your employer pays into the DEWS savings plan every
          month: 5.83% of basic salary for your first 5 years and 8.33% after. What you receive depends on the
          fund&apos;s investment returns, so check your DEWS account balance.
        </p>
      ) : (
        <p>
          If your employer has moved you to the voluntary alternative end-of-service scheme (Cabinet Resolution
          No. 96 of 2023), it pays 5.83% of basic salary a month into an approved fund for your first 5 years and
          8.33% after, instead of a lump-sum gratuity for that period. Ask HR for your fund balance.
        </p>
      )}
    </div>
  );
}
