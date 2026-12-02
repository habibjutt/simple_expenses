import HomeImage from "./HomeImage";
import Icon, { type IconName } from "./Icon";

function IconTile({ name }: { name: IconName }) {
  return (
    <span className="mb-4 inline-grid size-[41px] place-items-center rounded-[9px] border border-hp-line bg-hp-soft text-hp-accent">
      <Icon name={name} className="size-5" />
    </span>
  );
}

const copyCls = "p-[32px_31px] max-[690px]:px-[18px] max-[690px]:py-[21px]";
const pCls = "mt-2.5 max-w-[330px] text-hp-text max-[690px]:text-[14px]";

export default function Features() {
  return (
    <section className="py-[94px] max-[930px]:py-[68px] max-[690px]:py-[52px]" id="features">
      <div className="hp-shell">
        <div className="mb-[34px] grid grid-cols-[1fr_.74fr] items-end gap-9 max-[690px]:mb-[22px] max-[690px]:grid-cols-1 max-[690px]:gap-[13px]">
          <div>
            <span className="hp-eyebrow">Cards, bills &amp; spending</span>
            <h2 className="hp-h2 mt-2.5">
              Where did my<br className="max-[690px]:hidden" /> money go?
            </h2>
          </div>
          <p className="max-w-[470px] text-[17px] leading-[1.64] text-hp-text max-[690px]:text-[15px]">
            Between a Mashreq card, a DEWA bill and a phone on taksit, it’s easy to lose track. Fixpenses gives every
            dirham a place.
          </p>
        </div>

        <article className="grid min-h-[330px] min-w-0 grid-cols-[.72fr_1.28fr] items-center overflow-hidden rounded-[22px] border border-hp-line bg-hp-card max-[690px]:min-h-0 max-[690px]:grid-cols-1">
          <div className={copyCls}>
            <IconTile name="card" />
            <h3 className="hp-h3">Know what each card owes.</h3>
            <p className={pCls}>
              See your card bill, the amount due and the due date. When you’ve paid it, mark it as paid.
            </p>
          </div>
          <div className="flex h-full items-end bg-hp-soft px-[23px] pt-[22px] max-[690px]:px-[11px] max-[690px]:pt-3">
            <HomeImage
              name="feature-bill"
              width={540}
              height={300}
              mobile={{ name: "feature-bill-mobile", width: 350, height: 326 }}
              alt="Mashreq Platinum card bill of AED 4,941.84 due 18 December, demo data"
              className="mx-auto mt-auto block w-full max-w-[650px] max-[690px]:w-[min(100%,440px)]"
              imgClassName="block h-auto w-full rounded-t-[11px] shadow-[0_5px_18px_#112c2224]"
            />
          </div>
        </article>

        <div className="mt-4 grid grid-cols-2 gap-4 max-[690px]:grid-cols-1 max-[690px]:gap-[13px]">
          <article className="flex min-w-0 flex-col overflow-hidden rounded-[22px] border border-hp-line bg-hp-card-alt">
            <div className={copyCls}>
              <IconTile name="repeat" />
              <h3 className="hp-h3">See every instalment.</h3>
              <p className={pCls}>Track taksit and recurring purchases alongside your everyday transactions.</p>
            </div>
            <div className="mt-auto px-[22px] max-[690px]:px-[11px]">
              <HomeImage
                name="feature-transactions"
                width={540}
                height={300}
                mobile={{ name: "feature-transactions-mobile", width: 350, height: 388 }}
                alt="Transaction list showing an iPhone purchase on instalment 3 of 12, demo data"
                className="mx-auto block w-full min-[691px]:aspect-[540/158] min-[691px]:overflow-hidden max-[690px]:w-[min(100%,440px)]"
                imgClassName="mx-auto block h-auto w-full rounded-t-[11px] shadow-[0_5px_18px_#112c2224]"
              />
            </div>
          </article>
          <article className="flex min-w-0 flex-col overflow-hidden rounded-[22px] border border-hp-line bg-hp-card-alt">
            <div className={copyCls}>
              <IconTile name="chart" />
              <h3 className="hp-h3">See how much you have left.</h3>
              <p className={pCls}>Set monthly limits for groceries, dining and everything else you spend on.</p>
            </div>
            <div className="mt-auto px-[22px] max-[690px]:px-[11px]">
              <HomeImage
                name="feature-budget"
                width={540}
                height={300}
                mobile={{ name: "feature-budget-mobile", width: 350, height: 420 }}
                alt="Spending limits in AED with progress by category, demo data"
                className="mx-auto block w-full min-[691px]:aspect-[540/158] min-[691px]:overflow-hidden max-[690px]:w-[min(100%,440px)]"
                imgClassName="mx-auto block h-auto w-full rounded-t-[11px] shadow-[0_5px_18px_#112c2224]"
              />
            </div>
          </article>
        </div>

        <div className="mt-[22px] flex flex-wrap items-baseline gap-x-[30px] gap-y-[18px] rounded-[13px] border border-hp-line bg-hp-surface px-5 py-[17px] text-[14px] max-[690px]:gap-x-[15px] max-[690px]:gap-y-1.5 max-[690px]:p-[13px] max-[690px]:text-[13px]">
          <strong>Also in your dashboard</strong>
          <ul className="m-0 flex list-none flex-wrap gap-x-[22px] gap-y-[7px] p-0 text-hp-muted max-[690px]:gap-x-[13px] max-[690px]:gap-y-[5px]">
            {["Bank balances", "Spending reports", "Savings goals", "Bill reminders"].map((t) => (
              <li key={t} className="flex items-center gap-[7px]">
                <span className="size-[5px] rounded-full bg-hp-accent" aria-hidden="true" />
                {t}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
