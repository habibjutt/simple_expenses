import { getApiUser, api } from "@/lib/api-auth";
import { toApiResponse } from "@/lib/services/errors";
import {
  getCategoryTotals,
  parseMonthYearParams,
} from "@/lib/services/reports";

// GET /api/v1/reports/summary?month=3&year=2026
// Returns expense/income totals by category for the given month
export async function GET(request: Request) {
  const user = await getApiUser(request);
  if (!user) return api.unauthorized();

  const { searchParams } = new URL(request.url);

  try {
    const { month, year } = parseMonthYearParams(searchParams);
    const totals = await getCategoryTotals(user.id, month, year);
    const summary = totals.map((t) => ({ ...t, net: t.expense - t.income }));
    return api.ok({
      month,
      year,
      summary,
      totalExpense: summary.reduce((s, c) => s + c.expense, 0),
      totalIncome: summary.reduce((s, c) => s + c.income, 0),
    });
  } catch (error) {
    return toApiResponse(error);
  }
}
