import Image from "next/image";
import Link from "next/link";
import AnnouncementBar from "@/components/home/AnnouncementBar";
import MobileMenu, { type NavLink } from "@/components/home/MobileMenu";
import { launch } from "@/lib/launch";

const NAV_LINKS: NavLink[] = [
  { href: "/features", label: "Features" },
  { href: "/#app", label: "Mobile app" },
  { href: "/pricing", label: "Pricing" },
  { href: "/calculators", label: "Calculators" },
  { href: "/#faq", label: "FAQ" },
];

/** Shared marketing header. The launch announcement is shown on the homepage only. */
export default function LandingNav({ announcement = false }: { announcement?: boolean }) {
  return (
    <header className="hp-focus relative z-40 bg-hp-surface text-hp-ink">
      <a
        href="#main"
        className="absolute top-2.5 left-4 z-50 -translate-y-[140%] bg-hp-surface p-3 focus:translate-y-0"
      >
        Skip to content
      </a>
      {announcement && (
        <>
          {/* Runs before the bar paints: returning visitors who dismissed this announcement never see it. */}
          <style
            dangerouslySetInnerHTML={{
              __html: `html[data-announcement-dismissed="${launch.announcementId}"] #announcement{display:none}`,
            }}
          />
          <script
            dangerouslySetInnerHTML={{
              __html: `try{if(localStorage.getItem(${JSON.stringify(`fixpenses-announcement-dismissed:${launch.announcementId}`)})==="1")document.documentElement.dataset.announcementDismissed=${JSON.stringify(launch.announcementId)}}catch(e){}`,
            }}
          />
        </>
      )}
      {announcement && (
        <AnnouncementBar id={launch.announcementId} message={launch.message} actions={launch.actions} />
      )}
      <div className="relative border-b border-hp-line bg-hp-surface">
        <div className="hp-shell grid min-h-[73px] grid-cols-[1fr_auto_1fr] items-center gap-6 max-[930px]:grid-cols-[1fr_auto] max-[690px]:min-h-[61px] max-[690px]:gap-1.5">
          <Link href="/" id="site-brand" aria-label="Fixpenses home" className="inline-flex min-h-11 w-max items-center">
            <Image
              src="/fixpenses-logo-primary.svg"
              alt=""
              width={147}
              height={36}
              unoptimized
              priority
              className="h-auto w-[147px] max-[690px]:w-[126px] dark:hidden"
            />
            <Image
              src="/fixpenses-logo-white.svg"
              alt=""
              width={147}
              height={36}
              unoptimized
              priority
              className="hidden h-auto w-[147px] max-[690px]:w-[126px] dark:block"
            />
          </Link>
          <nav aria-label="Main" className="flex items-center gap-7 max-[1140px]:gap-[18px] max-[930px]:hidden">
            {NAV_LINKS.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="inline-flex min-h-11 items-center text-[14px] font-bold hover:text-hp-accent"
              >
                {l.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-[18px] justify-self-end max-[690px]:gap-[7px]">
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center text-[14px] font-bold hover:text-hp-accent max-[930px]:hidden"
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              className="hp-btn min-h-11 bg-hp-button px-4 text-hp-button-ink hover:bg-hp-button-hover max-[690px]:min-h-11 max-[690px]:px-2.5 max-[690px]:text-[12px]"
            >
              Get started
            </Link>
            <MobileMenu links={NAV_LINKS} />
          </div>
        </div>
      </div>
    </header>
  );
}
