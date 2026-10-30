import { getApiUser, api } from "@/lib/api-auth";
import { sanitizeString } from "@/lib/sanitize";
import { db } from "@/lib/db";
import { checkCanAddCreditCard, withUserPlanLock } from "@/lib/plan-guards";

// GET /api/v1/credit-cards
export async function GET(request: Request) {
  const user = await getApiUser(request);
  if (!user) return api.unauthorized();

  const cards = await db.credit_card.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });

  return api.ok(cards);
}

// POST /api/v1/credit-cards
export async function POST(request: Request) {
  const user = await getApiUser(request);
  if (!user) return api.unauthorized();

  // Plan limit check before validation, as in the createCreditCard action
  const guard = await checkCanAddCreditCard(user.id);
  if (!guard.allowed) return api.planLimit(guard);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return api.badRequest("Invalid JSON body");
  }

  const { name, billGenerationDate, paymentDate, cardLimit } = body as Record<
    string,
    unknown
  >;

  if (
    !name ||
    billGenerationDate == null ||
    paymentDate == null ||
    cardLimit == null
  )
    return api.badRequest(
      "name, billGenerationDate, paymentDate, and cardLimit are required",
    );

  const bgd = Number(billGenerationDate);
  const pd = Number(paymentDate);
  const cl = Number(cardLimit);

  if (isNaN(bgd) || bgd < 1 || bgd > 31)
    return api.badRequest("billGenerationDate must be between 1 and 31");
  if (isNaN(pd) || pd < 1 || pd > 31)
    return api.badRequest("paymentDate must be between 1 and 31");
  if (isNaN(cl) || cl <= 0)
    return api.badRequest("cardLimit must be greater than 0");

  // Parallel requests all pass the check above before any of them inserts, so
  // check again, and insert, under the user's plan lock
  return withUserPlanLock(user.id, async (lock) => {
    const lockedGuard = await checkCanAddCreditCard(user.id, lock);
    if (!lockedGuard.allowed) return api.planLimit(lockedGuard);

    const card = await lock.tx.credit_card.create({
      data: {
        name: sanitizeString(String(name)),
        billGenerationDate: bgd,
        paymentDate: pd,
        cardLimit: cl,
        availableBalance: cl,
        userId: user.id,
      },
    });

    return api.created(card);
  });
}
