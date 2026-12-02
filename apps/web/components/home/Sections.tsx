import Link from "next/link";
import HomeImage from "./HomeImage";
import Icon from "./Icon";
import { launch } from "@/lib/launch";
import { HOME_FAQ } from "@/lib/home-faq";

const section = "py-[94px] max-[930px]:py-[68px] max-[690px]:py-[52px]";
const lead = "text-[17px] leading-[1.64] text-hp-text max-[690px]:text-[15px]";
const inlineLink =
  "inline-flex min-h-11 items-center gap-[7px] text-[14px] font-extrabold text-hp-accent hover:underline hover:underline-offset-4";

export function Privacy() {
  return (
    <section className={`${section} border-y border-hp-line bg-hp-hero`} id="privacy">
      <div className="hp-shell grid grid-cols-[1fr_.82fr] items-center gap-[69px] max-[930px]:gap-[34px] max-[690px]:grid-cols-1 max-[690px]:gap-[13px]">
        <div>
          <span className="hp-eyebrow">Privacy</span>
          <h2 className="hp-h2 mt-2.5">Why no bank login?</h2>
          <p className={`${lead} mt-4 max-w-[470px]`}>
            You can keep track of your money without giving another service access to your bank. Add your cards and
            balances yourself, then update them in Fixpenses.
          </p>
          <Link href="/signup" className={`${inlineLink} mt-2.5`}>
            Create a free account <Icon name="arrow" className="size-[18px]" />
          </Link>
        </div>
        <div className="rounded-[20px] border border-hp-line bg-hp-surface px-[27px] py-[25px] max-[690px]:px-4 max-[690px]:pt-4 max-[690px]:pb-[18px]">
          <div className="flex items-center gap-2.5 border-b border-hp-line pb-3.5">
            <span className="inline-grid size-[41px] place-items-center rounded-[9px] border border-hp-line bg-hp-soft text-hp-accent">
              <Icon name="shield" className="size-5" />
            </span>
            <h3 className="text-base font-extrabold">What you won’t be asked for</h3>
          </div>
          <ul className="m-0 list-none p-0">
            {["Your bank password", "Your Emirates ID", "Permission to connect to your bank"].map((t) => (
              <li key={t} className="flex items-center gap-[9px] pt-[13px] max-[690px]:text-[14px]">
                <Icon name="check" className="size-[17px] shrink-0 text-hp-accent" />
                {t}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

const SHOWCASE = [
  {
    name: "phone-bill",
    h: 521,
    title: "Card bills",
    sub: "See what’s due and when.",
    alt: "iPhone view of the Mashreq Platinum card bill and its due date, demo data",
  },
  {
    name: "phone-transactions",
    h: 521,
    title: "Transactions",
    sub: "Follow purchases and taksit.",
    alt: "iPhone transaction feed with taksit and recurring purchases, demo data",
  },
  {
    name: "phone-budget",
    h: 521,
    title: "Budgets",
    sub: "Check what’s left to spend.",
    alt: "iPhone view of spending limit progress by category, demo data",
  },
  {
    name: "phone-reports",
    h: 521,
    title: "Reports",
    sub: "See where the month went.",
    alt: "iPhone report of income, expenses and spending by category, demo data",
  },
];

export function AppShowcase() {
  const a = launch.appAction;
  return (
    <section className={`${section} border-b border-hp-line bg-hp-surface`} id="app">
      <div className="hp-shell">
        <div className="mb-[34px] grid grid-cols-[1fr_.74fr] items-end gap-9 max-[690px]:mb-[22px] max-[690px]:grid-cols-1 max-[690px]:gap-[13px]">
          <div>
            <span className="hp-eyebrow">{launch.appEyebrow}</span>
            <h2 className="hp-h2 mt-2.5">
              Fixpenses in<br className="max-[690px]:hidden" /> your pocket.
            </h2>
          </div>
          <div>
            <p className={`${lead} max-w-[470px]`}>{launch.appBody}</p>
            <Link
              href={a.href}
              {...(a.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              className={`${inlineLink} mt-[3px]`}
            >
              {a.label} <Icon name="arrow" className="size-[18px]" />
            </Link>
          </div>
        </div>
        <div className="grid grid-cols-4 gap-[15px] max-[930px]:gap-[9px] max-[690px]:grid-cols-1 max-[690px]:gap-3">
          {SHOWCASE.map((s) => (
            <figure
              key={s.name}
              className="m-0 flex flex-col overflow-hidden rounded-[17px] border border-hp-line bg-hp-card max-[690px]:grid max-[690px]:grid-cols-[minmax(0,1.1fr)_minmax(0,.9fr)]"
            >
              <div className="flex aspect-[1.13] min-h-0 items-start justify-center overflow-hidden bg-hp-soft pt-5 max-[690px]:aspect-auto max-[690px]:h-44 max-[690px]:pt-2.5">
                <div className="hp-phone w-[60%] rounded-[clamp(14px,1.6vw,26px)] max-[690px]:w-[min(122px,80%)] max-[690px]:rounded-2xl max-[690px]:p-[3px]">
                  <HomeImage
                    name={s.name}
                    width={240}
                    height={s.h}
                    alt={s.alt}
                    imgClassName="block h-auto w-full rounded-[inherit]"
                  />
                </div>
              </div>
              <figcaption className="grid gap-[3px] border-t border-hp-line bg-hp-card px-[17px] pt-[15px] pb-[17px] text-[14px] leading-[1.35] max-[930px]:p-3 max-[690px]:content-center max-[690px]:gap-1.5 max-[690px]:border-t-0 max-[690px]:border-l max-[690px]:p-[13px]">
                <strong className="text-[17px] font-extrabold tracking-[-.02em] max-[930px]:text-[14px] max-[690px]:text-[17px]">
                  {s.title}
                </strong>
                <span className="text-hp-muted max-[930px]:text-[12px] max-[690px]:text-[13px]">{s.sub}</span>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Steps() {
  const steps = [
    ["01", "Create your account", "Sign up on the web with email, Google or GitHub."],
    ["02", "Add your cards and accounts", "Enter your starting balances and card billing dates."],
    ["03", "Start tracking", "Record purchases, bills and instalments as they happen."],
  ];
  return (
    <section className={section} id="how-it-works">
      <div className="hp-shell">
        <div className="mb-[34px] max-[690px]:mb-[22px]">
          <span className="hp-eyebrow">Getting started</span>
          <h2 className="hp-h2 mt-2.5">Get started in three steps</h2>
        </div>
        <ol className="m-0 grid list-none grid-cols-3 gap-[22px] p-0 max-[690px]:grid-cols-1 max-[690px]:gap-[9px]">
          {steps.map(([n, t, d]) => (
            <li key={n} className="border-t border-hp-line py-[18px] max-[690px]:pt-3.5 max-[690px]:pb-1.5">
              <span className="mb-[11px] block text-[12px] font-extrabold tracking-[.08em] text-hp-accent max-[690px]:mb-[5px]">
                {n}
              </span>
              <h3 className="text-[22px] leading-[1.14] font-extrabold tracking-[-.035em]">{t}</h3>
              <p className="mt-2 text-[15px] text-hp-muted max-[690px]:mt-1.5">{d}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function Faq() {
  return (
    <section className={section} id="faq">
      <div className="hp-shell grid grid-cols-[.62fr_1fr] gap-[70px] max-[930px]:gap-[34px] max-[690px]:grid-cols-1 max-[690px]:gap-[13px]">
        <div>
          <span className="hp-eyebrow">FAQ</span>
          <h2 className="hp-h2 mt-2.5">Good to know.</h2>
        </div>
        <div className="border-t border-hp-line">
          {HOME_FAQ.map((item, i) => {
            const [before, after] = item.link ? item.a.split(item.link.text) : [item.a, ""];
            return (
              <details key={item.q} open={i === 0} className="group border-b border-hp-line">
                <summary className="hp-summary-reset flex min-h-14 cursor-pointer items-center justify-between gap-2.5 px-px py-4 font-extrabold">
                  {item.q}
                  <Icon name="plus" className="size-[19px] shrink-0 text-hp-accent group-open:rotate-45" />
                </summary>
                <p className="mr-[33px] mb-[15px] ml-px max-w-[490px] text-hp-text">
                  {before}
                  {item.link && (
                    <Link href={item.link.href} className="font-extrabold text-hp-accent underline underline-offset-[3px]">
                      {item.link.text}
                    </Link>
                  )}
                  {after}
                </p>
              </details>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function FinalCta() {
  return (
    <section className="hp-focus-night bg-hp-final text-[#f1faec]">
      <div className="hp-shell flex items-center justify-between gap-6 py-[47px] max-[690px]:flex-col max-[690px]:items-start max-[690px]:gap-[18px] max-[690px]:py-[34px]">
        <div>
          <h2 className="text-[clamp(29px,3vw,43px)] leading-[1.08] font-extrabold tracking-[-.048em]">
            Ready to track every dirham?
          </h2>
          <p className="mt-[9px] max-w-[470px] text-[17px] leading-[1.64] text-[#d7e9d9] max-[690px]:text-[15px]">
            {launch.finalCta}
          </p>
        </div>
        <Link href="/signup" className="hp-btn bg-hp-lime text-hp-deep hover:bg-hp-lime-hover">
          Create a free account <Icon name="arrow" className="size-[18px]" />
        </Link>
      </div>
    </section>
  );
}
