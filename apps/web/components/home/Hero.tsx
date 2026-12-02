import Link from "next/link";
import HomeImage from "./HomeImage";
import Icon from "./Icon";
import { launch } from "@/lib/launch";

export default function Hero() {
  return (
    <section className="border-b border-hp-line bg-hp-hero">
      <div className="hp-shell grid grid-cols-[minmax(0,.91fr)_minmax(0,1.09fr)] items-center gap-[42px] py-[61px] max-[1140px]:gap-[30px] max-[1140px]:py-12 max-[930px]:gap-5 max-[690px]:grid-cols-1 max-[690px]:gap-[22px] max-[690px]:pt-[29px] max-[690px]:pb-6">
        <div>
          <span className="hp-eyebrow inline-flex items-center gap-2 max-[690px]:text-[10px]">
            <span className="size-[7px] rounded-full bg-hp-brand" aria-hidden="true" />
            Money tracking for the UAE
          </span>
          <h1 className="hp-h1 mt-[17px] max-[690px]:mt-2.5">
            Know what’s due.
            <br />
            <em className="text-hp-accent not-italic">Track every dirham.</em>
          </h1>
          <p className="mt-[23px] max-w-[470px] text-[18px] leading-[1.62] text-hp-text max-[930px]:mt-[15px] max-[930px]:text-base max-[690px]:mt-[13px]">
            See your credit cards, bank accounts and bills in one place, in AED, without connecting a bank account.
          </p>
          <div className="mt-[27px] flex flex-wrap items-center gap-2.5 max-[930px]:mt-[17px]">
            <Link
              href="/signup"
              className="hp-btn bg-hp-button text-hp-button-ink hover:bg-hp-button-hover max-[690px]:gap-[7px] max-[690px]:px-3 max-[690px]:text-[12px]"
            >
              Create a free account <Icon name="arrow" className="size-[18px]" />
            </Link>
            <a
              href="#how-it-works"
              className="hp-btn border border-hp-line bg-hp-surface text-hp-ink hover:bg-hp-soft max-[690px]:gap-[7px] max-[690px]:px-3 max-[690px]:text-[12px]"
            >
              See how it works <span aria-hidden="true">↓</span>
            </a>
          </div>
          <a
            href="#app"
            className="mt-4 inline-flex min-h-11 items-center gap-[7px] rounded-[9px] border border-hp-line bg-hp-soft px-2.5 py-[7px] text-[12px] font-extrabold text-hp-accent hover:border-hp-accent max-[690px]:mt-[11px] max-[690px]:text-[11px]"
          >
            <Icon name="phone" className="size-4 shrink-0" />
            <span>{launch.badge}</span>
          </a>
        </div>

        <figure className="hp-stage m-0 aspect-[1.25] min-w-0 rounded-[25px] max-[690px]:aspect-[1.19] max-[690px]:rounded-[17px]">
          <div className="absolute top-[5.6%] left-[5.6%] z-[3] flex items-center gap-1.5 text-[9px] font-extrabold tracking-[.12em] text-hp-stage-ink uppercase max-[690px]:text-[7.5px]">
            <span className="size-1.5 rounded-full bg-[#b6e6a3]" aria-hidden="true" /> The same account, on web &amp; mobile
          </div>
          <div className="hp-browser absolute top-[18%] left-[5.2%] z-[1] w-[82%] max-[690px]:top-[20%] max-[690px]:left-[4%] max-[690px]:w-[84%]">
            <div
              className="relative flex h-[23px] items-center gap-1 bg-[#f4f7f2] px-[9px] text-[#4a6154] max-[690px]:h-4"
              aria-hidden="true"
            >
              <span className="size-[5px] rounded-full bg-[#a5bdb0]" />
              <span className="size-[5px] rounded-full bg-[#a5bdb0]" />
              <span className="size-[5px] rounded-full bg-[#a5bdb0]" />
              <b className="absolute left-1/2 -translate-x-1/2 text-[8px] leading-none font-bold tracking-[.035em] max-[690px]:text-[7px]">
                fixpenses.com
              </b>
            </div>
            <HomeImage
              name="hero-web"
              width={620}
              height={388}
              priority
              alt="Fixpenses web dashboard showing AED balances, credit cards, and bills due"
              imgClassName="block h-auto w-full"
            />
          </div>
          <div className="hp-phone absolute top-[12%] right-[4.7%] z-[2] w-[27.5%] rotate-[5deg] max-[690px]:top-[13%] max-[690px]:right-[4.4%] max-[690px]:w-[29%] max-[690px]:p-[2.5px]">
            <HomeImage
              name="hero-phone"
              width={215}
              height={467}
              priority
              alt="Fixpenses iPhone dashboard showing net worth, bank balances, and quick actions in AED"
              imgClassName="block h-auto w-full rounded-[inherit]"
            />
          </div>
          <figcaption className="absolute bottom-[4.2%] left-[5.6%] z-[3] text-[9px] font-semibold tracking-[.025em] text-hp-stage-ink max-[690px]:text-[7.5px]">
            Fixpenses dashboards with demo data
          </figcaption>
        </figure>
      </div>
    </section>
  );
}

export function TrustStrip() {
  const items = [
    { icon: "globe", title: "Built for the UAE", sub: "AED throughout" },
    { icon: "shield", title: "No bank login", sub: "Add balances yourself" },
    { icon: "check", title: "Free plan", sub: "No card to start" },
  ] as const;
  return (
    <div className="border-b border-hp-line bg-hp-surface">
      <ul className="hp-shell m-0 grid list-none grid-cols-3 p-0 max-[690px]:w-full">
        {items.map((it, i) => (
          <li
            key={it.title}
            className={`flex items-center justify-center gap-[11px] px-2.5 py-[22px] max-[690px]:min-h-[69px] max-[690px]:flex-col max-[690px]:gap-[3px] max-[690px]:px-[5px] max-[690px]:py-2.5 max-[690px]:text-center ${i ? "border-l border-hp-line" : ""}`}
          >
            <Icon name={it.icon} className="size-[21px] shrink-0 text-hp-accent max-[690px]:size-4" />
            <span>
              <strong className="block text-[14px] leading-[1.3] max-[690px]:text-[12px]">{it.title}</strong>
              <small className="block text-[12px] text-hp-muted max-[690px]:text-[10px]">{it.sub}</small>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
