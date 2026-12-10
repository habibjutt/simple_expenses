"use client";

import { useEffect, useId, useState } from "react";
import { Calculator } from "lucide-react";
import { formatCurrency } from "@simple-expenses/utils";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { calculateVat, UAE_VAT_PERCENT, VAT_ERROR_MESSAGES, type VatMode } from "@/lib/calculators/vat";

const MODES: [VatMode, string, string][] = [
  ["add", "Add VAT", "The price is before VAT"],
  ["remove", "Remove VAT", "The price already includes VAT"],
];

export default function VatCalculator({ className }: { className?: string }) {
  const id = useId();
  const [amount, setAmount] = useState("");
  const [mode, setMode] = useState<VatMode>("add");

  // Read shared inputs from the URL once.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const a = q.get("amount");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration from URL
    if (a) setAmount(a);
    if (q.get("mode") === "remove") setMode("remove");
  }, []);

  // Keep the URL in step so results can be shared.
  useEffect(() => {
    if (!amount) return;
    const q = new URLSearchParams({ amount: amount.replace(/,/g, "") });
    if (mode === "remove") q.set("mode", "remove");
    window.history.replaceState(null, "", `${window.location.pathname}?${q.toString()}`);
  }, [amount, mode]);

  const ready = amount.trim() !== "";
  const calc = ready ? calculateVat(Number(amount.replace(/,/g, "")), mode) : null;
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
            Add or remove {UAE_VAT_PERCENT}% VAT
          </h2>
          <p className="text-sm text-muted-foreground">UAE standard rate</p>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:gap-8">
        <div className="space-y-5">
          <fieldset className="space-y-1.5">
            <legend className="text-sm font-semibold text-foreground">What do you want to do?</legend>
            <div className="grid grid-cols-2 gap-2">
              {MODES.map(([value, label, hint]) => (
                <label
                  key={value}
                  className={cn(
                    "flex min-h-11 cursor-pointer flex-col justify-center rounded-lg border px-3 py-2 text-sm transition-colors",
                    mode === value
                      ? "border-[#1a9e5c] bg-[#1a9e5c]/8 text-foreground"
                      : "border-input text-muted-foreground hover:border-[#1a9e5c]/40",
                  )}
                >
                  <input
                    type="radio"
                    name={`${id}-mode`}
                    value={value}
                    checked={mode === value}
                    onChange={() => setMode(value)}
                    className="sr-only"
                  />
                  <span className="font-semibold text-foreground">{label}</span>
                  <span className="text-xs">{hint}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-amount`}>
              {mode === "add" ? "Amount before VAT (AED)" : "Amount including VAT (AED)"}
            </Label>
            <Input
              id={`${id}-amount`}
              inputMode="decimal"
              placeholder="e.g. 1,000"
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/[^\d.,]/g, ""))}
              className="h-11 text-base"
            />
          </div>
        </div>

        <div aria-live="polite" className="rounded-xl bg-[#eaf7f0] p-5 dark:bg-[#0c2418] sm:p-6">
          {!ready ? (
            <p className="text-sm text-muted-foreground">Enter an amount to see the VAT.</p>
          ) : calc && !calc.ok ? (
            <p className="text-sm font-medium text-destructive">{VAT_ERROR_MESSAGES[calc.error]}</p>
          ) : result ? (
            <div className="space-y-4">
              <div>
                <p className="text-sm font-medium text-muted-foreground">
                  {mode === "add" ? "Total including VAT" : "Amount before VAT"}
                </p>
                <p className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
                  {formatCurrency(mode === "add" ? result.gross : result.net, "AED")}
                </p>
              </div>
              <dl className="grid gap-2 border-t border-[#1a9e5c]/20 pt-4 text-sm">
                <Row label="Before VAT">{formatCurrency(result.net, "AED")}</Row>
                <Row label={`VAT at ${UAE_VAT_PERCENT}%`}>{formatCurrency(result.vat, "AED")}</Row>
                <Row label="Including VAT">{formatCurrency(result.gross, "AED")}</Row>
              </dl>
              <p className="text-xs text-muted-foreground">
                {mode === "add"
                  ? `Price × ${1 + UAE_VAT_PERCENT / 100}.`
                  : `VAT = price × ${UAE_VAT_PERCENT} ÷ ${100 + UAE_VAT_PERCENT}.`}{" "}
                Zero-rated and exempt items have no VAT.
              </p>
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
