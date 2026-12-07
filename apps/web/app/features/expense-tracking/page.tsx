import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  XCircle,
  Receipt,
  Tags,
  CreditCard,
  MapPin,
  TrendingUp,
  Smartphone,
  Clock,
  RefreshCw,
  ShieldCheck,
  FileText,
  Repeat,
  Quote,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import LandingNav from "@/components/LandingNav";
import LandingFooter from "@/components/LandingFooter";
import AnimateOnScroll from "@/components/AnimateOnScroll";
import { SITE_URL, DEFAULT_OG_IMAGE } from "@/lib/seo";
import JsonLd from "@/components/JsonLd";
import { breadcrumbSchema } from "@/lib/structured-data";

export const metadata: Metadata = {
  title: "Expense Tracking App for the UAE",
  description:
    "Log every expense in seconds, sort it into categories and see where your money goes, in AED or 17 other currencies. No bank login required. Free to start.",
  keywords: [
    "expense tracking UAE",
    "track spending UAE",
    "transaction log UAE",
    "installment tracking UAE",
    "dirham expense log",
    "category expense tracker",
    "manual expense tracker UAE",
    "expense tracker without bank login",
  ],
  alternates: {
    canonical: `${SITE_URL}/features/expense-tracking`,
  },
  openGraph: {
    images: [DEFAULT_OG_IMAGE],
    title: "Expense Tracking App for the UAE | Fixpenses",
    description:
      "Log every expense in seconds, sort it into categories and see where your money goes, in AED or 17 other currencies. No bank login required. Free to start.",
    url: `${SITE_URL}/features/expense-tracking`,
  },
};

const CAPTURE_FLOW = [
  { icon: Receipt, label: "Purchase happens" },
  { icon: Smartphone, label: "Logged in a few taps" },
  { icon: Tags, label: "Sorted into your category" },
  { icon: CreditCard, label: "Linked to its card or account" },
];

const MANUAL_PAINS = [
  "A spreadsheet you stop updating by day three",
  "Card and bank spending scattered across different apps",
  "The real total stays hidden until month-end",
];

const FIXPENSES_WINS = [
  "Log an expense in a few taps, right after you pay",
  "Every entry tied to its card, account and category",
  "This month's total is there whenever you open the app",
];

const SWITCH_REASONS = [
  {
    icon: CreditCard,
    title: "Built Around Credit Cards",
    desc: "Card spending is grouped by statement cycle, so you can see what lands on each bill and when it's due.",
    big: true,
  },
  {
    icon: Repeat,
    title: "Installments & Recurring Bills",
    desc: "Split a purchase into monthly installments or mark a bill as recurring, and each payment is logged for you.",
  },
  {
    icon: TrendingUp,
    title: "AED First, 17 More Currencies",
    desc: "Keep each card and account in AED, USD, INR, PKR, the GCC currencies and more.",
  },
];

const DAILY_USE = [
  {
    icon: Clock,
    title: "Log Daily Spend in Seconds, Not Spreadsheets",
    desc: "Typing expenses into a spreadsheet at the end of the day is where most tracking falls apart. Fixpenses cuts that down to a few taps: enter the amount, pick a category and the card or account you paid with, and it's saved.",
  },
  {
    icon: Tags,
    title: "Your Categories, Your Way",
    desc: "Start with ready-made categories for groceries, dining, transport and bills, then add or rename your own, so every expense lands where you expect to find it.",
  },
  {
    icon: CreditCard,
    title: "Linked to the Right Card or Account",
    desc: "Attach each expense to the credit card or bank account it came from, so your balances, card bills and budgets all stay in step with what you've spent.",
  },
  {
    icon: Repeat,
    title: "Recurring Expenses Log Themselves",
    desc: "Mark rent, subscriptions or school fees as recurring, and Fixpenses adds each payment on schedule, so a renewal never slips past unnoticed.",
  },
  {
    icon: FileText,
    title: "Installments Without the Mental Math",
    desc: "Split a purchase into monthly installments and Fixpenses spreads the payments across the right months, so you always know what's still to come.",
  },
  {
    icon: ShieldCheck,
    title: "No Bank Login, Ever",
    desc: "Fixpenses never asks for your banking password. You decide what goes in, which keeps your financial data in your hands.",
  },
];

