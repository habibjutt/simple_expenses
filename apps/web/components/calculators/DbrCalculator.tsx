"use client";

import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { ArrowRight, Calculator } from "lucide-react";
import { formatCurrency } from "@simple-expenses/utils";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  calculateDbr,
  DBR_CAP_PERCENT,
  DBR_ERROR_MESSAGES,
  DBR_RETIREMENT_CAP_PERCENT,
  DEFAULT_CARD_LIMIT_PERCENT,
  PERSONAL_LOAN_MAX_MONTHS,
} from "@/lib/calculators/dbr";
import { LOAN_EMI_CALCULATOR_PATH } from "@/lib/calculators/loan-emi";

type FormState = {
  salary: string;
  other: string;
  loans: string;
  cards: string;
  cardPct: string;
  cap: "50" | "30";
  rate: string;
  months: string;
};

const DEFAULTS: FormState = {
  salary: "",
  other: "",
  loans: "",
  cards: "",
  cardPct: String(DEFAULT_CARD_LIMIT_PERCENT),
  cap: "50",
  rate: "6",
  months: String(PERSONAL_LOAN_MAX_MONTHS),
};

/** Query keys used to make results shareable (canonical stays the clean URL). */
const PARAMS: Record<keyof FormState, string> = {
  salary: "salary",
  other: "other",
  loans: "loans",
  cards: "cards",
  cardPct: "cardpct",
  cap: "cap",
  rate: "rate",
  months: "months",
};

const num = (s: string) => (s.trim() === "" ? 0 : Number(s.replace(/,/g, "")));
const money = (s: string) => s.replace(/[^\d.,]/g, "");
const decimal = (s: string) => s.replace(/[^\d.]/g, "");
const AED = (n: number) => formatCurrency(n, "AED");

