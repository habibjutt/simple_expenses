"use client";

import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { ArrowRight, Calculator, TriangleAlert } from "lucide-react";
import { formatCurrency } from "@simple-expenses/utils";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  calculateLoan,
  CAR_LOAN_MAX_LTV,
  CAR_LOAN_MAX_MONTHS,
  LOAN_ERROR_MESSAGES,
  PERSONAL_LOAN_MAX_MONTHS,
  type RateType,
} from "@/lib/calculators/loan-emi";
import { DBR_CALCULATOR_PATH } from "@/lib/calculators/dbr";

type LoanType = "personal" | "car";

type FormState = {
  type: LoanType;
  amount: string;
  price: string;
  down: string;
  rate: string;
  rateType: RateType;
  months: string;
};

const DEFAULTS: FormState = {
  type: "personal",
  amount: "",
  price: "",
  down: "",
  rate: "",
  rateType: "reducing",
  months: "48",
};

/** Query keys used to make results shareable (canonical stays the clean URL). */
const PARAMS: Record<keyof FormState, string> = {
  type: "type",
  amount: "amount",
  price: "price",
  down: "down",
  rate: "rate",
  rateType: "ratetype",
  months: "months",
};

const num = (s: string) => (s.trim() === "" ? 0 : Number(s.replace(/,/g, "")));
const money = (s: string) => s.replace(/[^\d.,]/g, "");
const AED = (n: number) => formatCurrency(n, "AED");

