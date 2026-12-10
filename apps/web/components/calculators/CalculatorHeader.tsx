import type { ReactNode } from "react";
import Link from "next/link";
import { CALCULATORS_HUB_PATH } from "@/lib/calculators/registry";

type Props = {
  /** Last breadcrumb item, e.g. "Leave salary". */
  crumb: string;
  title: string;
  /** Answer-first intro paragraph. */
  children: ReactNode;
  /** 1200x630 featured image from public/images/calculators. */
  image: string;
  imageAlt: string;
};

/** Shared hero for calculator pages: breadcrumb, H1, intro and featured image (same layout as blog posts). */
export default function CalculatorHeader({ crumb, title, children, image, imageAlt }: Props) {
  return (
    <header className="relative overflow-hidden border-b border-[#1a9e5c]/15 bg-[#eaf7f0] dark:bg-[#0c2418]">
      <div className="relative mx-auto grid max-w-5xl items-center gap-10 px-4 py-10 sm:px-6 sm:py-14 lg:grid-cols-[1fr_1.05fr] lg:py-16">
        <div>
          <nav aria-label="Breadcrumb" className="mb-4 text-sm text-muted-foreground">
            <Link href="/" className="hover:text-[#1a9e5c]">Home</Link>
            <span aria-hidden> / </span>
            <Link href={CALCULATORS_HUB_PATH} className="hover:text-[#1a9e5c]">Calculators</Link>
            <span aria-hidden> / </span>
            <span className="text-foreground">{crumb}</span>
          </nav>
          <h1 className="text-balance text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl lg:text-[2.75rem] lg:leading-[1.12]">
            {title}
          </h1>
          <p className="mt-4 text-base leading-relaxed text-muted-foreground sm:text-lg">{children}</p>
        </div>
        {/* Desktop only: on phones the calculator should be the first thing below the intro. */}
        {/* eslint-disable-next-line @next/next/no-img-element -- static 1200x630 JPEG, same as blog featured images */}
        <img
          src={image}
          alt={imageAlt}
          width={1200}
          height={630}
          fetchPriority="high"
          className="hidden w-full aspect-[1200/630] rounded-2xl object-cover shadow-2xl lg:block shadow-[#0f5c37]/20 ring-1 ring-black/5"
        />
      </div>
    </header>
  );
}
