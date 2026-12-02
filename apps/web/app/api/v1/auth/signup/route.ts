import { callAuthHandler } from "@/lib/auth";
import { api } from "@/lib/api-auth";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { sanitizeString } from "@/lib/sanitize";

const MAX_NAME_LENGTH = 100;
// Longest valid email address, and longest local part (RFC 5321)
const MAX_EMAIL_LENGTH = 254;
const MAX_EMAIL_LOCAL_PART_LENGTH = 64;

// POST /api/v1/auth/signup
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return api.badRequest("Invalid JSON body");
  }

  const { email, password, name } = (body ?? {}) as Record<string, unknown>;
  if (!email || !password || !name)
    return api.badRequest("email, password, and name are required");
  if (
    typeof email !== "string" ||
    typeof password !== "string" ||
    typeof name !== "string"
  )
    return api.badRequest("email, password, and name must be strings");

  if (name.length > MAX_NAME_LENGTH)
    return api.badRequest(`name must be at most ${MAX_NAME_LENGTH} characters`);
  if (
    email.length > MAX_EMAIL_LENGTH ||
    email.lastIndexOf("@") > MAX_EMAIL_LOCAL_PART_LENGTH
  )
    return api.badRequest("email is too long");

  const cleanName = sanitizeString(name);
  if (!cleanName) return api.badRequest("name is required");

  // Through Better Auth's HTTP handler, so the sign-up rate limit applies.
  // Sign-up gives no session while email verification is required, so this
  // doesn't sign in afterwards: the app sends the user to verify, then to log in.
  // For an email that is already registered Better Auth answers as it does for
  // a new one, without sending mail, so the response doesn't say which exist.
  const response = await callAuthHandler(request, "/sign-up/email", {
    email,
    password,
    name: cleanName,
    // Where the link in the verification email ends up: a page that tells the
    // user to go back to the app
    callbackURL: `${env.BETTER_AUTH_URL}/verified`,
  });
  if (!response.ok) {
    // Two sign-ups for the same new email at once: both pass Better Auth's
    // "already registered?" check, one creates the user and the other hits the
    // unique index and gets FAILED_TO_CREATE_USER. It should answer as for any
    // other registered email, so if the account exists now, treat it as that.
    if (
      response.status === 422 &&
      (await response
        .clone()
        .json()
        .then(
          (body: { code?: string }) => body.code === "FAILED_TO_CREATE_USER",
        )
        .catch(() => false)) &&
      (await db.user.findUnique({
        where: { email: email.trim().toLowerCase() },
        select: { id: true },
      }))
    ) {
      return api.created({ requiresVerification: true });
    }
    return response;
  }

  return api.created({ requiresVerification: true });
}
