"use client";

import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { ArrowRight, Calculator } from "lucide-react";
import { formatCurrency } from "@simple-expenses/utils";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  calculatePlanCost,
  INSTALLMENT_COST_CALCULATOR_PATH,
  INSTALLMENT_ERROR_MESSAGES,
  type PlanResult,
} from "@/lib/calculators/installment-cost";

type FormState = {
  price: string;
  cashback: string;
  splitFee: string;
  appPayments: string;
  appFee: string;
  bankPayments: string;
  bankFee: string;
  bankLosesRewards: boolean;
};

const DEFAULTS: FormState = {
  price: "",
  cashback: "1",
  splitFee: "",
  appPayments: "12",
  appFee: "",
  bankPayments: "12",
  bankFee: "51.45",
  bankLosesRewards: true,
};

/** Query keys used to make results shareable (canonical stays the clean URL). */
const PARAMS: Record<keyof FormState, string> = {
  price: "price",
  cashback: "cb",
  splitFee: "fee4",
  appPayments: "app",
  appFee: "appfee",
  bankPayments: "bank",
  bankFee: "bankfee",
  bankLosesRewards: "keep",
};

const num = (s: string) => (s.trim() === "" ? 0 : Number(s.replace(/,/g, "")));
const money = (s: string) => s.replace(/[^\d.,]/g, "");
const AED = (n: number) => formatCurrency(n, "AED");

type Props = {
  /** "full" for the calculator page, "compact" for embedding in blog posts. */
  variant?: "full" | "compact";
  className?: string;
};

