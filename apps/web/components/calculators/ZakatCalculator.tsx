"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { ArrowRight, HandCoins } from "lucide-react";
import { formatCurrency } from "@simple-expenses/utils";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  calculateZakat,
  GOLD_KARATS,
  GOLD_NISAB_GRAMS,
  SILVER_NISAB_GRAMS,
  ZAKAT_ERROR_MESSAGES,
  type GoldKarat,
  type NisabBasis,
} from "@/lib/calculators/zakat";

type MoneyKey = "goldPrice" | "silverPrice" | "cash" | "investments" | "tradeGoods" | "receivables" | "debts" | "silverGrams";
type FormState = Record<MoneyKey, string> & { basis: NisabBasis; gold: Record<GoldKarat, string> };

const DEFAULTS: FormState = {
  basis: "gold",
  goldPrice: "",
  silverPrice: "",
  cash: "",
  investments: "",
  tradeGoods: "",
  receivables: "",
  debts: "",
  silverGrams: "",
  gold: { 24: "", 22: "", 21: "", 18: "" },
};

// Inputs are deliberately not synced to the URL: total wealth is more private than a salary.

const n = (v: string) => (v.trim() === "" ? 0 : Number(v.replace(/,/g, "")));
const aed = (x: number) => formatCurrency(x, "AED");
const clean = (v: string) => v.replace(/[^\d.,]/g, "");

