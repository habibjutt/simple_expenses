/**
 * lib/services/account.ts
 *
 * Deleting the signed-in user's account. The server action
 * (app/api/user-action.ts) and the v1 route (app/api/v1/user) both call these,
 * so the two can't drift apart. Failures are thrown as the ServiceErrors in
 * ./errors.
 */

import { z } from "zod";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { getStripe } from "@/lib/stripe";
import { isStoreSubscriptionLive } from "@/lib/subscription";
import { appleRevokeConfigured, revokeAppleSignIn } from "@/lib/apple-revoke";
import { seedDefaultCategories } from "./categories";
import { NotFoundError, ServiceError, ValidationError } from "./errors";

/** Wrong passwords allowed per user and window, so a stolen session can't guess one. */
const PASSWORD_ATTEMPTS = { max: 5, windowSeconds: 15 * 60 };

/** Too many password attempts. v1: 429 with Retry-After. */
export class TooManyAttemptsError extends ServiceError {
  readonly retryAfterSeconds: number;

  constructor(retryAfterSeconds: number) {
    const minutes = Math.ceil(retryAfterSeconds / 60);
    super(
      `Too many attempts. Try again in ${minutes === 1 ? "a minute" : `${minutes} minutes`}.`,
    );
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export interface DeleteAccountInfo {
  /** The account has a password, so deleting it takes the password; otherwise the email. */
  hasPassword: boolean;
  /**
   * The store the user's subscription is with, if it is the App Store or Google
   * Play and still active or in its trial (the same test getSubscriptionInfo
   * uses). Deleting the account can't cancel that; the user does it in the
   * store. Null once it has expired or been cancelled, as there is nothing
   * left to be charged for.
   */
  storeSubscription: "apple" | "google" | null;
  /**
   * The account uses Sign in with Apple. The iOS app then asks the user to
   * confirm with Apple and sends the authorization code, so the server can
   * revoke the user's Apple tokens (App Review 5.1.1(v)).
   */
  appleSignIn: boolean;
}

const DeleteAccountSchema = z.object({
  password: z.string().optional(),
  email: z.string().optional(),
  appleAuthorizationCode: z.string().min(1).max(4096).optional(),
});

async function hasAppleSignIn(userId: string): Promise<boolean> {
  const n = await db.account.count({ where: { userId, providerId: "apple" } });
  return n > 0;
}

/** The hash of the user's email-and-password login; null for Google or Apple only. */
async function getPasswordHash(userId: string): Promise<string | null> {
  const { internalAdapter } = await auth.$context;
  const account = await internalAdapter.findCredentialAccount(userId);
  return account?.password ?? null;
}

/**
 * Checks the account's password, or its email if it has no password (Google or
 * Apple sign-in only), so a session left open on a lost device can't wipe the
 * data. Wrong passwords are rate limited per action.
 */
async function confirmIdentity(
  userId: string,
  input: unknown,
  action: "delete" | "reset",
) {
  const parsed = DeleteAccountSchema.safeParse(input);
  if (!parsed.success) throw new ValidationError("Invalid request body");
  const { password, email } = parsed.data;

  const user = await db.user.findUnique({
    where: { id: userId },
    select: { email: true, stripeSubscriptionId: true },
  });
  if (!user) throw new NotFoundError("Account not found");

  const hash = await getPasswordHash(userId);
  if (hash) {
    if (!password) {
      throw new ValidationError(`Enter your password to ${action} your account.`);
    }
    const attempt = rateLimit(`${action}-account:${userId}`, PASSWORD_ATTEMPTS);
    if (!attempt.allowed)
      throw new TooManyAttemptsError(attempt.retryAfterSeconds);

    const { password: passwords } = await auth.$context;
    if (!(await passwords.verify({ hash, password }))) {
      throw new ValidationError("Password is incorrect");
    }
  } else if (email?.trim().toLowerCase() !== user.email.toLowerCase()) {
    throw new ValidationError(
      email
        ? "Email does not match your account."
        : `Enter your email to ${action} your account.`,
    );
  }
  return user;
}

/**
 * Wipes the user's data (cards, bank accounts and with them every transaction
 * and invoice, categories, spending limits, savings goals) and gives them the
 * default categories again. The login, sessions, subscription and settings
 * stay. Takes the same confirmation as deleteAccount.
 */
export async function resetAccount(
  userId: string,
  input: unknown,
): Promise<void> {
  await confirmIdentity(userId, input, "reset");

  const where = { userId };
  await db.$transaction([
    // Cascades remove the cards' and accounts' transactions and invoices
    db.credit_card.deleteMany({ where }),
    db.bank_account.deleteMany({ where }),
    db.category.deleteMany({ where }),
    db.spending_limit.deleteMany({ where }),
    db.savings_goal.deleteMany({ where }),
    db.dismissed_notification.deleteMany({ where }),
  ]);
  await seedDefaultCategories(userId);
}

/** What deleting the user's account will ask for, and what it can't undo. */
export async function getDeleteAccountInfo(
  userId: string,
): Promise<DeleteAccountInfo> {
  const [hash, apple, user] = await Promise.all([
    getPasswordHash(userId),
    hasAppleSignIn(userId),
    db.user.findUnique({
      where: { id: userId },
      select: {
        subscriptionProvider: true,
        subscriptionStatus: true,
        currentPeriodEnd: true,
      },
    }),
  ]);
  if (!user) throw new NotFoundError("Account not found");

  const provider = user.subscriptionProvider;
  // Same rule as the plan: active, trialing or past_due (the store is still
  // retrying the charge), and not lapsed past its end
  const isLive = isStoreSubscriptionLive(user);
  return {
    hasPassword: hash !== null,
    appleSignIn: apple,
    storeSubscription:
      isLive && (provider === "apple" || provider === "google")
        ? provider
        : null,
  };
}

/**
 * Cancels a Stripe subscription at once. Call it before deleting a user: the
 * subscription id goes with the row, so afterwards nobody can stop the charges
 * from here. If Stripe can't cancel it this throws, and the user must stay.
 */
export async function cancelStripeSubscription(
  subscriptionId: string | null,
): Promise<void> {
  if (!subscriptionId) return;
  try {
    await getStripe().subscriptions.cancel(subscriptionId);
  } catch (err) {
    // Already cancelled, or gone at Stripe: nothing left to charge for
    if ((err as { code?: string }).code === "resource_missing") return;
    console.error("Failed to cancel Stripe subscription:", err);
    throw new ServiceError(
      "We couldn't cancel the subscription, so the account was not deleted. Please try again in a few minutes.",
    );
  }
}

/**
 * Deletes the user's account and everything in it. Whoever holds the session
 * must also give the account's password, or its email if it has no password
 * (Google or Apple sign-in only), so a session left open on a lost device
 * can't wipe the data.
 *
 * Cancels a Stripe subscription first, and deletes nothing if that fails. An App Store or Google Play one can't be
 * cancelled from here; getDeleteAccountInfo tells the caller to warn the user.
 */
export async function deleteAccount(
  userId: string,
  input: unknown,
): Promise<void> {
  const user = await confirmIdentity(userId, input, "delete");
  // confirmIdentity has already checked the body parses
  const { appleAuthorizationCode } = DeleteAccountSchema.parse(input);

  await cancelStripeSubscription(user.stripeSubscriptionId);

  // Sign in with Apple: revoke the user's Apple tokens. Unlike the Stripe
  // cancellation, a failure is logged and doesn't stop the deletion. Without a
  // code (deleted on the website or Android) there is nothing to revoke with.
  if (await hasAppleSignIn(userId)) {
    if (appleAuthorizationCode && appleRevokeConfigured()) {
      try {
        await revokeAppleSignIn(appleAuthorizationCode);
      } catch (err) {
        console.error("Failed to revoke Sign in with Apple during account deletion:", err);
      }
    } else {
      console.warn(
        `Account deletion for ${userId}: Apple sign-in not revoked (${
          appleAuthorizationCode ? "APPLE_TEAM_ID/KEY_ID/PRIVATE_KEY not set" : "no authorization code"
        })`,
      );
    }
  }

  // Prisma cascades remove all related data, sessions included. deleteMany so
  // a second request racing the first finds nothing to delete instead of failing.
  await db.user.deleteMany({ where: { id: userId } });
}
