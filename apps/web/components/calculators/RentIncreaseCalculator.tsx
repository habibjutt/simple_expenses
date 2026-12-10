"use client";

import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { ArrowRight, Building2, ExternalLink } from "lucide-react";
import { formatCurrency } from "@simple-expenses/utils";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  calculateRentIncrease,
  DLD_RENTAL_INDEX_URL,
  RENT_INCREASE_BANDS,
  RENT_INCREASE_CALCULATOR_PATH,
  RENT_INCREASE_ERROR_MESSAGES,
} from "@/lib/calculators/rent-increase";

type FormState = { current: string; average: string; end: string };

const DEFAULTS: FormState = { current: "", average: "", end: "" };

/** Query keys used to make results shareable (canonical stays the clean URL). */
const PARAMS = { current: "rent", average: "avg", end: "ends" } as const;

const toNumber = (v: string) => Number(v.replace(/,/g, ""));
const aed = (n: number) => formatCurrency(n, "AED");

function formatDate(iso: string) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

type Props = {
  /** "full" for the calculator page, "compact" for embedding in blog posts. */
  variant?: "full" | "compact";
  className?: string;
};

export default function RentIncreaseCalculator({ variant = "full", className }: Props) {
  const id = useId();
  const full = variant === "full";
  const [form, setForm] = useState<FormState>(DEFAULTS);
  const [today, setToday] = useState<string | null>(null);

  // Read shared inputs from the URL once; "today" is set client-side to avoid hydration mismatch.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time client-only values
    setToday(new Date().toISOString().slice(0, 10));
    if (!full) return;
    const q = new URLSearchParams(window.location.search);
    setForm((f) => ({
      current: q.get(PARAMS.current) ?? f.current,
      average: q.get(PARAMS.average) ?? f.average,
      end: q.get(PARAMS.end) ?? f.end,
    }));
  }, [full]);

  // Keep the URL in step on the full page so results can be shared.
  useEffect(() => {
    if (!full || !form.current || !form.average) return;
    const q = new URLSearchParams();
    q.set(PARAMS.current, form.current.replace(/,/g, ""));
    q.set(PARAMS.average, form.average.replace(/,/g, ""));
    if (form.end) q.set(PARAMS.end, form.end);
    window.history.replaceState(null, "", `${window.location.pathname}?${q.toString()}`);
  }, [full, form]);

  const set = (key: keyof FormState, value: string) => setForm((f) => ({ ...f, [key]: value }));
  const money = (v: string) => v.replace(/[^\d.,]/g, "");

  const ready = form.current.trim() !== "" && form.average.trim() !== "";
  const calc = ready
    ? calculateRentIncrease({
        currentRent: toNumber(form.current),
        averageRent: toNumber(form.average),
        contractEnd: form.end || undefined,
      })
    : null;
  const result = calc?.ok ? calc.result : null;
  const noticePassed = !!(result?.noticeDeadline && today && today > result.noticeDeadline);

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
          <Building2 className="h-5 w-5" aria-hidden />
        </span>
        <div>
          <h2 id={`${id}-title`} className="text-lg font-bold leading-tight text-foreground sm:text-xl">
            {full ? "Check your rent increase" : "Quick Dubai rent increase check"}
          </h2>
          <p className="text-sm text-muted-foreground">Dubai Decree No. 43 of 2013 and the DLD rental index</p>
        </div>
      </div>

      <div className={cn("grid gap-6", full && "lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-8")}>
        {/* Inputs */}
        <div className="grid content-start gap-4">
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-current`}>Current annual rent (AED)</Label>
            <Input
              id={`${id}-current`}
              inputMode="decimal"
              placeholder="e.g. 85,000"
              value={form.current}
              onChange={(e) => set("current", money(e.target.value))}
              className="h-11 text-base"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-average`}>Average annual rent for a similar unit (AED)</Label>
            <Input
              id={`${id}-average`}
              inputMode="decimal"
              placeholder="e.g. 100,000"
              value={form.average}
              onChange={(e) => set("average", money(e.target.value))}
              className="h-11 text-base"
              aria-describedby={`${id}-average-hint`}
            />
            <p id={`${id}-average-hint`} className="text-xs text-muted-foreground">
              Look it up on the{" "}
              <a
                href={DLD_RENTAL_INDEX_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-0.5 font-medium text-[#1a9e5c] underline underline-offset-2"
              >
                official DLD rental index calculator
                <ExternalLink className="h-3 w-3" aria-hidden />
              </a>{" "}
              (or the Dubai REST app) using your building, unit type and bedrooms.
            </p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-end`}>Contract end date (optional)</Label>
            <Input
              id={`${id}-end`}
              type="date"
              value={form.end}
              onChange={(e) => set("end", e.target.value)}
              className="h-11 text-base"
            />
          </div>
        </div>

        {/* Result */}
        <div aria-live="polite" className="rounded-xl bg-[#eaf7f0] p-5 dark:bg-[#0c2418] sm:p-6">
          {!ready ? (
            <p className="text-sm text-muted-foreground">
              Enter your current rent and the DLD average rent to see the most your landlord can ask for at renewal.
            </p>
          ) : calc && !calc.ok ? (
            <p className="text-sm font-medium text-destructive">{RENT_INCREASE_ERROR_MESSAGES[calc.error]}</p>
          ) : result ? (
            <div className="space-y-4">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Maximum increase allowed</p>
                <p className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
                  {result.maxIncreasePercent}%
                </p>
                <p className="mt-1 text-sm text-foreground">
                  {result.maxIncreasePercent === 0 ? (
                    <>No increase allowed: your rent stays at {aed(result.maxNewRent)} a year.</>
                  ) : (
                    <>
                      Up to {aed(result.maxIncreaseAmount)} more, so at most{" "}
                      <strong>{aed(result.maxNewRent)}</strong> a year.
                    </>
                  )}
                </p>
              </div>

              <dl className="grid gap-2 border-t border-[#1a9e5c]/20 pt-4 text-sm">
                <Row label="Your rent vs average">
                  {result.gapPercent > 0
                    ? `${result.gapPercent.toLocaleString("en-AE")}% below`
                    : result.gapPercent < 0
                      ? `${Math.abs(result.gapPercent).toLocaleString("en-AE")}% above`
                      : "At the average"}
                </Row>
                <Row label="Band">{RENT_INCREASE_BANDS[result.bandIndex].label}</Row>
                {result.noticeDeadline && (
                  <Row label="Notice needed by">{formatDate(result.noticeDeadline)}</Row>
                )}
              </dl>

              {result.noticeDeadline && result.maxIncreasePercent > 0 && (
                <p className="text-sm text-foreground">
                  {noticePassed
                    ? "That date has passed. If your landlord didn't give written notice of the increase by then, it can't apply at this renewal."
                    : "Your landlord must give written notice of any increase by this date, 90 days before your contract ends."}
                </p>
              )}

              {full && (
                <div className="border-t border-[#1a9e5c]/20 pt-4">
                  <p className="mb-2 text-sm font-medium text-foreground">At the maximum rent, each cheque would be</p>
                  <ul className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
                    {result.cheques.map((c) => (
                      <li key={c.count} className="rounded-lg bg-background/70 px-3 py-2">
                        <span className="block text-xs text-muted-foreground">
                          {c.count} cheque{c.count > 1 ? "s" : ""}
                        </span>
                        <span className="font-semibold text-foreground">{aed(c.amount)}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-3 text-sm text-foreground">
                    Set aside <strong>{aed(result.monthlySetAside)}</strong> a month and every cheque is covered when
                    it&apos;s due.
                  </p>
                </div>
              )}

              <p className="text-xs text-muted-foreground">
                Estimate only, not legal advice. The DLD calculator&apos;s result is the official figure. Disputes go to
                the Rental Disputes Centre.
              </p>

              {full && (
                <Link
                  href="/signup"
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-[#1a9e5c] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#158a4f]"
                >
                  Save for your next cheque in Fixpenses <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              )}
            </div>
          ) : null}

          {!full && (
            <Link
              href={RENT_INCREASE_CALCULATOR_PATH}
              className="mt-4 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-[#1a9e5c] hover:underline"
            >
              Open the full calculator (cheque amounts, notice date) <ArrowRight className="h-4 w-4" aria-hidden />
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
