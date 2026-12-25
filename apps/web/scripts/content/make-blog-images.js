// Generates 1200x630 featured images for blog posts and calculator pages (SVG source + JPEG).
// Usage: node scripts/content/make-blog-images.js [slug ...]  (no args = all)
// Blog images go to public/images/blog, calculator images to public/images/calculators.
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

function svg({ eyebrow, line1, line2, sub1, sub2, cardLabel, cardValue, badge, rows, chip1, chip2 }) {
  const rowSvg = rows
    .map(([label, value, pct, color], i) => {
      const y = 240 + i * 58;
      const bar =
        pct == null
          ? ""
          : `<rect x="684" y="${y + 12}" width="402" height="10" rx="5" fill="#f1f5f9"/><rect x="684" y="${y + 12}" width="${Math.round(402 * pct)}" height="10" rx="5" fill="${color || "#1a9e5c"}"/>`;
      return `<text x="684" y="${y}" font-weight="600" fill="#111827">${esc(label)}</text><text x="1086" y="${y}" text-anchor="end" font-weight="700" fill="#111827">${esc(value)}</text>${bar}`;
    })
    .join("");
  const eyW = eyebrow.length * 10.5 + 40;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<defs>
<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0a3521"/><stop offset="0.55" stop-color="#0f5c37"/><stop offset="1" stop-color="#1a9e5c"/></linearGradient>
<radialGradient id="glow" cx="0.85" cy="0.15" r="0.6"><stop offset="0" stop-color="#6ee7b7" stop-opacity="0.35"/><stop offset="1" stop-color="#6ee7b7" stop-opacity="0"/></radialGradient>
<pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="#ffffff" stroke-opacity="0.05"/></pattern>
<filter id="shadow" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="18" stdDeviation="22" flood-color="#021a0f" flood-opacity="0.45"/></filter>
<filter id="chipShadow" x="-20%" y="-40%" width="140%" height="200%"><feDropShadow dx="0" dy="10" stdDeviation="14" flood-color="#021a0f" flood-opacity="0.35"/></filter>
</defs>
<rect width="1200" height="630" fill="url(#bg)"/><rect width="1200" height="630" fill="url(#grid)"/><rect width="1200" height="630" fill="url(#glow)"/>
<circle cx="90" cy="600" r="160" fill="#1a9e5c" opacity="0.25"/>
<g font-family="Segoe UI, Arial, sans-serif">
<rect x="72" y="150" width="${eyW}" height="36" rx="18" fill="#ffffff" fill-opacity="0.12"/>
<text x="${72 + eyW / 2}" y="174" text-anchor="middle" font-size="15" font-weight="700" letter-spacing="2.5" fill="#a7f3d0">${esc(eyebrow)}</text>
<text x="72" y="262" font-size="54" font-weight="800" fill="#ffffff">${esc(line1)}</text>
<text x="72" y="326" font-size="54" font-weight="800" fill="#6ee7b7">${esc(line2)}</text>
<text x="72" y="388" font-size="22" fill="#d1fae5" fill-opacity="0.85">${esc(sub1)}</text>
<text x="72" y="418" font-size="22" fill="#d1fae5" fill-opacity="0.85">${esc(sub2)}</text>
</g>
<g filter="url(#shadow)"><rect x="648" y="92" width="472" height="446" rx="28" fill="#ffffff"/></g>
<g font-family="Segoe UI, Arial, sans-serif">
<text x="684" y="140" font-size="15" font-weight="600" fill="#6b7280">${esc(cardLabel)}</text>
<text x="684" y="180" font-size="32" font-weight="800" fill="#0f172a">${esc(cardValue)}</text>
${badge ? `<rect x="${1086 - badge.length * 8.4 - 24}" y="148" width="${badge.length * 8.4 + 24}" height="32" rx="16" fill="#1a9e5c" fill-opacity="0.12"/><text x="${1086 - (badge.length * 8.4 + 24) / 2}" y="170" text-anchor="middle" font-size="14" font-weight="700" fill="#15803d">${esc(badge)}</text>` : ""}
<line x1="684" y1="204" x2="1086" y2="204" stroke="#e5e7eb"/>
<g font-size="16">${rowSvg}</g>
</g>
<g filter="url(#chipShadow)"><rect x="500" y="504" width="${Math.max(300, chip2.length * 11 + 110)}" height="84" rx="20" fill="#ffffff"/></g>
<g font-family="Segoe UI, Arial, sans-serif">
<circle cx="544" cy="546" r="22" fill="#1a9e5c"/>
<path d="M534 546 l7 7 l13 -14" fill="none" stroke="#ffffff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
<text x="578" y="538" font-size="15" font-weight="600" fill="#6b7280">${esc(chip1)}</text>
<text x="578" y="565" font-size="20" font-weight="800" fill="#0f172a">${esc(chip2)}</text>
</g>
</svg>`;
}

const posts = {
  "sinking-funds-uae": {
    eyebrow: "BUDGETING GUIDE", line1: "Sinking funds", line2: "for rent & school fees",
    sub1: "Turn big yearly bills into", sub2: "small monthly amounts",
    cardLabel: "Monthly sinking funds", cardValue: "AED 14,800", badge: "On track",
    rows: [["Rent", "8,000", 0.9], ["School fees", "5,000", 0.62, "#0ea5e9"], ["Flights home", "800", 0.45, "#f59e0b"], ["Car", "350", 0.7, "#8b5cf6"], ["Ramadan & Eid", "300", 0.3, "#10b981"]],
    chip1: "Next rent cheque", chip2: "AED 24,000 ready",
  },
  "0-installment-plans-uae": {
    eyebrow: "CREDIT CARDS", line1: "0% installment", line2: "plans: the real cost",
    sub1: "Processing fees, lost rewards", sub2: "and blocked limits, in AED",
    cardLabel: "AED 3,600 laptop, 12 months", cardValue: "AED 300 / month", badge: "0% interest",
    rows: [["Interest", "AED 0", null], ["Processing fee", "AED 51.45", null], ["Cashback you lose", "AED 54.00", null], ["Early settlement fee", "1.05%", null], ["Real cost", "AED 105.45", null]],
    chip1: "Real cost of the plan", chip2: "About 2.9% of the price",
  },
  "tabby-vs-tamara-vs-bank-installments": {
    eyebrow: "BUY NOW, PAY LATER", line1: "Tabby vs Tamara", line2: "vs bank installments",
    sub1: "Fees, late payments and credit", sub2: "limits compared in AED",
    cardLabel: "Same AED 2,400 phone", cardValue: "Paid on time", badge: "Compared",
    rows: [["Tabby Pay in 4", "4 x 600", 1], ["Tamara split in 4", "4 x 600", 1, "#0ea5e9"], ["Bank 0% plan", "12 x 200", 1, "#8b5cf6"], ["Tabby / Tamara fees", "AED 0 / up to 25", null], ["Bank plan cost", "about AED 75", null]],
    chip1: "Late on your card?", chip2: "AED 241.50 fee",
  },
  "credit-card-statement-cycle-uae": {
    eyebrow: "CREDIT CARDS", line1: "Credit card billing", line2: "cycle, explained",
    sub1: "Time purchases, pay in full,", sub2: "and never pay interest",
    cardLabel: "Statement 20 Apr, due 15 May", cardValue: "Up to 55 days", badge: "Interest-free",
    rows: [["Bought on 21 March", "55 days", 1], ["Bought on 5 April", "40 days", 0.73, "#0ea5e9"], ["Bought on 19 April", "26 days", 0.47, "#f59e0b"], ["Cash withdrawal", "0 days", 0.02, "#ef4444"]],
    chip1: "Pay the full statement", chip2: "AED 0 interest",
  },
  "best-expense-tracker-apps-uae": {
    eyebrow: "HONEST COMPARISON", line1: "Best expense", line2: "tracker apps, UAE",
    sub1: "AED support, privacy, cards", sub2: "and installments compared",
    cardLabel: "What to check", cardValue: "8 options compared", badge: "2026",
    rows: [["AED as default currency", "Must have", null], ["Needs your bank login?", "Your call", null], ["Cards & installments", "Must have", null], ["Works across banks", "Must have", null], ["Price in AED", "Nice to have", null]],
    chip1: "Best app for you", chip2: "The one you'll keep using",
  },
  "emergency-fund-uae": {
    eyebrow: "BUDGETING GUIDE", line1: "Emergency fund", line2: "in the UAE",
    sub1: "How much to save, where to keep it", sub2: "and how ILOE and gratuity fit in",
    cardLabel: "Six-month target, family of three", cardValue: "AED 99,000", badge: "6 months",
    rows: [["Starter fund (1 month)", "16,500", 0.17], ["First milestone (3 months)", "49,500", 0.5, "#0ea5e9"], ["Full target (6 months)", "99,000", 1, "#8b5cf6"], ["ILOE, if eligible", "up to 3 months", null], ["Gratuity", "extra, not the plan", null]],
    chip1: "Dubai visa grace period", chip2: "60 days to decide",
  },
  "gratuity-calculation-uae": {
    eyebrow: "UAE LABOUR LAW", line1: "Gratuity", line2: "calculation, UAE",
    sub1: "Work out your end-of-service pay", sub2: "with worked AED examples",
    cardLabel: "7 years, basic AED 12,000", cardValue: "AED 66,000", badge: "165 days",
    rows: [["Daily wage (basic ÷ 30)", "AED 400", null], ["Years 1 to 5 (21 days each)", "105 days", 0.64], ["Years 6 to 7 (30 days each)", "60 days", 0.36, "#0ea5e9"], ["Allowances", "not included", null], ["Cap", "2 years' basic", null]],
    chip1: "Resigned after 1 year?", chip2: "Full gratuity",
  },
  "rent-cheques-dubai": {
    eyebrow: "RENTING IN DUBAI", line1: "Rent cheques:", line2: "1, 2, 4 or 12?",
    sub1: "The real yearly cost of each", sub2: "option, worked out in AED",
    cardLabel: "Same flat, listed at AED 100,000", cardValue: "AED 10,000 gap", badge: "Example",
    rows: [["1 cheque (5% off)", "95,000", 0.905], ["2 cheques", "97,500", 0.929, "#0ea5e9"], ["4 cheques (listed)", "100,000", 0.952, "#f59e0b"], ["12 cheques (5% extra)", "105,000", 1, "#ef4444"]],
    chip1: "Paying one cheque?", chip2: "Use savings, not a card",
  },
  "budget-aed-10000-salary-dubai": {
    eyebrow: "BUDGETING GUIDE", line1: "Budget on", line2: "AED 10,000 a month",
    sub1: "Three full Dubai budgets that", sub2: "add up to the dirham",
    cardLabel: "Shared flat + metro", cardValue: "AED 10,000", badge: "Saves 20%",
    rows: [["Rent and bills", "2,800", 0.28], ["Food and transport", "1,500", 0.15, "#0ea5e9"], ["Money sent home", "1,500", 0.15, "#f59e0b"], ["Yearly costs fund", "600", 0.06, "#8b5cf6"], ["Savings", "2,000", 0.2, "#10b981"]],
    chip1: "Saved in a year", chip2: "AED 24,000",
  },
  "ramadan-budget-uae": {
    eyebrow: "BUDGETING GUIDE", line1: "Ramadan budget", line2: "in the UAE",
    sub1: "What Ramadan and Eid cost, and", sub2: "which payday pays for what",
    cardLabel: "Family of four, extra cost", cardValue: "AED 3,800", badge: "Example",
    rows: [["Ramadan costs", "2,400", 0.53], ["Eid costs", "2,100", 0.47, "#0ea5e9"], ["Saved on lunches, takeaways", "-700", 0.16, "#f59e0b"], ["From January salary", "1,700", null], ["From February salary", "2,100", null]],
    chip1: "Expected start", chip2: "8 February 2027",
  },
};

// Calculator pages. Example figures must match lib/calculators/* (see docs/seo/checks).
const calculators = {
  "gratuity-uae": {
    eyebrow: "FREE CALCULATOR", line1: "Gratuity", line2: "calculator, UAE",
    sub1: "Enter your basic salary and dates,", sub2: "see every step of the sum",
    cardLabel: "Basic AED 8,000, 6 years", cardValue: "AED 36,000", badge: "135 days",
    rows: [["Daily wage (basic ÷ 30)", "AED 266.67", null], ["Years 1 to 5 (21 days each)", "105 days", 0.78], ["Year 6 (30 days)", "30 days", 0.22, "#0ea5e9"], ["Unpaid leave", "deducted", null], ["Cap", "2 years' basic", null]],
    chip1: "Free to use", chip2: "No signup needed",
  },
  "dubai-rent-increase": {
    eyebrow: "FREE CALCULATOR", line1: "Rent increase", line2: "calculator, Dubai",
    sub1: "See the most your landlord", sub2: "can ask for at renewal",
    cardLabel: "Rent AED 85,000, average AED 100,000", cardValue: "Max 5%", badge: "15% below",
    rows: [["10% or less below average", "0%", 0.03, "#94a3b8"], ["Over 10% to 20% below", "5%", 0.25], ["Over 20% to 30% below", "10%", 0.5, "#0ea5e9"], ["Over 30% to 40% below", "15%", 0.75, "#f59e0b"], ["More than 40% below", "20%", 1, "#ef4444"]],
    chip1: "Increase notice", chip2: "90 days before renewal",
  },
  "leave-salary-uae": {
    eyebrow: "FREE CALCULATOR", line1: "Leave salary", line2: "calculator, UAE",
    sub1: "Leave pay, unused-leave cash", sub2: "and your leave balance",
    cardLabel: "Basic AED 6,000 + AED 3,000 allowances", cardValue: "AED 9,000", badge: "30 days",
    rows: [["Leave pay (full wage ÷ 30)", "AED 300 a day", null], ["Unused leave (basic ÷ 30)", "AED 200 a day", null], ["6 to 12 months' service", "2 days a month", 0.8, "#0ea5e9"], ["1 year or more", "30 days a year", 1]],
    chip1: "Leaving with 12 days?", chip2: "AED 2,400 cash",
  },
  "overtime-uae": {
    eyebrow: "FREE CALCULATOR", line1: "Overtime", line2: "calculator, UAE",
    sub1: "Normal, night and rest-day hours,", sub2: "worked out on basic salary",
    cardLabel: "Basic AED 6,000, 20 + 6 + 8 hours", cardValue: "AED 1,150", badge: "34 hours",
    rows: [["Hourly rate (basic ÷ 30 ÷ 8)", "AED 25", null], ["Overtime, 20 h at +25%", "AED 625", 0.54], ["Night, 6 h at +50%", "AED 225", 0.2, "#0ea5e9"], ["Rest day, 8 h at +50%", "AED 300", 0.26, "#f59e0b"], ["Daily overtime limit", "2 hours", null]],
    chip1: "Overtime is based on", chip2: "Basic salary only",
  },
  "zakat-uae": {
    eyebrow: "FREE CALCULATOR", line1: "Zakat", line2: "calculator, UAE",
    sub1: "Cash, gold by karat, silver and", sub2: "investments, checked against nisab",
    cardLabel: "Example: 24K gold at AED 400 a gram", cardValue: "AED 1,125", badge: "2.5%",
    rows: [["Cash and bank", "AED 50,000", 1], ["Debts due now", "− AED 5,000", 0.1, "#ef4444"], ["Net zakatable wealth", "AED 45,000", 0.9, "#0ea5e9"], ["Nisab (85 g of gold)", "AED 34,000", 0.68, "#f59e0b"], ["Zakat at 2.5%", "AED 1,125", null]],
    chip1: "Due after", chip2: "A full lunar year",
  },
  "final-settlement-uae": {
    eyebrow: "FREE CALCULATOR", line1: "Final settlement", line2: "calculator, UAE",
    sub1: "Salary, gratuity, leave and notice", sub2: "pay, added up in one place",
    cardLabel: "Basic AED 6,000 + 3,000, 3 years", cardValue: "AED 28,100", badge: "14 days",
    rows: [["Unpaid salary, 15 days", "AED 4,500", 0.16], ["Gratuity, 3 years", "AED 12,600", 0.45, "#0ea5e9"], ["Unused leave, 10 days", "AED 2,000", 0.07, "#f59e0b"], ["Notice pay, 30 days", "AED 9,000", 0.32], ["Pay by", "14 days after", null]],
    chip1: "Must be paid within", chip2: "14 days of your last day",
  },
  "installment-cost-uae": {
    eyebrow: "FREE CALCULATOR", line1: "Installment cost", line2: "calculator, UAE",
    sub1: "Tabby, Tamara and bank 0% plans,", sub2: "compared on what they really cost",
    cardLabel: "AED 2,400 phone, 1% cashback card", cardValue: "AED 75.45", badge: "5.9% a year",
    rows: [["Split in 4, no fee", "AED 0", 0.02, "#94a3b8"], ["Bank 0% plan, 12 months", "AED 200 a month", null], ["Processing fee", "AED 51.45", 0.68, "#f59e0b"], ["Cashback lost", "AED 24", 0.32, "#ef4444"], ["True cost of the bank plan", "AED 75.45", 1]],
    chip1: "0% interest", chip2: "isn't always free",
  },
  "dbr-uae": {
    eyebrow: "FREE CALCULATOR", line1: "DBR", line2: "calculator, UAE",
    sub1: "Your debt burden ratio against", sub2: "the Central Bank's 50% limit",
    cardLabel: "Salary AED 20,000", cardValue: "22.5%", badge: "Under 50%",
    rows: [["Car loan installment", "AED 3,000", 0.3], ["Cards (5% of AED 30,000)", "AED 1,500", 0.15, "#f59e0b"], ["Total counted", "AED 4,500", 0.45, "#0ea5e9"], ["50% limit", "AED 10,000", 1, "#94a3b8"], ["Room left a month", "AED 5,500", null]],
    chip1: "Personal loans: at most", chip2: "20 × salary over 48 months",
  },
  "loan-emi-uae": {
    eyebrow: "FREE CALCULATOR", line1: "Loan EMI", line2: "calculator, UAE",
    sub1: "Personal and car loans, with", sub2: "flat rates shown as reducing",
    cardLabel: "AED 100,000 at 6% over 48 months", cardValue: "AED 2,348.50", badge: "a month",
    rows: [["Amount borrowed", "AED 100,000", 0.89], ["Total interest", "AED 12,728", 0.11, "#f59e0b"], ["3% flat equals", "5.67% reducing", null], ["Personal loan term", "Up to 48 months", null], ["Car loan", "80% of value, 60 months", null]],
    chip1: "Banks must show", chip2: "The reducing rate too",
  },
  "vat-uae": {
    eyebrow: "FREE CALCULATOR", line1: "VAT", line2: "calculator, UAE",
    sub1: "Add 5% VAT to a price, or find", sub2: "the VAT inside a total",
    cardLabel: "Price AED 1,000 before VAT", cardValue: "AED 1,050", badge: "5%",
    rows: [["Before VAT", "AED 1,000", 0.95], ["VAT at 5%", "AED 50", 0.05, "#f59e0b"], ["Including VAT", "AED 1,050", 1, "#0ea5e9"], ["VAT inside a total", "Total × 5 ÷ 105", null]],
    chip1: "UAE VAT since", chip2: "1 January 2018",
  },
  "iloe-uae": {
    eyebrow: "FREE CALCULATOR", line1: "ILOE", line2: "calculator, UAE",
    sub1: "Unemployment insurance premium", sub2: "and payout if you lose your job",
    cardLabel: "Basic salary AED 10,000", cardValue: "AED 6,000", badge: "a month",
    rows: [["Premium", "Up to AED 5 a month", null], ["Payout: 60% of basic", "AED 6,000", 0.6], ["Monthly cap", "AED 10,000", 1, "#94a3b8"], ["For up to", "3 months", null], ["Total", "AED 18,000", null]],
    chip1: "Claim within", chip2: "30 days of losing your job",
  },
};

const groups = [
  [posts, path.join(__dirname, "../../public/images/blog")],
  [calculators, path.join(__dirname, "../../public/images/calculators")],
];
(async () => {
  const only = process.argv.slice(2);
  for (const [items, outDir] of groups) {
    fs.mkdirSync(outDir, { recursive: true });
    for (const [slug, cfg] of Object.entries(items)) {
      if (only.length && !only.includes(slug)) continue;
      const s = svg(cfg);
      fs.writeFileSync(path.join(__dirname, `${slug}.svg`), s);
      const info = await sharp(Buffer.from(s), { density: 144 })
        .resize(1200, 630)
        .flatten({ background: "#0f5c37" })
        .jpeg({ quality: 86, mozjpeg: true })
        .toFile(path.join(outDir, `${slug}.jpg`));
      console.log(slug, Math.round(info.size / 1024) + " KB");
    }
  }
})();
