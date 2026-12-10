"use client";

import { useState } from "react";
import Link from "next/link";
import Icon from "./Icon";
import { cn } from "@/lib/utils";
import { launch, type LaunchState } from "@/lib/launch";

const APP_PLAN_NOTE: Record<LaunchState, string> = {
  "coming-soon": "iPhone and Android apps are coming soon. When they launch, sign in with the same account.",
  "ios-only": "Pro and Premium also work in the iPhone app. Android is coming soon.",
  "android-only": "Pro and Premium also work in the Android app. iPhone is coming soon.",
  live: "Pro and Premium are also available in the iPhone and Android apps.",
};

export type PlanCard = {
  id: string;
  name: string;
  description: string;
  price: { monthly: string; yearly: string } | null;
  featured?: boolean;
  features: string[];
};

export default function PricingBoard({ plans, trial }: { plans: PlanCard[]; trial: string }) {
  const [yearly, setYearly] = useState(false);
  return (
    <section
      className="hp-focus-night bg-hp-night py-[94px] text-hp-night-strong max-[930px]:py-[68px] max-[690px]:py-[52px]"
      id="pricing"
    >
      <div className="hp-shell">
        <div className="mb-[34px] grid grid-cols-[1fr_.74fr] items-end gap-9 max-[690px]:mb-[22px] max-[690px]:grid-cols-1 max-[690px]:gap-[13px]">
          <div>
            <span className="hp-eyebrow !text-[#c2e9b6]">Pricing in AED</span>
            <h2 className="hp-h2 mt-2.5">
              Start free. Upgrade<br className="max-[690px]:hidden" /> when you need more.
            </h2>
          </div>
          <div>
            <p className="max-w-[470px] text-[17px] leading-[1.64] text-hp-night-text max-[690px]:text-[15px]">{trial}</p>
            <div
              role="group"
              aria-label="Billing period"
              className="mt-[13px] inline-flex rounded-[11px] border border-[#466456] bg-[#20372a] p-[3px]"
            >
              {(["Monthly", "Yearly"] as const).map((label) => {
                const on = (label === "Yearly") === yearly;
                return (
                  <button
                    key={label}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setYearly(label === "Yearly")}
                    className={cn(
                      "min-h-11 rounded-[7px] px-3.5 text-[14px] font-bold",
                      on ? "bg-hp-lime text-hp-deep" : "text-[#d5e7d8]",
                    )}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3.5 max-[930px]:gap-[9px] max-[690px]:grid-cols-1 max-[690px]:gap-[13px]">
          {plans.map((p) => (
            <article
              key={p.id}
              className={cn(
                "flex min-w-0 flex-col rounded-[19px] border p-6 max-[1140px]:p-5 max-[930px]:p-[17px] max-[690px]:p-[18px]",
                p.featured ? "border-[#a3d4ab] bg-hp-night-pro" : "border-hp-night-line bg-hp-night-card",
              )}
            >
              <h3 className="text-[23px] leading-[1.09] font-extrabold tracking-[-.048em]">{p.name}</h3>
              <p className="mt-[15px] flex min-h-10 flex-wrap items-baseline gap-[5px] text-[35px] leading-[1.1] font-extrabold tracking-[-.045em]">
                {p.price ? (
                  <>
                    <small className="text-[13px] font-extrabold tracking-normal whitespace-nowrap text-[#c3d8c8]">AED</small>
                    <span>{yearly ? p.price.yearly : p.price.monthly}</span>
                    <small className="text-[13px] font-extrabold tracking-normal whitespace-nowrap text-[#c3d8c8]">
                      {yearly ? "/ year" : "/ month"}
                    </small>
                  </>
                ) : (
                  <span>Free</span>
                )}
              </p>
              <p className="mt-2.5 min-h-11 text-[14px] text-hp-night-text max-[690px]:min-h-0">{p.description}</p>
              <ul className="m-0 mt-3.5 mb-5 list-none border-t border-hp-night-rule p-0 pt-0.5 text-[14px]">
                {p.features.map((f) => (
                  <li key={f} className="flex items-center gap-[9px] pt-[13px]">
                    <Icon name="check" className="size-[17px] shrink-0 text-[#b8e1b7]" />
                    {f}
                  </li>
                ))}
              </ul>
              <Link
                href="/signup"
                className={cn(
                  "hp-btn mt-auto w-max max-w-full whitespace-normal max-[930px]:gap-[5px] max-[930px]:px-[9px] max-[930px]:text-[12px] max-[690px]:gap-2 max-[690px]:px-[13px] max-[690px]:text-[13px]",
                  p.featured
                    ? "bg-hp-lime text-hp-deep hover:bg-hp-lime-hover"
                    : "border border-[#537663] text-[#f0faf0] hover:bg-[#274839]",
                )}
              >
                Create a free account <Icon name="arrow" className="size-[18px] shrink-0" />
              </Link>
            </article>
          ))}
        </div>

        <div className="mt-[22px] flex flex-wrap items-baseline gap-x-[18px] gap-y-[9px] border-t border-hp-night-rule pt-5 text-[14px]">
          <strong>Included on every plan</strong>
          <p className="text-hp-night-text">
            Reports, budgets, goals, bills, taksit, recurring transactions and bill reminders.
          </p>
        </div>
        <p className="mt-2.5 text-[13px] text-hp-night-text">
          {APP_PLAN_NOTE[launch.state]}
        </p>
      </div>
    </section>
  );
}