const PILLARS = [
  {
    icon: RefreshCw,
    title: "Always-Current Totals",
    desc: "Every expense you log updates your balances, budgets and reports straight away, so your numbers are current, not reconstructed at month-end.",
  },
  {
    icon: TrendingUp,
    title: "Built for AED & 17 More Currencies",
    desc: "AED is the default, and each card or account can use any of 17 other currencies, so expat money that moves between countries still adds up.",
  },
  {
    icon: FileText,
    title: "Export Anytime on Premium",
    desc: "On the Premium plan, download your transactions as a CSV whenever you need them for a spreadsheet, a loan application or your own records.",
  },
  {
    icon: ShieldCheck,
    title: "Private & Secure",
    desc: "Your data stays protected in the cloud and available from any browser. No bank credentials are ever stored, because none are ever asked for.",
  },
];

const STEPS = [
  {
    number: "01",
    icon: CreditCard,
    title: "Add Your Cards & Accounts",
    desc: "Add the credit cards and bank accounts you use, with their balances and statement dates. It takes a couple of minutes and no bank login.",
  },
  {
    number: "02",
    icon: Tags,
    title: "Log Expenses as You Spend",
    desc: "Enter each purchase in a few taps and pick its category. Recurring bills and installments are added for you on schedule.",
  },
  {
    number: "03",
    icon: CheckCircle2,
    title: "See Where Your Money Goes",
    desc: "Your dashboard, budgets and reports update as you log, so you always know what you've spent, what's due and what's left.",
  },
];

const TRACKABLES = [
  {
    icon: FileText,
    title: "Detailed Expense Records & Reports",
    desc: "Every expense is saved with its date, category, amount and payment method, ready to filter, chart or export whenever you need it.",
  },
  {
    icon: CreditCard,
    title: "Credit Card Spending & Bills",
    desc: "See what's on each card this cycle, when the bill is due and what you've already paid off.",
  },
  {
    icon: Receipt,
    title: "Installment Plans",
    desc: "Track 0% and bank installment plans month by month, right up to the last payment.",
  },
  {
    icon: Repeat,
    title: "Recurring Bills & Subscriptions",
    desc: "Rent, utilities and subscriptions are logged on schedule, so nothing renews unnoticed and you always know what you're paying for each month.",
  },
];