export default function LoanEmiCalculator({ className }: { className?: string }) {
  const id = useId();
  const [form, setForm] = useState<FormState>(DEFAULTS);

  // Read shared inputs from the URL once.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration from URL
    setForm((f) => {
      const next = { ...f };
      for (const key of Object.keys(PARAMS) as (keyof FormState)[]) {
        const v = q.get(PARAMS[key]);
        if (v === null) continue;
        if (key === "type") next.type = v === "car" ? "car" : "personal";
        else if (key === "rateType") next.rateType = v === "flat" ? "flat" : "reducing";
        else next[key] = v;
      }
      return next;
    });
  }, []);

  const car = form.type === "car";

  // Keep the URL in step so results can be shared.
  useEffect(() => {
    const hasAmount = car ? form.price : form.amount;
    if (!hasAmount || !form.rate) return;
    const q = new URLSearchParams();
    for (const key of Object.keys(PARAMS) as (keyof FormState)[]) {
      if (car && key === "amount") continue;
      if (!car && (key === "price" || key === "down")) continue;
      const v = form[key].replace(/,/g, "");
      if (v !== "" && v !== DEFAULTS[key]) q.set(PARAMS[key], v);
    }
    window.history.replaceState(null, "", `${window.location.pathname}?${q.toString()}`);
  }, [form, car]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const setType = (type: LoanType) =>
    setForm((f) => ({
      ...f,
      type,
      // Move the term to the new type's legal maximum if it was left on the other type's.
      months:
        type === "car" && f.months === String(PERSONAL_LOAN_MAX_MONTHS)
          ? String(CAR_LOAN_MAX_MONTHS)
          : type === "personal" && f.months === String(CAR_LOAN_MAX_MONTHS)
            ? String(PERSONAL_LOAN_MAX_MONTHS)
            : f.months,
    }));

  const price = num(form.price);
  const loanAmount = car ? Math.max(0, price - num(form.down)) : num(form.amount);
  const months = Math.round(num(form.months));
  const ready = (car ? form.price.trim() !== "" : form.amount.trim() !== "") && form.rate.trim() !== "";

  const calc = ready
    ? calculateLoan({ amount: loanAmount, ratePercent: num(form.rate), rateType: form.rateType, months })
    : null;
  const result = calc?.ok ? calc.result : null;

  const maxMonths = car ? CAR_LOAN_MAX_MONTHS : PERSONAL_LOAN_MAX_MONTHS;
  const warnings: string[] = [];
  if (result && months > maxMonths) {
    warnings.push(
      `Central Bank rules cap ${car ? "car" : "personal"} loans at ${maxMonths} months, so banks won't offer ${months}.`,
    );
  }
  if (result && car && price > 0 && loanAmount > price * CAR_LOAN_MAX_LTV) {
    warnings.push(
      `Banks can lend at most 80% of the car's value, so you'd need a down payment of at least ${AED(price * (1 - CAR_LOAN_MAX_LTV))}.`,
    );
  }

  const inputCls = "h-11 text-base";
  const choice = <T extends string>(
    name: string,
    value: T,
    current: T,
    onPick: (v: T) => void,
    label: string,
    hint: string,
  ) => (
    <label
      key={value}
      className={cn(
        "flex min-h-11 cursor-pointer flex-col justify-center rounded-lg border px-3 py-2 text-sm transition-colors",
        current === value
          ? "border-[#1a9e5c] bg-[#1a9e5c]/8 text-foreground"
          : "border-input text-muted-foreground hover:border-[#1a9e5c]/40",
      )}
    >
      <input
        type="radio"
        name={`${id}-${name}`}
        value={value}
        checked={current === value}
        onChange={() => onPick(value)}
        className="sr-only"
      />
      <span className="font-semibold text-foreground">{label}</span>
      <span className="text-xs">{hint}</span>
    </label>
  );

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
            Calculate your monthly payment
          </h2>
          <p className="text-sm text-muted-foreground">Personal and car loans in the UAE</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-8">
        <div className="space-y-5">
          <fieldset className="space-y-1.5">
            <legend className="text-sm font-semibold text-foreground">Loan type</legend>
            <div className="grid grid-cols-2 gap-2">
              {choice("type", "personal", form.type, setType, "Personal loan", "Up to 48 months")}
              {choice("type", "car", form.type, setType, "Car loan", "Up to 60 months, 80% of value")}
            </div>
          </fieldset>

          {car ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor={`${id}-price`}>Car price (AED)</Label>
                <Input
                  id={`${id}-price`}
                  inputMode="decimal"
                  placeholder="e.g. 100,000"
                  value={form.price}
                  onChange={(e) => set("price", money(e.target.value))}
                  className={inputCls}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={`${id}-down`}>Down payment (AED)</Label>
                <Input
                  id={`${id}-down`}
                  inputMode="decimal"
                  placeholder="e.g. 20,000"
                  value={form.down}
                  onChange={(e) => set("down", money(e.target.value))}
                  className={inputCls}
                  aria-describedby={`${id}-down-hint`}
                />
                <p id={`${id}-down-hint`} className="text-xs text-muted-foreground">
                  {price > 0 ? `Loan: ${AED(loanAmount)}` : "At least 20% of the price."}
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-1.5">
              <Label htmlFor={`${id}-amount`}>Loan amount (AED)</Label>
              <Input
                id={`${id}-amount`}
                inputMode="decimal"
                placeholder="e.g. 100,000"
                value={form.amount}
                onChange={(e) => set("amount", money(e.target.value))}
                className={inputCls}
              />
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor={`${id}-rate`}>Interest rate (% a year)</Label>
              <Input
                id={`${id}-rate`}
                inputMode="decimal"
                placeholder="e.g. 6"
                value={form.rate}
                onChange={(e) => set("rate", e.target.value.replace(/[^\d.]/g, ""))}
                className={inputCls}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${id}-months`}>Term (months)</Label>
              <Input
                id={`${id}-months`}
                inputMode="numeric"
                value={form.months}
                onChange={(e) => set("months", e.target.value.replace(/\D/g, ""))}
                className={inputCls}
              />
            </div>
          </div>

          <fieldset className="space-y-1.5">
            <legend className="text-sm font-semibold text-foreground">How the rate is quoted</legend>
            <div className="grid grid-cols-2 gap-2">
              {choice("ratetype", "reducing", form.rateType, (v) => set("rateType", v), "Reducing balance", "Effective rate, APR")}
              {choice("ratetype", "flat", form.rateType, (v) => set("rateType", v), "Flat rate", "Often used for car loans")}
            </div>
          </fieldset>
        </div>

        <div className="lg:sticky lg:top-24 lg:self-start">
          <div aria-live="polite" className="rounded-xl bg-[#eaf7f0] p-5 dark:bg-[#0c2418] sm:p-6">
            {!ready ? (
              <p className="text-sm text-muted-foreground">
                Enter the {car ? "car price" : "loan amount"} and interest rate to see your monthly payment.
              </p>
            ) : calc && !calc.ok ? (
              <p className="text-sm font-medium text-destructive">{LOAN_ERROR_MESSAGES[calc.error]}</p>
            ) : result ? (
              <div className="space-y-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Monthly payment (EMI)</p>
                  <p className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">{AED(result.emi)}</p>
                  <p className="mt-2 text-sm text-foreground">
                    {form.rateType === "flat"
                      ? `A ${num(form.rate)}% flat rate is about ${result.reducingRatePercent}% a year on a reducing balance.`
                      : `${num(form.rate)}% on a reducing balance is about ${result.flatRatePercent}% flat.`}
                  </p>
                </div>

                {warnings.map((w) => (
                  <p key={w} className="flex gap-2 text-sm text-foreground">
                    <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden />
                    {w}
                  </p>
                ))}

                <dl className="grid gap-2 border-t border-[#1a9e5c]/20 pt-4 text-sm">
                  <Row label="Amount borrowed">{AED(loanAmount)}</Row>
                  <Row label="Total interest">{AED(result.totalInterest)}</Row>
                  <Row label={`Total of ${months} payments`}>{AED(result.totalPaid)}</Row>
                </dl>

                <details className="rounded-lg border border-[#1a9e5c]/20 px-3 py-2 text-sm">
                  <summary className="cursor-pointer font-medium text-foreground">Year-by-year breakdown</summary>
                  <table className="mt-2 w-full text-right text-xs">
                    <thead className="text-muted-foreground">
                      <tr>
                        <th className="py-1 text-left font-medium">Year</th>
                        <th className="py-1 font-medium">Principal</th>
                        <th className="py-1 font-medium">Interest</th>
                        <th className="py-1 font-medium">Left to pay</th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.schedule.map((y) => (
                        <tr key={y.year} className="border-t border-[#1a9e5c]/10">
                          <td className="py-1 text-left">{y.year}</td>
                          <td className="py-1">{AED(y.principal)}</td>
                          <td className="py-1">{AED(y.interest)}</td>
                          <td className="py-1">{AED(y.balance)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </details>

                <p className="text-xs text-muted-foreground">
                  Estimate only. Banks also add fees, and some require life or car insurance. Your rate depends on
                  your salary, employer and credit score.
                </p>

                <div className="flex flex-wrap gap-2">
                  <Link
                    href={DBR_CALCULATOR_PATH}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[#1a9e5c] px-4 text-sm font-semibold text-[#1a9e5c] transition-colors hover:bg-[#1a9e5c]/10"
                  >
                    Can I afford it? Check your DBR <ArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                  <Link
                    href="/signup"
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-[#1a9e5c] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#158a4f]"
                  >
                    Budget for the payment <ArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                </div>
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
