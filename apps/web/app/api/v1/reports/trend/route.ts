import { getApiUser, api } from "@/lib/api-auth";
import { toApiResponse } from "@/lib/services/errors";
import { getYearlyTrend, parseYearParam } from "@/lib/services/reports";

// GET /api/v1/reports/trend?year=2026
// Returns monthly income and expense totals for each month in the year
export async function GET(request: Request) {
  const user = await getApiUser(request);
  if (!user) return api.unauthorized();

  const { searchParams } = new URL(request.url);

  try {
    const year = parseYearParam(searchParams);
    const months = await getYearlyTrend(user.id, year);
    return api.ok({
      year,
      trend: months.map((m) => ({
        month: m.month,
        year,
        expense: m.expenses,
        income: m.income,
      })),
    });
  } catch (error) {
    return toApiResponse(error);
  }
}
