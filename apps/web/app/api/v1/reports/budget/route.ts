import { getApiUser, api } from "@/lib/api-auth";
import { toApiResponse } from "@/lib/services/errors";
import {
  getBudgetVsActual,
  parseMonthYearParams,
} from "@/lib/services/reports";

// GET /api/v1/reports/budget?month=3&year=2026
// Returns spending limits vs actual spending per category
export async function GET(request: Request) {
  const user = await getApiUser(request);
  if (!user) return api.unauthorized();

  const { searchParams } = new URL(request.url);

  try {
    const { month, year } = parseMonthYearParams(searchParams);
    const rows = await getBudgetVsActual(user.id, month, year);
    const budget = rows.map((row) => ({
      category: row.category,
      limit: row.budget,
      actual: row.actual,
      remaining: row.budget - row.actual,
      percentage:
        row.budget > 0 ? Math.round((row.actual / row.budget) * 100) : 0,
    }));
    return api.ok({ month, year, budget });
  } catch (error) {
    return toApiResponse(error);
  }
}
