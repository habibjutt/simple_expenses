import { z } from "zod";
import { callAuthHandler } from "@/lib/auth";
import { api } from "@/lib/api-auth";
import { env } from "@/lib/env";
import { rateLimitByEmail } from "@/lib/rate-limit";

// Longest valid email address (RFC 5321)
const MAX_EMAIL_LENGTH = 254;

// POST /api/v1/auth/resend-verification
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return api.badRequest("Invalid JSON body");
  }

  const { email } = (body ?? {}) as Record<string, unknown>;
  if (!email || typeof email !== "string")
    return api.badRequest("email is required");
  if (email.length > MAX_EMAIL_LENGTH)
    return api.badRequest("email is too long");

  // 3 per hour per address on top of the per-IP limit below, so changing IP
  // doesn't make this a way to flood someone's inbox. It counts every email,
  // registered or not, so a 429 doesn't say whether the address exists (and is
  // sent as a 429, not a silent 200, so the real owner knows to wait). Text
  // that isn't an email is left to Better Auth to refuse, with no mail and no count.
  const perEmail = !z.email().safeParse(email).success
    ? { allowed: true, retryAfterSeconds: 0 }
    : await rateLimitByEmail("resend-verification", email);
  if (!perEmail.allowed) {
    return Response.json(
      { error: "Too many requests for this email address. Try again later." },
      {
        status: 429,
        headers: { "Retry-After": String(perEmail.retryAfterSeconds) },
      },
    );
  }

  // Through Better Auth's HTTP handler, so its send-verification-email limit
  // (5 per hour per IP) applies. It answers the same whether or not the email
  // is registered or already verified, and sends mail only to an unverified one.
  const response = await callAuthHandler(request, "/send-verification-email", {
    email,
    callbackURL: `${env.BETTER_AUTH_URL}/verified`,
  });
  if (!response.ok) return response;

  return api.ok({ success: true });
}
