import { GRATUITY_CALCULATOR_PATH } from "./gratuity";
import { RENT_INCREASE_CALCULATOR_PATH } from "./rent-increase";
import { LEAVE_SALARY_CALCULATOR_PATH } from "./leave-salary";

/** Hub page listing every calculator. */
export const CALCULATORS_HUB_PATH = "/calculators";

/**
 * Every public calculator. The hub page and sitemap read from this list,
 * so a new calculator only needs an entry here (plus its own page).
 */
export const CALCULATORS = [
  {
    path: GRATUITY_CALCULATOR_PATH,
    name: "UAE gratuity calculator",
    description:
      "Work out your end-of-service gratuity from your basic salary and dates, with every step shown.",
  },
  {
    path: LEAVE_SALARY_CALCULATOR_PATH,
    name: "UAE leave salary calculator",
    description:
      "Work out your pay for annual leave, what unused leave is worth when you leave a job, and how many days you've earned.",
  },
  {
    path: RENT_INCREASE_CALCULATOR_PATH,
    name: "Dubai rent increase calculator",
    description:
      "See the most your landlord can raise your rent at renewal under the RERA rules, and your 90-day notice date.",
  },
] as const;
