import Image from "next/image";
import Link from "next/link";
import ThemeModeButton from "@/components/home/ThemeModeButton";
import { COMPANY_LINKEDIN, OPERATOR_NAME } from "@/lib/seo";
import { FEATURE_LINKS } from "@/lib/feature-links";

const COLUMNS = [
  {
    title: "Product",
    links: [
      { href: "/features", label: "All features" },
      { href: "/pricing", label: "Pricing" },
      { href: "/calculators", label: "Calculators" },
      { href: "/#app", label: "Mobile app" },
      { href: "/request-feature", label: "Request a Feature" },
    ],
  },
  {
    title: "Features",
    links: FEATURE_LINKS.map(({ href, label }) => ({ href, label })),
  },
  {
    title: "Account",
    links: [
      { href: "/login", label: "Sign in" },
      { href: "/signup", label: "Create a free account" },
    ],
  },
  {
    title: "Company",
    links: [
      { href: "/about", label: "About" },
      { href: "/blog", label: "Blog" },
      { href: "/contact", label: "Contact" },
      { href: "/privacy", label: "Privacy policy" },
      { href: "/terms", label: "Terms" },
      { href: "/delete-account", label: "Delete account" },
    ],
  },
];

const link =
  "inline-flex min-h-[33px] items-center text-[13px] text-[#bcd1c2] hover:underline hover:underline-offset-[3px] max-[690px]:min-h-11";

export default function LandingFooter() {
  return (
    <footer className="hp-focus hp-focus-night bg-hp-night text-[#f0f7ef]">
      <div className="hp-shell grid grid-cols-[1.4fr_1.3fr_1fr_1fr_1fr] gap-5 pt-[39px] pb-7 max-[690px]:grid-cols-2 max-[690px]:gap-3.5 max-[690px]:pt-[26px] max-[690px]:pb-[19px]">
        <div className="flex flex-col items-start gap-0.5 max-[690px]:col-span-full">
          <Link href="/" aria-label="Fixpenses home" className="inline-flex min-h-11 w-max items-center">
            <Image src="/fixpenses-logo-white.svg" alt="" width={147} height={36} unoptimized className="h-auto w-[147px]" />
          </Link>
          <p className="text-[13px] text-[#bcd1c2]">Personal finance in dirhams.</p>
          <p className="mt-[7px] text-[13px] text-[#bcd1c2]">Operated by {OPERATOR_NAME}</p>
          <a
            href="mailto:hello@fixpenses.com"
            className={`${link} font-bold text-[#e3f3e6] underline underline-offset-[3px]`}
          >
            hello@fixpenses.com
          </a>
          <a href={COMPANY_LINKEDIN} target="_blank" rel="noopener noreferrer" className={link}>
            LinkedIn
          </a>
        </div>
        {COLUMNS.map((col) => (
          <div key={col.title} className="flex flex-col items-start gap-0.5">
            <strong className="mb-1 text-[14px]">{col.title}</strong>
            {col.links.map((l) => (
              <Link key={l.href + l.label} href={l.href} className={link}>
                {l.label}
              </Link>
            ))}
          </div>
        ))}
      </div>
      <div className="hp-shell flex items-center justify-between border-t border-[#375046] py-2 text-[13px] text-[#bcd1c2]">
        <span>© {new Date().getFullYear()} Fixpenses</span>
        <ThemeModeButton />
      </div>
    </footer>
  );
}
