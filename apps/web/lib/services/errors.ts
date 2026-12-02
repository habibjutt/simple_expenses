import { api } from "@/lib/api-auth";
import type { GuardResult } from "@/lib/plan-guards";

/**
 * Errors a service in lib/services throws on purpose. The server action and
 * the v1 route that call the service turn them into their own response shape
 * with toActionError / toApiResponse; anything else is a real failure and is
 * rethrown.
 */
export class ServiceError extends Error {}

/** Invalid input. v1: 400. */
export class ValidationError extends ServiceError {}

/** The name is taken. v1: 409 (category routes; see categoryErrorResponse). */
export class ConflictError extends ServiceError {}

/** Doesn't exist, or doesn't belong to the user. v1: 404. */
export class NotFoundError extends ServiceError {}

/** A plan limit refused the action. v1: 403 `{ error, planLimitReached, requiredPlan }`. */
export class PlanLimitError extends ServiceError {
  readonly guard: GuardResult;

  constructor(guard: GuardResult) {
    super(guard.reason ?? "Plan limit reached.");
    this.guard = guard;
  }
}

/**
 * The per-user lock (withUserPlanLock) couldn't be had, or the work under it
 * didn't finish, in time: the server is stalled or the user's requests are
 * queued behind a slow one. Nothing was changed. v1: 503 with Retry-After.
 */
export class LockTimeoutError extends ServiceError {
  constructor() {
    super("The server is busy right now. Please try again in a moment.");
  }
}

/** Seconds a client is told to wait before retrying after a LockTimeoutError. */
export const LOCK_RETRY_AFTER_SECONDS = 5;

/** The v1 response for a ServiceError; rethrows anything else. */
export function toApiResponse(error: unknown): Response {
  if (error instanceof LockTimeoutError) {
    return Response.json(
      { error: error.message },
      {
        status: 503,
        headers: { "Retry-After": String(LOCK_RETRY_AFTER_SECONDS) },
      },
    );
  }
  if (error instanceof PlanLimitError) return api.planLimit(error.guard);
  if (error instanceof NotFoundError) return api.notFound(error.message);
  if (error instanceof ServiceError) return api.badRequest(error.message);
  throw error;
}

/** A server action's error result for a ServiceError; rethrows anything else. */
export function toActionError(error: unknown) {
  if (error instanceof PlanLimitError) {
    return {
      error: error.message,
      planLimitReached: true as const,
      requiredPlan: error.guard.requiredPlan,
    };
  }
  if (error instanceof ServiceError) return { error: error.message };
  throw error;
}
