import { getApiUser, api } from "@/lib/api-auth";
import { db } from "@/lib/db";
import { dashboardTotals, getDashboardData } from "@/lib/services/dashboard";

// GET /api/v1/dashboard
// The same data as the web dashboard (cards, accounts, bills due this month,
// upcoming bills), plus the user's preferred currency and headline totals in it.
export async function GET(request: Request) {
  const user = await getApiUser(request);
  if (!user) return api.unauthorized();

  const [data, profile] = await Promise.all([
    getDashboardData(user.id),
    db.user.findUnique({
      where: { id: user.id },
      select: { preferredCurrency: true },
    }),
  ]);
  const preferredCurrency = profile?.preferredCurrency ?? "AED";

  return api.ok({
    ...data,
    preferredCurrency,
    totals: dashboardTotals(data, preferredCurrency),
  });
}
