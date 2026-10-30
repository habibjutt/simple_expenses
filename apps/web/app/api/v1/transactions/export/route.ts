import { getApiUser, api } from "@/lib/api-auth";
import { db } from "@/lib/db";
import { toCsvRow } from "@/lib/csv";
import { checkCanExport } from "@/lib/plan-guards";
import { toUTCISODate } from "@simple-expenses/utils";
import { toApiResponse } from "@/lib/services/errors";
import {
  assertMonthYear,
  monthWindow,
  parseIntegerParam,
} from "@/lib/services/reports";

function buildFilename(month: number | null, year: number | null): string {
  if (month !== null && year !== null) {
    const m = String(month).padStart(2, "0");
    return `transactions-${year}-${m}.csv`;
  }
  return "transactions-export.csv";
}

// GET /api/v1/transactions/export?month=&year=&cardId=&accountId=  (also creditCardId, bankAccountId)
export async function GET(request: Request) {
  const user = await getApiUser(request);
  if (!user) return api.unauthorized();

  // Plan limit check
  const guard = await checkCanExport(user.id, "csv");
  if (!guard.allowed) return api.planLimit(guard);

  const { searchParams } = new URL(request.url);
  const creditCardId =
    searchParams.get("creditCardId") ?? searchParams.get("cardId") ?? undefined;
  const bankAccountId =
    searchParams.get("bankAccountId") ??
    searchParams.get("accountId") ??
    undefined;
  // Stored dates are UTC-midnight days, so the month is a UTC month.
  // month and year go together: both give that month, neither gives everything.
  let month: number | null = null;
  let year: number | null = null;
  let dateFilter = {};
  try {
    const m = parseIntegerParam(searchParams.get("month"), "month");
    const y = parseIntegerParam(searchParams.get("year"), "year");
    if ((m === undefined) !== (y === undefined))
      return api.badRequest("month and year must be given together");
    if (m !== undefined && y !== undefined) {
      assertMonthYear(m, y);
      month = m;
      year = y;
      const { start, end } = monthWindow(y, m);
      dateFilter = { date: { gte: start, lt: end } };
    }
  } catch (error) {
    return toApiResponse(error);
  }

  const dbUser = await db.user.findUnique({
    where: { id: user.id },
    select: { preferredCurrency: true },
  });
  const fallbackCurrency = dbUser?.preferredCurrency ?? "AED";

  const transactions = await db.transaction.findMany({
    where: creditCardId
      ? {
          creditCardId,
          creditCard: { userId: user.id },
          OR: [{ installmentNumber: null }, { installmentNumber: { gt: 0 } }],
          ...dateFilter,
        }
      : bankAccountId
        ? {
            bankAccountId,
            bankAccount: { userId: user.id },
            OR: [{ installmentNumber: null }, { installmentNumber: { gt: 0 } }],
            ...dateFilter,
          }
        : {
            AND: [
              {
                OR: [
                  { creditCard: { userId: user.id } },
                  { bankAccount: { userId: user.id } },
                ],
              },
              {
                OR: [
                  { installmentNumber: null },
                  { installmentNumber: { gt: 0 } },
                ],
              },
            ],
            ...dateFilter,
          },
    include: {
      creditCard: { select: { name: true, currency: true } },
      bankAccount: { select: { name: true, currency: true } },
    },
    orderBy: { date: "desc" },
  });

  const headers = [
    "Date",
    "Description",
    "Category",
    "Amount",
    "Currency",
    "Account/Card",
    "Type",
  ];

  const rows = transactions.map((t) => {
    const accountLabel = t.creditCard?.name ?? t.bankAccount?.name ?? "";
    const rowCurrency =
      t.creditCard?.currency ?? t.bankAccount?.currency ?? fallbackCurrency;
    const description =
      t.notes && t.notes.trim() !== "" ? `${t.name} — ${t.notes}` : t.name;
    const dateStr = toUTCISODate(t.date);
    const typeLabel =
      t.type === "income"
        ? "income"
        : t.type === "transfer"
          ? "transfer"
          : "expense";

    return toCsvRow([
      dateStr,
      description,
      t.category,
      t.amount,
      rowCurrency,
      accountLabel,
      typeLabel,
    ]);
  });

  const csvBody = [toCsvRow(headers), ...rows].join("\r\n");
  const csv = `\uFEFF${csvBody}`;

  const filename = buildFilename(month, year);

  return new Response(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
