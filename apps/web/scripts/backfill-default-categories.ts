/**
 * Gives every user who has no categories the default ones (MOB-1). Users who
 * signed up before lib/auth.ts started seeding categories at sign-up, mobile-only
 * users among them, never opened the web dashboard that used to do it.
 *
 * Safe to re-run: a user who has any category is left alone, so it also never
 * adds back categories someone deleted on purpose.
 *
 * Usage (from apps/web; needs DATABASE_URL in .env or the environment):
 *   npx tsx scripts/backfill-default-categories.ts
 */

import { config } from "dotenv";
import { resolve } from "path";
config({ path: resolve(__dirname, "../.env") });

// lib/db.ts validates every app env var when it is imported; only DATABASE_URL is needed here.
process.env.SKIP_ENV_VALIDATION = "1";

async function main() {
  // Imported here, not at the top, so the two lines above run first.
  const { db } = await import("../lib/db");
  const { seedDefaultCategories } = await import("../lib/services/categories");

  try {
    const users = await db.user.findMany({
      where: { categories: { none: {} } },
      select: { id: true },
    });
    console.log(`${users.length} user(s) have no categories`);

    let seededUsers = 0;
    let createdCategories = 0;
    const failedUserIds: string[] = [];
    for (const { id } of users) {
      try {
        const created = await seedDefaultCategories(id);
        // 0 means the user got categories after the query above (a sign-up
        // hook or the dashboard won the race).
        if (created > 0) seededUsers++;
        createdCategories += created;
      } catch (error) {
        console.error(`Could not seed user ${id}:`, error);
        failedUserIds.push(id);
      }
    }

    console.log(
      `Seeded ${createdCategories} categories for ${seededUsers} user(s)`,
    );
    if (failedUserIds.length > 0) {
      console.error(
        `${failedUserIds.length} user(s) failed; run the script again to retry them`,
      );
      process.exitCode = 1;
    }
  } finally {
    await db.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
