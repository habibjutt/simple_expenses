"use client";

import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { ArrowRight, Calculator } from "lucide-react";
import { formatCurrency } from "@simple-expenses/utils";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { calculateGratuity, GRATUITY_ERROR_MESSAGES, type DailyRateMethod } from "@/lib/calculators/gratuity";
import { calculateLeaveEntitlement } from "@/lib/calculators/leave-salary";
import {
  calculateFinalSettlement,
  daysWorkedInFinalMonth,
  FINAL_SETTLEMENT_ERROR_MESSAGES,
  settlementDeadline,
  type NoticeStatus,
} from "@/lib/calculators/final-settlement";

type FormState = {
  basic: string;
  allow: string;
  start: string;
  end: string;
  unpaidLeave: string;
  leave: string;
  salaryDays: string;
  notice: NoticeStatus;
  noticeDays: string;
  other: string;
  deduct: string;
  method: DailyRateMethod;
};

const DEFAULTS: FormState = {
  basic: "",
  allow: "",
  start: "",
  end: "",
  unpaidLeave: "0",
  leave: "",
  salaryDays: "",
  notice: "served",
  noticeDays: "30",
  other: "",
  deduct: "",
  method: "30",
};

/** Query keys used to make results shareable (canonical stays the clean URL). */
const PARAMS: Record<keyof FormState, string> = {
  basic: "basic",
  allow: "allow",
  start: "from",
  end: "to",
  unpaidLeave: "unpaid",
  leave: "leave",
  salaryDays: "sdays",
  notice: "notice",
  noticeDays: "ndays",
  other: "other",
  deduct: "deduct",
  method: "rate",
};

const NOTICE_OPTIONS: [NoticeStatus, string, string][] = [
  ["served", "Served or waived", "Worked the notice, or both agreed to skip it"],
  ["employer-pays", "Employer pays it", "You were let go without working the notice"],
  ["employee-pays", "You owe it", "You left without serving notice"],
];

const todayIso = () => new Date().toISOString().slice(0, 10);
const num = (s: string) => (s.trim() === "" ? 0 : Number(s.replace(/,/g, "")));
const money = (s: string) => s.replace(/[^\d.,]/g, "");
const days = (s: string) => s.replace(/[^\d.]/g, "");
const fmtDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

