import { getPreferredCurrency } from "@/lib/preferred-currency";
import { getApiUser, api } from "@/lib/api-auth";
import { dashboardTotals, getDashboardData } from "@/lib/services/dashboard";

// GET /api/v1/dashboard
// The same data as the web dashboard (cards, accounts, bills due this month,
// upcoming bills), plus the user's preferred currency and headline totals in it.
export async function GET(request: Request) {
  const user = await getApiUser(request);
  if (!user) return api.unauthorized();

  const [data, preferredCurrency] = await Promise.all([
    getDashboardData(user.id),
    getPreferredCurrency(user.id),
  ]);

  return api.ok({
    ...data,
    preferredCurrency,
    totals: dashboardTotals(data, preferredCurrency),
  });
}