export default function ZakatCalculator({ className }: { className?: string }) {
  const id = useId();
  const [form, setForm] = useState<FormState>(DEFAULTS);
  const set = (key: MoneyKey, value: string) => setForm((f) => ({ ...f, [key]: clean(value) }));
  const setGold = (karat: GoldKarat, value: string) =>
    setForm((f) => ({ ...f, gold: { ...f.gold, [karat]: clean(value) } }));

  const anyAsset =
    [form.cash, form.investments, form.tradeGoods, form.receivables, form.silverGrams].some((v) => v.trim() !== "") ||
    GOLD_KARATS.some((k) => form.gold[k].trim() !== "");

  const calc = anyAsset
    ? calculateZakat({
        nisabBasis: form.basis,
        goldPricePerGram: n(form.goldPrice),
        silverPricePerGram: n(form.silverPrice),
        cash: n(form.cash),
        goldGrams: Object.fromEntries(GOLD_KARATS.map((k) => [k, n(form.gold[k])])),
        silverGrams: n(form.silverGrams),
        investments: n(form.investments),
        tradeGoods: n(form.tradeGoods),
        receivables: n(form.receivables),
        debts: n(form.debts),
      })
    : null;
  const result = calc?.ok ? calc.result : null;

  const field = (key: MoneyKey, label: string, hint?: string, placeholder = "0") => (
    <div className="space-y-1.5">
      <Label htmlFor={`${id}-${key}`}>{label}</Label>
      <Input
        id={`${id}-${key}`}
        inputMode="decimal"
        placeholder={placeholder}
        value={form[key]}
        onChange={(e) => set(key, e.target.value)}
        className="h-11 text-base"
        aria-describedby={hint ? `${id}-${key}-hint` : undefined}
      />
      {hint && (
        <p id={`${id}-${key}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  );

  const groupTitle = "text-sm font-semibold text-foreground";

  return (
    <section
      aria-labelledby={`${id}-title`}
      className={cn("not-prose rounded-2xl border border-[#1a9e5c]/25 bg-background p-5 shadow-sm sm:p-8", className)}
    >
      <div className="mb-5 flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1a9e5c]/10 text-[#1a9e5c]">
          <HandCoins className="h-5 w-5" aria-hidden />
        </span>
        <div>
          <h2 id={`${id}-title`} className="text-lg font-bold leading-tight text-foreground sm:text-xl">
            Calculate your zakat
          </h2>
          <p className="text-sm text-muted-foreground">2.5% of zakatable wealth held for a lunar year</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-8">
        {/* Inputs */}
        <div className="grid content-start gap-6">
          <fieldset className="grid gap-4 sm:grid-cols-2">
            <legend className={cn(groupTitle, "mb-3")}>1. Today&apos;s prices</legend>
            {field("goldPrice", "24K gold, AED per gram", "From your jeweller, bank or a gold-rate site.", "e.g. 400")}
            {field("silverPrice", "Silver, AED per gram", "Only needed for the silver nisab or silver you own.")}
            <div className="sm:col-span-2 space-y-1.5">
              <p className="text-sm font-medium" id={`${id}-basis`}>
                Nisab standard
              </p>
              <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-labelledby={`${id}-basis`}>
                {(
                  [
                    ["gold", `Gold (${GOLD_NISAB_GRAMS} g)`, "UAE Awqaf for cash"],
                    ["silver", `Silver (${SILVER_NISAB_GRAMS} g)`, "Lower threshold"],
                  ] as const
                ).map(([value, label, hint]) => (
                  <label
                    key={value}
                    className={cn(
                      "flex min-h-11 cursor-pointer flex-col justify-center rounded-lg border px-3 py-2 text-sm transition-colors",
                      form.basis === value
                        ? "border-[#1a9e5c] bg-[#1a9e5c]/8 text-foreground"
                        : "border-input text-muted-foreground hover:border-[#1a9e5c]/40",
                    )}
                  >
                    <input
                      type="radio"
                      name={`${id}-basis`}
                      value={value}
                      checked={form.basis === value}
                      onChange={() => setForm((f) => ({ ...f, basis: value }))}
                      className="sr-only"
                    />
                    <span className="font-semibold text-foreground">{label}</span>
                    <span className="text-xs">{hint}</span>
                  </label>
                ))}
              </div>
            </div>
          </fieldset>

          <fieldset className="grid gap-4 sm:grid-cols-2">
            <legend className={cn(groupTitle, "mb-3")}>2. What you own</legend>
            {field("cash", "Cash and bank balances (AED)", "Current, savings and deposit accounts, and cash at home.")}
            {field("investments", "Shares and funds (AED)", "Today's market value.")}
            {field("tradeGoods", "Goods held for sale (AED)")}
            {field("receivables", "Money owed to you (AED)", "Only what you expect to get back.")}
          </fieldset>

          <fieldset className="grid gap-4">
            <legend className={cn(groupTitle, "mb-3")}>3. Gold and silver, in grams</legend>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {GOLD_KARATS.map((k) => (
                <div key={k} className="space-y-1.5">
                  <Label htmlFor={`${id}-gold-${k}`}>{k}K gold</Label>
                  <Input
                    id={`${id}-gold-${k}`}
                    inputMode="decimal"
                    placeholder="0"
                    value={form.gold[k]}
                    onChange={(e) => setGold(k, e.target.value)}
                    className="h-11 text-base"
                  />
                </div>
              ))}
            </div>
            <div className="sm:max-w-[calc(50%-0.5rem)]">{field("silverGrams", "Silver (grams)")}</div>
          </fieldset>

          <fieldset className="grid gap-4 sm:grid-cols-2">
            <legend className={cn(groupTitle, "mb-3")}>4. What you owe now</legend>
            {field("debts", "Debts and bills due now (AED)", "e.g. a credit card balance or loan payment that's due.")}
          </fieldset>
        </div>

        {/* Result */}
        <div aria-live="polite" className="h-fit rounded-xl bg-[#eaf7f0] p-5 dark:bg-[#0c2418] sm:p-6 lg:sticky lg:top-24">
          {!calc ? (
            <p className="text-sm text-muted-foreground">
              Enter today&apos;s gold price and what you own to see whether zakat is due and how much.
            </p>
          ) : !calc.ok ? (
            <p className="text-sm font-medium text-destructive">{ZAKAT_ERROR_MESSAGES[calc.error]}</p>
          ) : result ? (
            <div className="space-y-4">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Zakat due</p>
                <p className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">{aed(result.zakat)}</p>
                <p className="mt-1 text-sm text-foreground">
                  {result.dueAboveNisab
                    ? `2.5% of ${aed(result.netWealth)}, once a full lunar year has passed.`
                    : `Your net wealth is below the nisab of ${aed(result.nisabValue)}, so no zakat is due on it.`}
                </p>
              </div>

              <dl className="grid gap-2 border-t border-[#1a9e5c]/20 pt-4 text-sm">
                {result.goldValue > 0 && (
                  <Row label={`Gold (${result.pureGoldGrams.toLocaleString("en-AE")} g pure)`}>{aed(result.goldValue)}</Row>
                )}
                {result.silverValue > 0 && <Row label="Silver">{aed(result.silverValue)}</Row>}
                <Row label="Total assets">{aed(result.totalAssets)}</Row>
                {result.debts > 0 && <Row label="Minus debts due now">−{aed(result.debts)}</Row>}
                <Row label="Net zakatable wealth">{aed(result.netWealth)}</Row>
                <Row label={`Nisab (${form.basis === "silver" ? `${SILVER_NISAB_GRAMS} g silver` : `${GOLD_NISAB_GRAMS} g gold`})`}>
                  {aed(result.nisabValue)}
                </Row>
              </dl>

              <p className="text-xs text-muted-foreground">
                Estimate only. Zakat is due once your wealth has stayed at or above the nisab for a full lunar year
                (hawl). Scholars differ on some details, so check anything you&apos;re unsure about with a scholar or
                the Awqaf fatwa service.
              </p>

              <Link
                href="/signup"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-[#1a9e5c] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#158a4f]"
              >
                Plan your Ramadan budget in Fixpenses <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>
          ) : null}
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
