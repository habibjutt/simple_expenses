import { launch } from "@/lib/launch";

export type FaqItem = {
  q: string;
  a: string;
  /** Text inside `a` to render as a link */
  link?: { text: string; href: string };
};

export const HOME_FAQ: FaqItem[] = [
  { q: "Is there a mobile app?", a: launch.faqApp },
  { q: "Will my web account work in the app?", a: launch.faqAccount },
  { q: "Can I pay for Fixpenses in the app?", a: launch.faqPay },
  {
    q: "Do I need to connect my bank?",
    a: "No. You add balances, bills and transactions yourself. Fixpenses works without access to your bank account.",
  },
  {
    q: "Can I track taksit instalments?",
    a: "Yes. Add a taksit instalment plan to a credit card to track the payments that are due and see how many instalments are left.",
  },
  {
    q: "Which banks are supported?",
    a: "You can add cards and accounts from any UAE bank manually, including Emirates NBD, ADCB, FAB and Mashreq. Fixpenses doesn’t need a direct connection to your bank.",
  },
  {
    q: "How does Fixpenses protect my data?",
    a: "Fixpenses doesn’t ask for your bank password or permission to connect to your bank. You choose what financial information to add. See the Privacy Policy for how Fixpenses handles your data.",
    link: { text: "Privacy Policy", href: "/privacy" },
  },
  {
    q: "Can I export my data?",
    a: "Yes. With Premium, you can download your transactions as a CSV file. Premium is available on the web.",
  },
  {
    q: "What happens when my trial ends?",
    a: "Your account moves to the free plan unless you choose to subscribe.",
  },
];

export function faqPageSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: HOME_FAQ.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: item.a },
    })),
  };
}