export default function FinalSettlementCalculator({ className }: { className?: string }) {
  const id = useId();
  const [form, setForm] = useState<FormState>(DEFAULTS);
  const [taken, setTaken] = useState("");

  // Read shared inputs from the URL once, and default the last working day to today.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration from URL
    setForm((f) => {
      const next = { ...f };
      for (const key of Object.keys(PARAMS) as (keyof FormState)[]) {
        const v = q.get(PARAMS[key]);
        if (v === null) continue;
        if (key === "notice") {
          if (v === "employer-pays" || v === "employee-pays") next.notice = v;
        } else if (key === "method") {
          if (v === "365") next.method = "365";
        } else {
          next[key] = v;
        }
      }
      if (!next.end) next.end = todayIso();
      return next;
    });
  }, []);

  // Keep the URL in step so results can be shared.
  useEffect(() => {
    if (!form.basic || !form.start) return;
    const q = new URLSearchParams();
    for (const key of Object.keys(PARAMS) as (keyof FormState)[]) {
      const v = String(form[key]).replace(/,/g, "");
      if (v === "" || v === String(DEFAULTS[key])) continue;
      q.set(PARAMS[key], v);
    }
    if (form.notice === "served") q.delete(PARAMS.noticeDays);
    window.history.replaceState(null, "", `${window.location.pathname}?${q.toString()}`);
  }, [form]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const ready = form.basic.trim() !== "" && form.start !== "" && form.end !== "";

  const gratuityCalc = ready
    ? calculateGratuity({
        basicSalary: num(form.basic),
        startDate: form.start,
        endDate: form.end,
        unpaidLeaveDays: num(form.unpaidLeave),
        method: form.method,
      })
    : null;
  const gratuity = gratuityCalc?.ok ? gratuityCalc.result : null;

  const calc = gratuity
    ? calculateFinalSettlement({
        basicSalary: num(form.basic),
        allowances: num(form.allow),
        method: form.method,
        gratuity: gratuity.amount,
        unusedLeaveDays: num(form.leave),
        unpaidSalaryDays: num(form.salaryDays),
        notice: form.notice,
        noticeDays: num(form.noticeDays),
        otherDues: num(form.other),
        deductions: num(form.deduct),
      })
    : null;
  const result = calc?.ok ? calc.result : null;
  const error =
    gratuityCalc && !gratuityCalc.ok
      ? GRATUITY_ERROR_MESSAGES[gratuityCalc.error]
      : calc && !calc.ok
        ? FINAL_SETTLEMENT_ERROR_MESSAGES[calc.error]
        : null;

  const deadline = form.end ? settlementDeadline(form.end) : null;
  // On the ÷ 30 method a full month is 30 days, so the 31st doesn't add a day's pay.
  const workedDays = form.end ? daysWorkedInFinalMonth(form.end) : null;
  const finalMonthDays = workedDays && form.method === "30" ? Math.min(workedDays, 30) : workedDays;

  const balance =
    form.start && form.end && taken.trim() !== ""
      ? calculateLeaveEntitlement({ startDate: form.start, endDate: form.end, daysTaken: num(taken) })
      : null;

  const inputCls = "h-11 text-base";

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
            Calculate your final settlement
          </h2>
          <p className="text-sm text-muted-foreground">Private sector, Federal Decree-Law No. 33 of 2021</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-8">
        {/* Inputs */}
        <div className="space-y-6">
          <fieldset className="grid gap-4 sm:grid-cols-2">
            <legend className="mb-3 text-sm font-semibold text-foreground">Salary and dates</legend>
            <div className="space-y-1.5">
              <Label htmlFor={`${id}-basic`}>Monthly basic salary (AED)</Label>
              <Input
                id={`${id}-basic`}
                inputMode="decimal"
                placeholder="e.g. 6,000"
                value={form.basic}
                onChange={(e) => set("basic", money(e.target.value))}
                className={inputCls}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${id}-allow`}>Monthly allowances (AED)</Label>
              <Input
                id={`${id}-allow`}
                inputMode="decimal"
                placeholder="e.g. 3,000"
                value={form.allow}
                onChange={(e) => set("allow", money(e.target.value))}
                className={inputCls}
                aria-describedby={`${id}-allow-hint`}
              />
              <p id={`${id}-allow-hint`} className="text-xs text-muted-foreground">
                Housing, transport and so on.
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
                className={inputCls}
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
                className={inputCls}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${id}-unpaidLeave`}>Unpaid leave taken (days)</Label>
              <Input
                id={`${id}-unpaidLeave`}
                inputMode="numeric"
                value={form.unpaidLeave}
                onChange={(e) => set("unpaidLeave", e.target.value.replace(/\D/g, ""))}
                className={inputCls}
                aria-describedby={`${id}-unpaidLeave-hint`}
              />
              <p id={`${id}-unpaidLeave-hint`} className="text-xs text-muted-foreground">
                Doesn&apos;t count towards gratuity.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${id}-salaryDays`}>Salary days not yet paid</Label>
              <Input
                id={`${id}-salaryDays`}
                inputMode="decimal"
                placeholder="0"
                value={form.salaryDays}
                onChange={(e) => set("salaryDays", days(e.target.value))}
                className={inputCls}
                aria-describedby={`${id}-salaryDays-hint`}
              />
              <p id={`${id}-salaryDays-hint`} className="text-xs text-muted-foreground">
                {finalMonthDays ? (
                  <>
                    Usually the days worked in your last month.{" "}
                    <button
                      type="button"
                      onClick={() => set("salaryDays", String(finalMonthDays))}
                      className="font-semibold text-[#1a9e5c] hover:underline"
                    >
                      Use {finalMonthDays} days
                    </button>
                  </>
                ) : (
                  "Usually the days worked in your last month."
                )}
              </p>
            </div>
          </fieldset>

          <fieldset className="space-y-1.5">
            <legend className="mb-1.5 text-sm font-semibold text-foreground">Unused annual leave</legend>
            <Label htmlFor={`${id}-leave`} className="sr-only">
              Unused annual leave days
            </Label>
            <Input
              id={`${id}-leave`}
              inputMode="decimal"
              placeholder="Days, e.g. 12"
              value={form.leave}
              onChange={(e) => set("leave", days(e.target.value))}
              className={inputCls}
            />
            <details className="rounded-lg border border-input px-3 py-2 text-sm">
              <summary className="cursor-pointer font-medium text-foreground">Don&apos;t know your balance?</summary>
              <div className="mt-3 space-y-2">
                <Label htmlFor={`${id}-taken`}>Annual leave days taken over the whole job</Label>
                <Input
                  id={`${id}-taken`}
                  inputMode="decimal"
                  value={taken}
                  onChange={(e) => setTaken(days(e.target.value))}
                  className={inputCls}
                />
                {balance?.ok ? (
                  <p className="text-muted-foreground">
                    Earned {balance.result.earnedDays} days, taken {balance.result.daysTaken}, so about{" "}
                    <strong className="text-foreground">{balance.result.balanceDays} days</strong> left.{" "}
                    <button
                      type="button"
                      onClick={() => set("leave", String(balance.result.balanceDays))}
                      className="font-semibold text-[#1a9e5c] hover:underline"
                    >
                      Use {balance.result.balanceDays} days
                    </button>
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Enter your dates above, then the days you&apos;ve taken. 30 days a year after your first year.
                  </p>
                )}
              </div>
            </details>
          </fieldset>

          <fieldset className="space-y-2">
            <legend className="mb-1.5 text-sm font-semibold text-foreground">Notice period</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {NOTICE_OPTIONS.map(([value, label, hint]) => (
                <label
                  key={value}
                  className={cn(
                    "flex min-h-11 cursor-pointer flex-col justify-center rounded-lg border px-3 py-2 text-sm transition-colors",
                    form.notice === value
                      ? "border-[#1a9e5c] bg-[#1a9e5c]/8 text-foreground"
                      : "border-input text-muted-foreground hover:border-[#1a9e5c]/40",
                  )}
                >
                  <input
                    type="radio"
                    name={`${id}-notice`}
                    value={value}
                    checked={form.notice === value}
                    onChange={() => set("notice", value)}
                    className="sr-only"
                  />
                  <span className="font-semibold text-foreground">{label}</span>
                  <span className="text-xs">{hint}</span>
                </label>
              ))}
            </div>
            {form.notice !== "served" && (
              <div className="space-y-1.5 pt-1">
                <Label htmlFor={`${id}-noticeDays`}>Notice days not served</Label>
                <Input
                  id={`${id}-noticeDays`}
                  inputMode="numeric"
                  value={form.noticeDays}
                  onChange={(e) => set("noticeDays", e.target.value.replace(/\D/g, ""))}
                  className={cn(inputCls, "sm:max-w-40")}
                  aria-describedby={`${id}-noticeDays-hint`}
                />
                <p id={`${id}-noticeDays-hint`} className="text-xs text-muted-foreground">
                  Check your contract: 30 to 90 days. Paid on your full salary.
                </p>
              </div>
            )}
          </fieldset>

          <fieldset className="grid gap-4 sm:grid-cols-2">
            <legend className="mb-3 text-sm font-semibold text-foreground">Anything else</legend>
            <div className="space-y-1.5">
              <Label htmlFor={`${id}-other`}>Other pay owed to you (AED)</Label>
              <Input
                id={`${id}-other`}
                inputMode="decimal"
                placeholder="0"
                value={form.other}
                onChange={(e) => set("other", money(e.target.value))}
                className={inputCls}
                aria-describedby={`${id}-other-hint`}
              />
              <p id={`${id}-other-hint`} className="text-xs text-muted-foreground">
                Unpaid overtime, commission or bonus.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${id}-deduct`}>You owe the employer (AED)</Label>
              <Input
                id={`${id}-deduct`}
                inputMode="decimal"
                placeholder="0"
                value={form.deduct}
                onChange={(e) => set("deduct", money(e.target.value))}
                className={inputCls}
                aria-describedby={`${id}-deduct-hint`}
              />
              <p id={`${id}-deduct-hint`} className="text-xs text-muted-foreground">
                Salary advance or company loan.
              </p>
            </div>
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
          </fieldset>
        </div>

        {/* Result */}
        <div className="lg:sticky lg:top-24 lg:self-start">
          <div aria-live="polite" className="rounded-xl bg-[#eaf7f0] p-5 dark:bg-[#0c2418] sm:p-6">
            {!ready ? (
              <p className="text-sm text-muted-foreground">
                Enter your basic salary and start date to see your final settlement.
              </p>
            ) : error ? (
              <p className="text-sm font-medium text-destructive">{error}</p>
            ) : result && gratuity ? (
              <div className="space-y-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">
                    {result.net < 0 ? "You may owe your employer" : "Estimated final settlement"}
                  </p>
                  <p className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
                    {formatCurrency(Math.abs(result.net), "AED")}
                  </p>
                  {result.net < 0 ? (
                    <p className="mt-2 text-sm text-foreground">
                      The notice or deductions you owe are more than what you&apos;re due. Your employer usually
                      takes this out of your final pay first.
                    </p>
                  ) : deadline && (
                    <p className="mt-2 text-sm text-foreground">
                      Your employer should pay by <strong>{fmtDate(deadline)}</strong>, 14 days after your last
                      day.
                    </p>
                  )}
                </div>

                <dl className="grid gap-2 border-t border-[#1a9e5c]/20 pt-4 text-sm">
                  <Row label={`Unpaid salary (${num(form.salaryDays)} days)`}>
                    {formatCurrency(result.salaryOwed, "AED")}
                  </Row>
                  <Row label="Gratuity">{formatCurrency(result.gratuity, "AED")}</Row>
                  <Row label={`Unused leave (${num(form.leave)} days, basic)`}>
                    {formatCurrency(result.leaveEncashment, "AED")}
                  </Row>
                  {result.noticeToEmployee > 0 && (
                    <Row label={`Notice pay (${num(form.noticeDays)} days)`}>
                      {formatCurrency(result.noticeToEmployee, "AED")}
                    </Row>
                  )}
                  {result.otherDues > 0 && <Row label="Other pay owed">{formatCurrency(result.otherDues, "AED")}</Row>}
                  {result.noticeFromEmployee > 0 && (
                    <Row label={`Notice you owe (${num(form.noticeDays)} days)`}>
                      − {formatCurrency(result.noticeFromEmployee, "AED")}
                    </Row>
                  )}
                  {result.deductions > 0 && (
                    <Row label="Owed to employer">− {formatCurrency(result.deductions, "AED")}</Row>
                  )}
                </dl>

                <dl className="grid gap-2 border-t border-[#1a9e5c]/20 pt-4 text-xs text-muted-foreground">
                  <Row label="Service">
                    {gratuity.serviceYears.toLocaleString("en-AE", { maximumFractionDigits: 2 })} years
                  </Row>
                  <Row label="Daily rate, full salary">{formatCurrency(result.fullDailyRate, "AED")}</Row>
                  <Row label="Daily rate, basic">{formatCurrency(result.basicDailyRate, "AED")}</Row>
                </dl>

                {!gratuity.eligible && (
                  <p className="text-sm text-foreground">
                    No gratuity: it starts after one full year of service.
                  </p>
                )}
                {gratuity.capApplied && (
                  <p className="text-sm text-foreground">Gratuity is capped at two years&apos; basic salary.</p>
                )}

                <p className="text-xs text-muted-foreground">
                  Estimate only, not legal advice. Salary and notice pay use basic plus allowances; gratuity and
                  unused leave use basic only. Check the final figure with HR or MOHRE.
                </p>

                <Link
                  href="/signup"
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-[#1a9e5c] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#158a4f]"
                >
                  Plan your money between jobs <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              </div>
            ) : null}
          </div>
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