export default function DbrCalculator({ className }: { className?: string }) {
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
        if (key === "cap") next.cap = v === "30" ? "30" : "50";
        else next[key] = v;
      }
      return next;
    });
  }, []);

  // Keep the URL in step so results can be shared.
  useEffect(() => {
    if (!form.salary) return;
    const q = new URLSearchParams();
    for (const key of Object.keys(PARAMS) as (keyof FormState)[]) {
      const v = form[key].replace(/,/g, "");
      if (v !== "" && v !== DEFAULTS[key]) q.set(PARAMS[key], v);
    }
    window.history.replaceState(null, "", `${window.location.pathname}?${q.toString()}`);
  }, [form]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const ready = form.salary.trim() !== "";
  const calc = ready
    ? calculateDbr({
        salary: num(form.salary),
        otherIncome: num(form.other),
        loanPayments: num(form.loans),
        cardLimits: num(form.cards),
        cardLimitPercent: num(form.cardPct),
        capPercent: Number(form.cap),
        newLoanRatePercent: num(form.rate),
        newLoanMonths: Math.round(num(form.months)),
      })
    : null;
  const result = calc?.ok ? calc.result : null;

  const inputCls = "h-11 text-base";
  const field = (
    key: keyof Omit<FormState, "cap">,
    label: string,
    opts: { hint?: string; placeholder?: string; clean?: (s: string) => string } = {},
  ) => (
    <div className="space-y-1.5">
      <Label htmlFor={`${id}-${key}`}>{label}</Label>
      <Input
        id={`${id}-${key}`}
        inputMode="decimal"
        placeholder={opts.placeholder}
        value={form[key]}
        onChange={(e) => set(key, (opts.clean ?? money)(e.target.value))}
        className={inputCls}
        aria-describedby={opts.hint ? `${id}-${key}-hint` : undefined}
      />
      {opts.hint && (
        <p id={`${id}-${key}-hint`} className="text-xs text-muted-foreground">
          {opts.hint}
        </p>
      )}
    </div>
  );

  const barPct = result ? Math.min(100, result.dbrPercent) : 0;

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
            Calculate your debt burden ratio
          </h2>
          <p className="text-sm text-muted-foreground">Central Bank of the UAE, Regulation 29/2011</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-8">
        <div className="space-y-6">
          <fieldset className="grid gap-4 sm:grid-cols-2">
            <legend className="mb-3 text-sm font-semibold text-foreground">Income</legend>
            {field("salary", "Gross monthly salary (AED)", { placeholder: "e.g. 20,000", hint: "Total salary before deductions." })}
            {field("other", "Other regular income (AED a month)", { placeholder: "0", hint: "e.g. rent you receive." })}
          </fieldset>

          <fieldset className="grid gap-4 sm:grid-cols-2">
            <legend className="mb-3 text-sm font-semibold text-foreground">What you already pay</legend>
            {field("loans", "Loan installments (AED a month)", {
              placeholder: "0",
              hint: "Personal, car, home and any other loans together.",
            })}
            {field("cards", "Total credit card limits (AED)", { placeholder: "0", hint: "Add up the limits, not the balances." })}
            {field("cardPct", "Share of card limit counted (%)", {
              clean: decimal,
              hint: "Many banks count 5% of the limit a month, even with no balance.",
            })}
          </fieldset>

          <fieldset className="space-y-1.5">
            <legend className="text-sm font-semibold text-foreground">Limit that applies</legend>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ["50", `${DBR_CAP_PERCENT}% of income`, "Standard limit"],
                  ["30", `${DBR_RETIREMENT_CAP_PERCENT}% of income`, "Loan runs past retirement"],
                ] as const
              ).map(([value, label, hint]) => (
                <label
                  key={value}
                  className={cn(
                    "flex min-h-11 cursor-pointer flex-col justify-center rounded-lg border px-3 py-2 text-sm transition-colors",
                    form.cap === value
                      ? "border-[#1a9e5c] bg-[#1a9e5c]/8 text-foreground"
                      : "border-input text-muted-foreground hover:border-[#1a9e5c]/40",
                  )}
                >
                  <input
                    type="radio"
                    name={`${id}-cap`}
                    value={value}
                    checked={form.cap === value}
                    onChange={() => set("cap", value)}
                    className="sr-only"
                  />
                  <span className="font-semibold text-foreground">{label}</span>
                  <span className="text-xs">{hint}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="grid gap-4 sm:grid-cols-2">
            <legend className="mb-3 text-sm font-semibold text-foreground">For a new personal loan</legend>
            {field("rate", "Interest rate (% a year, reducing)", {
              clean: decimal,
              hint: "Use the rate your bank offers you.",
            })}
            {field("months", "Term (months)", {
              clean: (s) => s.replace(/\D/g, ""),
              hint: `At most ${PERSONAL_LOAN_MAX_MONTHS} months for personal loans.`,
            })}
          </fieldset>
        </div>

        <div className="lg:sticky lg:top-24 lg:self-start">
          <div aria-live="polite" className="rounded-xl bg-[#eaf7f0] p-5 dark:bg-[#0c2418] sm:p-6">
            {!ready ? (
              <p className="text-sm text-muted-foreground">Enter your gross salary to see your debt burden ratio.</p>
            ) : calc && !calc.ok ? (
              <p className="text-sm font-medium text-destructive">{DBR_ERROR_MESSAGES[calc.error]}</p>
            ) : result ? (
              <div className="space-y-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Your debt burden ratio</p>
                  <p className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
                    {result.dbrPercent}%
                  </p>
                  <div
                    className="relative mt-3 h-2.5 rounded-full bg-background"
                    role="img"
                    aria-label={`${result.dbrPercent}% of a ${result.capPercent}% limit`}
                  >
                    <div
                      className={cn("h-full rounded-full", result.overCap ? "bg-destructive" : "bg-[#1a9e5c]")}
                      style={{ width: `${barPct}%` }}
                    />
                    <div
                      className="absolute -top-1 h-4.5 w-0.5 bg-foreground"
                      style={{ left: `${result.capPercent}%` }}
                      aria-hidden
                    />
                  </div>
                  <p className="mt-2 text-sm text-foreground">
                    {result.overCap
                      ? `Over the ${result.capPercent}% limit by ${AED(-result.headroom)} a month. Banks can't lend you more until this comes down.`
                      : `${AED(result.headroom)} a month of room under the ${result.capPercent}% limit.`}
                  </p>
                </div>

                <dl className="grid gap-2 border-t border-[#1a9e5c]/20 pt-4 text-sm">
                  <Row label="Monthly income">{AED(result.income)}</Row>
                  <Row label="Loan installments">{AED(num(form.loans))}</Row>
                  <Row label={`Cards (${num(form.cardPct)}% of limits)`}>{AED(result.cardPayment)}</Row>
                  <Row label="Total counted">{AED(result.obligations)}</Row>
                </dl>

                {!result.overCap && (
                  <div className="border-t border-[#1a9e5c]/20 pt-4">
                    <p className="text-sm font-medium text-muted-foreground">Largest new personal loan, roughly</p>
                    <p className="text-2xl font-extrabold tracking-tight text-foreground">
                      {AED(result.maxNewPersonalLoan)}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {result.maxByHeadroom > result.maxBySalaryMultiple
                        ? `Limited by the 20 × income rule (${AED(result.maxBySalaryMultiple)}).`
                        : `What ${AED(Math.max(0, result.headroom))} a month repays over ${Math.round(num(form.months))} months at ${num(form.rate)}%.`}
                    </p>
                  </div>
                )}

                <p className="text-xs text-muted-foreground">
                  Estimate only. Each bank counts income and cards its own way and also checks your credit score.
                </p>

                <div className="flex flex-wrap gap-2">
                  <Link
                    href={LOAN_EMI_CALCULATOR_PATH}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[#1a9e5c] px-4 text-sm font-semibold text-[#1a9e5c] transition-colors hover:bg-[#1a9e5c]/10"
                  >
                    Work out a loan&apos;s EMI <ArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                  <Link
                    href="/signup"
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-[#1a9e5c] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#158a4f]"
                  >
                    Track your cards and loans <ArrowRight className="h-4 w-4" aria-hidden />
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