export default function InstallmentCostCalculator({ variant = "full", className }: Props) {
  const id = useId();
  const full = variant === "full";
  const [form, setForm] = useState<FormState>(DEFAULTS);

  // Read shared inputs from the URL once (full page only).
  useEffect(() => {
    if (!full) return;
    const q = new URLSearchParams(window.location.search);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration from URL
    setForm((f) => {
      const next = { ...f };
      for (const key of Object.keys(PARAMS) as (keyof FormState)[]) {
        const v = q.get(PARAMS[key]);
        if (v === null) continue;
        if (key === "bankLosesRewards") next.bankLosesRewards = v !== "1";
        else next[key] = v;
      }
      return next;
    });
  }, [full]);

  // Keep the URL in step on the full page so results can be shared.
  useEffect(() => {
    if (!full || !form.price) return;
    const q = new URLSearchParams();
    for (const key of Object.keys(PARAMS) as (keyof FormState)[]) {
      if (key === "bankLosesRewards") {
        if (!form.bankLosesRewards) q.set(PARAMS[key], "1");
        continue;
      }
      const v = form[key].replace(/,/g, "");
      if (v !== "" && v !== DEFAULTS[key]) q.set(PARAMS[key], v);
    }
    window.history.replaceState(null, "", `${window.location.pathname}?${q.toString()}`);
  }, [full, form]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const ready = form.price.trim() !== "";
  const price = num(form.price);
  const cashbackPercent = num(form.cashback);

  const plan = (payments: number, fee: string, atCheckout: boolean, loseRewards: boolean) =>
    ready
      ? calculatePlanCost({
          price,
          payments,
          fee: num(fee),
          firstPaymentAtCheckout: atCheckout,
          cashbackPercent,
          loseRewards,
        })
      : null;

  const plans = [
    {
      key: "split",
      title: "Split in 4",
      subtitle: "Tabby Pay in 4, Tamara",
      calc: plan(4, form.splitFee, true, false),
    },
    {
      key: "app",
      title: "Longer app plan",
      subtitle: "Tabby or Tamara, up to 12 payments",
      calc: plan(Math.round(num(form.appPayments)), form.appFee, true, false),
    },
    {
      key: "bank",
      title: "Bank 0% plan",
      subtitle: "On your credit card",
      calc: plan(Math.round(num(form.bankPayments)), form.bankFee, false, form.bankLosesRewards),
    },
  ] as const;

  const firstError = plans.find((p) => p.calc && !p.calc.ok)?.calc;
  const priceError = firstError && !firstError.ok ? INSTALLMENT_ERROR_MESSAGES[firstError.error] : null;
  const okPlans = plans.flatMap((p) => (p.calc?.ok ? [{ ...p, result: p.calc.result }] : []));
  const cheapest =
    okPlans.length === plans.length ? Math.min(...okPlans.map((p) => p.result.extraCost)) : null;

  const inputCls = "h-11 text-base";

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
            {full ? "Compare what each plan really costs" : "What would this purchase really cost?"}
          </h2>
          <p className="text-sm text-muted-foreground">If every payment is made on time</p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-price`}>Price (AED)</Label>
          <Input
            id={`${id}-price`}
            inputMode="decimal"
            placeholder="e.g. 2,400"
            value={form.price}
            onChange={(e) => set("price", money(e.target.value))}
            className={inputCls}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-cashback`}>Your card&apos;s cashback (%)</Label>
          <Input
            id={`${id}-cashback`}
            inputMode="decimal"
            value={form.cashback}
            onChange={(e) => set("cashback", e.target.value.replace(/[^\d.]/g, ""))}
            className={inputCls}
            aria-describedby={`${id}-cashback-hint`}
          />
          <p id={`${id}-cashback-hint`} className="text-xs text-muted-foreground">
            What you&apos;d earn paying in full by card. 0 if none.
          </p>
        </div>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        {plans.map((p) => {
          const result = p.calc?.ok ? p.calc.result : null;
          const best = result && cheapest !== null && result.extraCost === cheapest;
          return (
            <div
              key={p.key}
              className={cn(
                "flex flex-col rounded-xl border p-4",
                best ? "border-[#1a9e5c] bg-[#eaf7f0] dark:bg-[#0c2418]" : "border-input",
              )}
            >
              <div className="mb-3 flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-bold text-foreground">{p.title}</h3>
                  <p className="text-xs text-muted-foreground">{p.subtitle}</p>
                </div>
                {best && (
                  <span className="shrink-0 rounded-full bg-[#1a9e5c] px-2 py-0.5 text-xs font-semibold text-white">
                    Cheapest
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                {p.key === "split" && (
                  <PlanField id={`${id}-splitFee`} label="Fee (AED)" className="col-span-2">
                    <Input
                      id={`${id}-splitFee`}
                      inputMode="decimal"
                      placeholder="0"
                      value={form.splitFee}
                      onChange={(e) => set("splitFee", money(e.target.value))}
                      className={inputCls}
                    />
                  </PlanField>
                )}
                {p.key === "split" && (
                  <p className="col-span-2 text-xs text-muted-foreground">
                    Tabby Pay in 4 has no fee. Tamara can add 1% plus VAT: enter the fee shown at checkout.
                  </p>
                )}
                {p.key === "app" && (
                  <>
                    <PlanField id={`${id}-appPayments`} label="Payments">
                      <Input
                        id={`${id}-appPayments`}
                        inputMode="numeric"
                        value={form.appPayments}
                        onChange={(e) => set("appPayments", e.target.value.replace(/\D/g, ""))}
                        className={inputCls}
                      />
                    </PlanField>
                    <PlanField id={`${id}-appFee`} label="Service fee (AED)">
                      <Input
                        id={`${id}-appFee`}
                        inputMode="decimal"
                        placeholder="0"
                        value={form.appFee}
                        onChange={(e) => set("appFee", money(e.target.value))}
                        className={inputCls}
                      />
                    </PlanField>
                    <p className="col-span-2 text-xs text-muted-foreground">
                      The app shows any fee before you confirm the plan.
                    </p>
                  </>
                )}
                {p.key === "bank" && (
                  <>
                    <PlanField id={`${id}-bankPayments`} label="Months">
                      <Input
                        id={`${id}-bankPayments`}
                        inputMode="numeric"
                        value={form.bankPayments}
                        onChange={(e) => set("bankPayments", e.target.value.replace(/\D/g, ""))}
                        className={inputCls}
                      />
                    </PlanField>
                    <PlanField id={`${id}-bankFee`} label="Processing fee (AED)">
                      <Input
                        id={`${id}-bankFee`}
                        inputMode="decimal"
                        value={form.bankFee}
                        onChange={(e) => set("bankFee", money(e.target.value))}
                        className={inputCls}
                      />
                    </PlanField>
                    <label className="col-span-2 flex min-h-11 cursor-pointer items-center gap-2 text-sm text-foreground">
                      <input
                        type="checkbox"
                        checked={form.bankLosesRewards}
                        onChange={(e) => set("bankLosesRewards", e.target.checked)}
                        className="h-4 w-4 accent-[#1a9e5c]"
                      />
                      No cashback on the converted amount
                    </label>
                  </>
                )}
              </div>

              <div aria-live="polite" className="mt-4 flex-1 border-t border-[#1a9e5c]/20 pt-3">
                {result ? <PlanSummary result={result} /> : !ready ? (
                  <p className="text-sm text-muted-foreground">Enter a price to compare.</p>
                ) : (
                  <p className="text-sm font-medium text-destructive">
                    {p.calc && !p.calc.ok ? INSTALLMENT_ERROR_MESSAGES[p.calc.error] : null}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {ready && !priceError && (
        <p className="mt-4 text-xs text-muted-foreground">
          Cost is compared with paying {AED(price)} in full today by card. Paying late changes everything: a missed
          bank payment brings your card&apos;s late fee and interest, and missed app payments can pause your account
          or affect your credit score.
        </p>
      )}

      {full ? (
        ready && !priceError ? (
          <Link
            href="/signup"
            className="mt-5 inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-[#1a9e5c] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#158a4f]"
          >
            Track every installment in one place <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        ) : null
      ) : (
        <Link
          href={INSTALLMENT_COST_CALCULATOR_PATH}
          className="mt-4 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-[#1a9e5c] hover:underline"
        >
          Open the full calculator <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      )}
    </section>
  );
}

function PlanField({
  id,
  label,
  className,
  children,
}: {
  id: string;
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("space-y-1", className)}>
      <Label htmlFor={id} className="text-xs">
        {label}
      </Label>
      {children}
    </div>
  );
}

function PlanSummary({ result }: { result: PlanResult }) {
  return (
    <div className="space-y-2 text-sm">
      <p className="text-foreground">
        <span className="text-2xl font-extrabold tracking-tight">{AED(result.extraCost)}</span>{" "}
        <span className="text-muted-foreground">extra ({result.costPercent}%)</span>
      </p>
      <dl className="grid gap-1">
        <Row label="Payments">
          {result.payments} × {AED(result.installment)}
        </Row>
        <Row label="Fees">{AED(result.fee)}</Row>
        <Row label="Cashback lost">{AED(result.rewardsLost)}</Row>
        <Row label="Like borrowing at">
          {result.aprPercent !== null
            ? `${result.aprPercent}% a year`
            : result.extraCost === 0
              ? "0% a year"
              : "Not applicable"}
        </Row>
      </dl>
    </div>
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
