/** Leading characters that make spreadsheet apps evaluate a cell as a formula. */
const FORMULA_TRIGGER_RE = /^[=+\-@\t\r]/;
/** A plain number such as "-50.00" is data, not a formula. */
const PLAIN_NUMBER_RE = /^[+-]?\d+(\.\d+)?$/;

/**
 * RFC 4180-style CSV cell escaping. Text that could run as a formula (CSV
 * injection) gets a leading `'`; numbers are written unchanged.
 */
export const escapeCsvCell = (
  value: string | number | null | undefined,
): string => {
  let s = value == null ? "" : String(value);
  if (
    typeof value === "string" &&
    FORMULA_TRIGGER_RE.test(s) &&
    !PLAIN_NUMBER_RE.test(s)
  )
    s = `'${s}`;
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
};

export const toCsvRow = (
  cells: (string | number | null | undefined)[],
): string => cells.map(escapeCsvCell).join(",");
