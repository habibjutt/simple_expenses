import { getApiUser, api } from "@/lib/api-auth";
import { seedDefaultCategories } from "@/lib/services/categories";

// POST /api/v1/categories/seed
// Gives the user the default categories if they have none. Sign-up already
// does, so this answers { seeded: 0 } for nearly everyone; it is a fallback for
// accounts that predate that, or whose seeding failed.
export async function POST(request: Request) {
  const user = await getApiUser(request);
  if (!user) return api.unauthorized();

  return api.ok({ seeded: await seedDefaultCategories(user.id) });
}