export default function ExpenseTrackingPage() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <LandingNav />
      <JsonLd data={breadcrumbSchema([
          ["Features", "/features"],
          ["Expense Tracking", "/features/expense-tracking"],
        ])} />

      <main className="flex-1">
        {/* ─── Hero ────────────────────────────────────────────── */}
        <section className="relative overflow-hidden se-dot-grid">
          <div className="absolute inset-0 bg-gradient-to-br from-[#1a9e5c]/10 via-background to-background pointer-events-none" />
          <div
            className="absolute -top-24 -right-24 w-[420px] h-[420px] bg-[#1a9e5c]/10 rounded-full blur-3xl pointer-events-none"
            style={{ animation: "se-orb-drift 12s ease-in-out infinite" }}
          />
          <div
            className="absolute -bottom-24 -left-24 w-[360px] h-[360px] bg-[#1a9e5c]/7 rounded-full blur-3xl pointer-events-none"
            style={{
              animation: "se-orb-drift 16s ease-in-out 4s infinite reverse",
            }}
          />

          <div className="relative max-w-3xl mx-auto px-4 sm:px-6 pt-8 sm:pt-12 pb-8 sm:pb-10 text-center space-y-6">
            <span className="se-hero-badge inline-flex items-center gap-2 bg-[#1a9e5c]/10 text-[#1a9e5c] px-4 py-1.5 rounded-full text-sm font-semibold border border-[#1a9e5c]/20">
              Expense Tracking &middot; Start Today
            </span>
            <h1 className="se-hero-title text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-foreground leading-[1.15]">
              Take Control of Your Expenses with{" "}
              <span className="text-[#1a9e5c] relative">
                Smarter Tracking
                <span className="absolute -bottom-1 left-0 right-0 h-px bg-gradient-to-r from-[#1a9e5c]/60 via-[#1a9e5c]/30 to-transparent" />
              </span>
            </h1>
            <p className="se-hero-desc text-lg text-muted-foreground leading-relaxed max-w-xl mx-auto">
              Stop guessing where your money went. Log every expense in a
              few taps and see your spending by category, card and account,
              in AED.
            </p>
            <div className="se-hero-btns flex flex-col sm:flex-row gap-3 justify-center pt-2">
              <Button
                size="lg"
                className="h-12 px-8 text-base text-white shadow-lg shadow-[#1a9e5c]/30 se-animate-shimmer-btn border-0 hover:opacity-90 transition-opacity"
                asChild
              >
                <Link href="/signup">
                  Start tracking free <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="h-12 px-8 text-base border-[#1a9e5c]/30 hover:border-[#1a9e5c]/60 hover:bg-[#1a9e5c]/5 transition-all"
                asChild
              >
                <Link href="#how-it-works">See how it works</Link>
              </Button>
            </div>
          </div>
        </section>

        {/* ─── Emphasis strip ──────────────────────────────────── */}
        <section className="border-y border-border bg-muted/30">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-8 text-center relative">
            <Quote className="w-8 h-8 text-[#1a9e5c]/20 mx-auto mb-2" />
            <AnimateOnScroll type="fade-up">
              <p className="text-xl sm:text-2xl font-semibold text-foreground leading-snug">
                Stop rebuilding your month from bank statements. Log each
                expense as you pay, and Fixpenses sorts it by category, ties
                it to the right card or account, and keeps your totals
                current,{" "}
                <span className="text-[#1a9e5c]">without a bank login</span>.
              </p>
            </AnimateOnScroll>
          </div>
        </section>

        {/* ─── What Is Expense Tracking Software? ─────────────── */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
          <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
            <AnimateOnScroll type="fade-right" className="space-y-4">
              <h2 className="text-2xl sm:text-3xl font-bold text-foreground">
                What Is Expense Tracking Software?
              </h2>
              <p className="text-muted-foreground leading-relaxed">
                Fixpenses replaces scattered notes and spreadsheets with one
                simple place to log what you spend. Every purchase, from a
                taxi ride to a grocery run, is entered in seconds, sorted
                into a category and linked to the card or account you paid
                with. No spreadsheets to maintain, no bank login to hand
                over, no end-of-month scramble to figure out where the money
                went.
              </p>
            </AnimateOnScroll>

            <AnimateOnScroll type="fade-left">
              <div className="bg-muted/30 border border-border rounded-3xl p-8">
                <div className="relative pl-2">
                  <div className="absolute left-[27px] top-3 bottom-3 w-px bg-gradient-to-b from-[#1a9e5c]/50 via-[#1a9e5c]/30 to-transparent" />
                  <div className="space-y-6">
                    {CAPTURE_FLOW.map(({ icon: Icon, label }) => (
                      <div key={label} className="flex items-center gap-4">
                        <div className="w-14 h-14 shrink-0 rounded-2xl bg-background border-2 border-[#1a9e5c]/30 flex items-center justify-center relative z-10">
                          <Icon className="w-6 h-6 text-[#1a9e5c]" />
                        </div>
                        <p className="text-sm font-semibold text-foreground">
                          {label}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </AnimateOnScroll>
          </div>
        </section>

        {/* ─── Digital vs Manual comparison ───────────────────── */}
        <section className="bg-muted/20 border-y border-border">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
            <AnimateOnScroll
              type="fade-up"
              className="text-center max-w-2xl mx-auto space-y-4 mb-6"
            >
              <h2 className="text-2xl sm:text-3xl font-bold text-foreground">
                Digital vs. Manual Expense Tracking: Which Costs You More?
              </h2>
              <p className="text-muted-foreground leading-relaxed">
                Spreadsheets look free until you count the evenings spent
                reconciling them. Fixpenses removes that cost: log a purchase
                in a few taps and it&apos;s categorized, linked to its card or
                account and counted in your reports straight away, so you
                spend time reviewing numbers instead of hunting for them.
              </p>
            </AnimateOnScroll>

            <div className="relative grid sm:grid-cols-2 gap-5 sm:gap-0 sm:rounded-3xl sm:overflow-hidden sm:border sm:border-border">
              <div className="hidden sm:flex absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-10 w-14 h-14 rounded-full bg-background border-2 border-border items-center justify-center font-bold text-xs text-muted-foreground shadow-md">
                VS
              </div>

              <AnimateOnScroll
                type="fade-right"
                className="bg-background sm:bg-muted/40 rounded-2xl sm:rounded-none border border-border sm:border-0 p-8"
              >
                <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-5">
                  Manual Tracking
                </p>
                <ul className="space-y-4">
                  {MANUAL_PAINS.map((item) => (
                    <li key={item} className="flex items-start gap-3">
                      <XCircle className="w-5 h-5 text-muted-foreground/50 shrink-0 mt-0.5" />
                      <span className="text-sm text-muted-foreground">
                        {item}
                      </span>
                    </li>
                  ))}
                </ul>
              </AnimateOnScroll>

              <AnimateOnScroll
                type="fade-left"
                className="bg-[#1a9e5c]/5 rounded-2xl sm:rounded-none border border-[#1a9e5c]/20 sm:border-0 p-8"
              >
                <p className="text-xs font-semibold uppercase tracking-widest text-[#1a9e5c] mb-5">
                  Fixpenses
                </p>
                <ul className="space-y-4">
                  {FIXPENSES_WINS.map((item) => (
                    <li key={item} className="flex items-start gap-3">
                      <CheckCircle2 className="w-5 h-5 text-[#1a9e5c] shrink-0 mt-0.5" />
                      <span className="text-sm text-foreground">{item}</span>
                    </li>
                  ))}
                </ul>
              </AnimateOnScroll>
            </div>
          </div>
        </section>

        {/* ─── Why UAE businesses are switching (bento) ───────── */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
          <AnimateOnScroll
            type="fade-up"
            className="text-center max-w-2xl mx-auto space-y-4 mb-6"
          >
            <h2 className="text-2xl sm:text-3xl font-bold text-foreground">
              Built for How Money Works in the UAE
            </h2>
            <p className="text-muted-foreground leading-relaxed">
              Credit card cycles, installment plans and more than one
              currency are the three things generic expense trackers handle
              badly. Fixpenses is built around them.
            </p>
          </AnimateOnScroll>

          <AnimateOnScroll
            type="stagger"
            className="grid grid-cols-1 lg:grid-cols-3 lg:grid-rows-2 gap-5"
          >
            {SWITCH_REASONS.map(({ icon: Icon, title, desc, big }) => (
              <div
                key={title}
                className={`rounded-3xl border border-border bg-background p-8 flex flex-col justify-center hover:border-[#1a9e5c]/30 hover:shadow-lg transition-all ${
                  big ? "lg:col-span-2 lg:row-span-2" : ""
                }`}
              >
                <div
                  className={`rounded-2xl bg-[#1a9e5c]/10 flex items-center justify-center mb-5 ${
                    big ? "w-16 h-16" : "w-12 h-12"
                  }`}
                >
                  <Icon
                    className={`text-[#1a9e5c] ${big ? "w-8 h-8" : "w-6 h-6"}`}
                  />
                </div>
                <h3
                  className={`font-bold text-foreground mb-2 ${big ? "text-2xl" : "text-lg"}`}
                >
                  {title}
                </h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {desc}
                </p>
              </div>
            ))}
          </AnimateOnScroll>
        </section>

        {/* ─── Anytime / anywhere + mobile teams ──────────────── */}
        <section className="bg-muted/20 border-y border-border">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
            <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
              <AnimateOnScroll type="fade-right" className="space-y-8">
                <div className="space-y-3">
                  <h2 className="text-2xl sm:text-3xl font-bold text-foreground">
                    Track Every Expense, Anytime, Anywhere
                  </h2>
                  <p className="text-muted-foreground leading-relaxed">
                    You don&apos;t spend money at one desk, and your expense
                    tracking shouldn&apos;t live on one either. Fixpenses runs
                    in any browser, including the one on your phone, so
                    spending gets logged the moment it happens, whether
                    you&apos;re at a mall in Dubai or grabbing lunch in Abu
                    Dhabi. No more waiting until Friday to remember what was
                    spent on Monday.
                  </p>
                </div>
                <div className="space-y-3">
                  <h3 className="text-lg font-bold text-foreground">
                    Built for Your Own Everyday Spending
                  </h3>
                  <p className="text-muted-foreground leading-relaxed">
                    Fixpenses is made for one person keeping track of their
                    own money: salary in, then rent, card bills and everyday
                    spending out. Everything you log shows up on your
                    dashboard straight away. Native iPhone and Android apps
                    are coming soon.
                  </p>
                </div>
              </AnimateOnScroll>

              <AnimateOnScroll type="fade-left" className="flex justify-center">
                <div className="relative w-full max-w-[280px]">
                  <div className="absolute inset-0 bg-[#1a9e5c]/15 rounded-[2.5rem] blur-2xl scale-95 se-animate-pulse-glow" />
                  <div className="relative bg-background border-[6px] border-foreground/90 rounded-[2.5rem] shadow-2xl overflow-hidden">
                    <div className="bg-[#1a9e5c] px-4 py-3 flex items-center gap-2">
                      <Smartphone className="w-4 h-4 text-white" />
                      <span className="text-white text-xs font-semibold">
                        Today&apos;s spending
                      </span>
                    </div>
                    <div className="p-4 space-y-3">
                      {[
                        { city: "Dubai", note: "Dinner logged · Dining" },
                        { city: "Abu Dhabi", note: "Taxi logged · Transport" },
                      ].map(({ city, note }) => (
                        <div
                          key={city}
                          className="bg-muted rounded-xl p-3 flex items-start gap-3"
                        >
                          <span className="relative flex h-2.5 w-2.5 mt-1 shrink-0">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#1a9e5c] opacity-60" />
                            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#1a9e5c]" />
                          </span>
                          <div className="min-w-0">
                            <p className="flex items-center gap-1 text-xs font-semibold text-foreground">
                              <MapPin className="w-3 h-3 text-[#1a9e5c] shrink-0" />
                              {city}
                            </p>
                            <p className="text-[11px] text-muted-foreground truncate">
                              {note}
                            </p>
                          </div>
                        </div>
                      ))}
                      <div className="flex items-center justify-center gap-1.5 text-[11px] font-medium text-[#1a9e5c] pt-1">
                        <RefreshCw className="w-3 h-3" />
                        Totals updated
                      </div>
                    </div>
                  </div>
                </div>
              </AnimateOnScroll>
            </div>
          </div>
        </section>

        {/* ─── Daily-use capability timeline ──────────────────── */}
        <section className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
          <AnimateOnScroll
            type="fade-up"
            className="text-center max-w-2xl mx-auto space-y-3 mb-10"
          >
            <span className="inline-block text-xs font-semibold uppercase tracking-widest text-[#1a9e5c] bg-[#1a9e5c]/10 px-3 py-1 rounded-full">
              Built for daily use
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-foreground">
              Small Habits, Accurate Numbers
            </h2>
          </AnimateOnScroll>

          <div className="relative pl-12 sm:pl-16">
            <div className="absolute left-5 sm:left-7 top-2 bottom-2 w-px bg-gradient-to-b from-[#1a9e5c]/60 via-[#1a9e5c]/30 to-transparent" />
            {DAILY_USE.map(({ icon: Icon, title, desc }, i) => (
              <AnimateOnScroll
                key={title}
                type={i % 2 === 0 ? "fade-left" : "fade-right"}
                className="relative pb-12 last:pb-0"
              >
                <div className="absolute -left-12 sm:-left-16 top-0 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-background border-2 border-[#1a9e5c] flex items-center justify-center">
                  <Icon className="w-4 h-4 sm:w-5 sm:h-5 text-[#1a9e5c]" />
                </div>
                <h3 className="text-lg font-bold text-foreground mb-2">
                  {title}
                </h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {desc}
                </p>
              </AnimateOnScroll>
            ))}
          </div>
        </section>

        {/* ─── Why UAE people choose us (pillar strip) ────────── */}
        <section className="bg-muted/20 border-y border-border">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
            <AnimateOnScroll
              type="fade-up"
              className="text-center max-w-2xl mx-auto space-y-4 mb-6"
            >
              <h2 className="text-2xl sm:text-3xl font-bold text-foreground">
                Why UAE People Choose Our Expense Management Software
              </h2>
              <p className="text-muted-foreground leading-relaxed">
                People across the UAE pick Fixpenses because it&apos;s built
                for how money works here, not adapted from a generic global
                tool: AED by default, credit card due dates up front, and
                installments treated as part of everyday life.
              </p>
            </AnimateOnScroll>

            <AnimateOnScroll
              type="stagger"
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y divide-border sm:divide-y-0 lg:divide-x rounded-3xl border border-border bg-background overflow-hidden"
            >
              {PILLARS.map(({ icon: Icon, title, desc }) => (
                <div key={title} className="p-8 text-center space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-[#1a9e5c]/10 flex items-center justify-center mx-auto">
                    <Icon className="w-6 h-6 text-[#1a9e5c]" />
                  </div>
                  <h3 className="font-bold text-foreground text-sm">
                    {title}
                  </h3>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {desc}
                  </p>
                </div>
              ))}
            </AnimateOnScroll>
          </div>
        </section>

        {/* ─── How it works (3 steps) ──────────────────────────── */}
        <section id="how-it-works" className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
          <AnimateOnScroll
            type="fade-up"
            className="text-center max-w-2xl mx-auto space-y-4 mb-10"
          >
            <h2 className="text-2xl sm:text-3xl font-bold text-foreground">
              How Our Expense Tracking System Works
            </h2>
            <p className="text-muted-foreground leading-relaxed">
              Getting started with Fixpenses takes three simple steps and a
              few minutes. No lengthy onboarding, no bank connection to set
              up.
            </p>
          </AnimateOnScroll>

          <div className="relative grid grid-cols-1 md:grid-cols-3 gap-10 md:gap-6">
            <div className="hidden md:block absolute top-8 left-[16.5%] right-[16.5%] h-px border-t-2 border-dashed border-[#1a9e5c]/25" />
            {STEPS.map(({ number, icon: Icon, title, desc }) => (
              <AnimateOnScroll
                key={number}
                type="fade-up"
                className="relative text-center space-y-4"
              >
                <div className="relative mx-auto w-16 h-16 mt-4">
                  <span className="absolute -top-7 -left-5 text-6xl font-extrabold text-[#1a9e5c]/10 select-none leading-none pointer-events-none">
                    {number}
                  </span>
                  <div className="relative w-16 h-16 rounded-2xl bg-background border-2 border-[#1a9e5c] flex items-center justify-center">
                    <Icon className="w-6 h-6 text-[#1a9e5c]" />
                  </div>
                </div>
                <h3 className="font-bold text-foreground">{title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed max-w-xs mx-auto">
                  {desc}
                </p>
              </AnimateOnScroll>
            ))}
          </div>
        </section>

        {/* ─── Everything you can track (dark grid) ───────────── */}
        <section className="bg-[#0f1f17]">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
            <AnimateOnScroll
              type="fade-up"
              className="text-center max-w-2xl mx-auto space-y-4 mb-6"
            >
              <h2 className="text-2xl sm:text-3xl font-bold text-white">
                Everything You Can Track With Our Software
              </h2>
              <p className="text-white/70 leading-relaxed">
                Fixpenses gives you one place to track every kind of
                expense, so nothing gets missed and nothing needs a separate
                spreadsheet.
              </p>
            </AnimateOnScroll>

            <AnimateOnScroll
              type="stagger"
              className="grid grid-cols-1 sm:grid-cols-2 gap-5"
            >
              {TRACKABLES.map(({ icon: Icon, title, desc }) => (
                <div
                  key={title}
                  className="rounded-2xl border border-white/10 bg-white/5 p-6 hover:bg-white/[0.07] transition-colors"
                >
                  <div className="w-11 h-11 rounded-xl bg-white/10 flex items-center justify-center mb-4">
                    <Icon className="w-5 h-5 text-[#22d47a]" />
                  </div>
                  <h3 className="font-bold text-white text-sm mb-1.5">
                    {title}
                  </h3>
                  <p className="text-sm text-white/70 leading-relaxed">
                    {desc}
                  </p>
                </div>
              ))}
            </AnimateOnScroll>
          </div>
        </section>

        {/* ─── Final CTA ───────────────────────────────────────── */}
        <section className="relative overflow-hidden bg-gradient-to-br from-[#0f1f17] via-[#123322] to-[#158a4f]">
          <div
            className="absolute -top-20 -right-20 w-[380px] h-[380px] bg-[#22d47a]/15 rounded-full blur-3xl pointer-events-none"
            style={{ animation: "se-orb-drift 14s ease-in-out infinite" }}
          />
          <div
            className="absolute -bottom-20 -left-20 w-[320px] h-[320px] bg-white/5 rounded-full blur-3xl pointer-events-none"
            style={{
              animation: "se-orb-drift 10s ease-in-out 3s infinite reverse",
            }}
          />
          <AnimateOnScroll
            type="fade-up"
            className="relative max-w-2xl mx-auto px-4 sm:px-6 py-8 sm:py-10 text-center space-y-6"
          >
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
              Start Tracking Smarter
            </h2>
            <p className="text-lg text-white/80">
              Try our expense software free — no credit card required.
            </p>
            <div className="flex justify-center pt-2">
              <Button
                size="lg"
                className="h-12 px-8 text-base bg-white text-[#0f1f17] hover:bg-white/90 font-semibold shadow-lg"
                asChild
              >
                <Link href="/signup">
                  Start tracking free <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </div>
          </AnimateOnScroll>
        </section>

        {/* Back to features */}
        <section className="max-w-4xl mx-auto px-4 sm:px-6 py-10 text-center">
          <Link
            href="/features"
            className="inline-flex items-center gap-2 text-sm text-[#1a9e5c] hover:underline font-medium"
          >
            ← Back to all features
          </Link>
        </section>
      </main>

      <LandingFooter />
    </div>
  );
}
