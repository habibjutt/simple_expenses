/**
 * lib/services/billing-periods.ts
 *
 * The billing-period rule (decision D1) as pure UTC date math, with no database
 * access. A card has a bill day g and a payment day p; a period [start, end)
 * runs from one g to the next. A day that a month doesn't have (31 in April,
 * 29-31 in February) is the month's last day, so periods always tile.
 */

const MS_PER_DAY = 24 * 60 * 60 * 1000;

type CardDates = { billGenerationDate: number; paymentDate: number };

export type BillingPeriod = {
  /** UTC midnight of the cut-off (statement) day that opens the period. */
  billStartDate: Date;
  billEndDate: Date;
  paymentDueDate: Date;
  /** The purchases of the bill are dated after this (exclusive)... */
  windowStart: Date;
  /** ...up to and including this day (the period's start). */
  windowEnd: Date;
  /** The year and month (month 0-11) the period is named after; may be out of
   *  range, Date.UTC rolls it over. Used to step to the neighbouring periods. */
  year: number;
  month: number;
};

const utc = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d));

/** UTC midnight of the calendar day `now` falls on. */
export function utcToday(now: Date = new Date()): Date {
  return utc(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
}

/**
 * Day `day` of the month (month may overflow), or the month's last day when it
 * is shorter: bill day 31 is Feb 28 (or 29), Apr 30. Every period boundary is
 * built with this, so periods tile with no gaps or overlaps.
 */
function dayIn(year: number, month: number, day: number): Date {
  const last = utc(year, month + 1, 0).getUTCDate();
  return utc(year, month, Math.min(day, last));
}

function periodNamed(card: CardDates, year: number, month: number) {
  const g = card.billGenerationDate;
  const billStartDate = dayIn(year, month, g);
  return {
    billStartDate,
    billEndDate: dayIn(year, month + 1, g),
    paymentDueDate: dayIn(year, month + 1, card.paymentDate),
    windowStart: dayIn(year, month - 1, g),
    windowEnd: billStartDate,
    year,
    month,
  } satisfies BillingPeriod;
}

/** The period named after a month: [g of that month, g of the next). */
export function getBillingPeriodForMonth(
  card: CardDates,
  year: number,
  month: number,
): BillingPeriod {
  return periodNamed(card, year, month);
}

/** The billing period the given day falls in. */
export function getBillingPeriod(card: CardDates, date: Date): BillingPeriod {
  const day = date.getUTCDate();
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();
  const startDay = dayIn(year, month, card.billGenerationDate).getUTCDate();
  return day >= startDay
    ? periodNamed(card, year, month)
    : periodNamed(card, year, month - 1);
}

/** The period `n` periods after (or, if negative, before) this one. */
export function shiftBillingPeriod(
  card: CardDates,
  period: BillingPeriod,
  n: number,
): BillingPeriod {
  return periodNamed(card, period.year, period.month + n);
}

/** The period that ends on `end`, or null if no period of this card does. */
export function getBillingPeriodByEnd(
  card: CardDates,
  end: Date,
): BillingPeriod | null {
  const p = getBillingPeriod(card, new Date(end.getTime() - MS_PER_DAY));
  return p.billEndDate.getTime() === end.getTime() ? p : null;
}
