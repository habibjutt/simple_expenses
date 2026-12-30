import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

export const env = createEnv({
  skipValidation: !!process.env.SKIP_ENV_VALIDATION,
  // Docker Compose passes an unset variable as "", which must count as missing.
  emptyStringAsUndefined: true,
  server: {
    // Database
    DATABASE_URL: z.string().url(),

    // Better Auth
    BETTER_AUTH_SECRET: z.string().min(32),
    BETTER_AUTH_URL: z.string().url().default("http://localhost:3000"),


    // Google OAuth (optional)
    GOOGLE_CLIENT_ID: z.string().min(1).optional(),
    GOOGLE_CLIENT_SECRET: z.string().min(1).optional(),

    // Sign in with Apple. The iOS app signs in natively and Better Auth only
    // checks the identity token against the app's bundle ID, so none of these
    // are needed for it. APPLE_CLIENT_ID (a Services ID) and APPLE_CLIENT_SECRET
    // (a generated JWT, valid 6 months at most) are only for a web flow.
    APPLE_APP_BUNDLE_IDENTIFIER: z.string().min(1).default("com.fixpenses.app"),
    APPLE_CLIENT_ID: z.string().min(1).optional(),
    APPLE_CLIENT_SECRET: z.string().min(1).optional(),
    // Sign in with Apple key (Certificates, IDs & Profiles → Keys, with Sign in
    // with Apple enabled). Used to revoke a user's Apple tokens when they delete
    // their account (App Review 5.1.1(v)). The .p8 contents; "\n" escapes are fine.
    APPLE_TEAM_ID: z.string().min(1).optional(),
    APPLE_KEY_ID: z.string().min(1).optional(),
    APPLE_PRIVATE_KEY: z.string().min(1).optional(),

    // Stripe
    STRIPE_SECRET_KEY: z.string().startsWith("sk_"),
    STRIPE_WEBHOOK_SECRET: z.string().startsWith("whsec_").optional(),
    // Legacy single-plan price IDs (kept for backward compat)
    STRIPE_MONTHLY_PRICE_ID: z.string().startsWith("price_").optional(),
    STRIPE_YEARLY_PRICE_ID: z.string().startsWith("price_").optional(),
    // Multi-tier price IDs
    STRIPE_PRO_MONTHLY_PRICE_ID: z.string().startsWith("price_").optional(),
    STRIPE_PRO_YEARLY_PRICE_ID: z.string().startsWith("price_").optional(),
    STRIPE_PREMIUM_MONTHLY_PRICE_ID: z.string().startsWith("price_").optional(),
    STRIPE_PREMIUM_YEARLY_PRICE_ID: z.string().startsWith("price_").optional(),

    // Email provider — set to "resend" to use Resend, "smtp" to use SMTP
    EMAIL_PROVIDER: z.enum(["smtp", "resend"]).default("smtp"),

    // Resend (required when EMAIL_PROVIDER=resend)
    RESEND_API_KEY: z.string().min(1).optional(),

    // SMTP (required when EMAIL_PROVIDER=smtp)
    SMTP_HOST: z.string().min(1).optional(),
    SMTP_PORT: z.coerce.number().int().positive().default(587),
    SMTP_SECURE: z
      .enum(["true", "false"])
      .default("false")
      .transform((v) => v === "true"),
    SMTP_USER: z.string().min(1).optional(),
    SMTP_PASS: z.string().min(1).optional(),

    EMAIL_FROM: z.string().email().default("noreply@fixpenses.com"),

    // RevenueCat (mobile IAP webhook verification)
    REVENUECAT_WEBHOOK_SECRET: z.string().min(1).optional(),
    REVENUECAT_PRO_ENTITLEMENT: z.string().min(1).optional(),
    REVENUECAT_PREMIUM_ENTITLEMENT: z.string().min(1).optional(),
    // Comma-separated emails whose RevenueCat Test Store / sandbox purchases count (admins always do)
    REVENUECAT_SANDBOX_TESTERS: z.string().optional(),

    // Cron (only required in production deployments)
    CRON_SECRET: z.string().min(1).optional(),

    // Reverse proxies in front of the app, comma-separated IPs or CIDR ranges
    // (e.g. "10.0.0.0/8,192.0.2.10"). See "Deploying behind a reverse proxy"
    // in the README.
    TRUSTED_PROXIES: z.string().optional(),

    // Node environment
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
  },

  client: {
    NEXT_PUBLIC_BETTER_AUTH_URL: z
      .string()
      .url()
      .default("http://localhost:3000"),
  },

  runtimeEnv: {
    DATABASE_URL: process.env.DATABASE_URL,
    BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
    BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
    APPLE_APP_BUNDLE_IDENTIFIER: process.env.APPLE_APP_BUNDLE_IDENTIFIER,
    APPLE_CLIENT_ID: process.env.APPLE_CLIENT_ID,
    APPLE_CLIENT_SECRET: process.env.APPLE_CLIENT_SECRET,
    APPLE_TEAM_ID: process.env.APPLE_TEAM_ID,
    APPLE_KEY_ID: process.env.APPLE_KEY_ID,
    APPLE_PRIVATE_KEY: process.env.APPLE_PRIVATE_KEY,
    STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY,
    STRIPE_WEBHOOK_SECRET: process.env.STRIPE_WEBHOOK_SECRET,
    STRIPE_MONTHLY_PRICE_ID: process.env.STRIPE_MONTHLY_PRICE_ID,
    STRIPE_YEARLY_PRICE_ID: process.env.STRIPE_YEARLY_PRICE_ID,
    STRIPE_PRO_MONTHLY_PRICE_ID: process.env.STRIPE_PRO_MONTHLY_PRICE_ID,
    STRIPE_PRO_YEARLY_PRICE_ID: process.env.STRIPE_PRO_YEARLY_PRICE_ID,
    STRIPE_PREMIUM_MONTHLY_PRICE_ID:
      process.env.STRIPE_PREMIUM_MONTHLY_PRICE_ID,
    STRIPE_PREMIUM_YEARLY_PRICE_ID: process.env.STRIPE_PREMIUM_YEARLY_PRICE_ID,
    REVENUECAT_WEBHOOK_SECRET: process.env.REVENUECAT_WEBHOOK_SECRET,
    REVENUECAT_PRO_ENTITLEMENT: process.env.REVENUECAT_PRO_ENTITLEMENT,
    REVENUECAT_PREMIUM_ENTITLEMENT: process.env.REVENUECAT_PREMIUM_ENTITLEMENT,
    REVENUECAT_SANDBOX_TESTERS: process.env.REVENUECAT_SANDBOX_TESTERS,
    EMAIL_PROVIDER: process.env.EMAIL_PROVIDER,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    SMTP_HOST: process.env.SMTP_HOST,
    SMTP_PORT: process.env.SMTP_PORT,
    SMTP_SECURE: process.env.SMTP_SECURE,
    SMTP_USER: process.env.SMTP_USER,
    SMTP_PASS: process.env.SMTP_PASS,
    EMAIL_FROM: process.env.EMAIL_FROM,
    CRON_SECRET: process.env.CRON_SECRET,
    TRUSTED_PROXIES: process.env.TRUSTED_PROXIES,
    NODE_ENV: process.env.NODE_ENV,
    NEXT_PUBLIC_BETTER_AUTH_URL: process.env.NEXT_PUBLIC_BETTER_AUTH_URL,
  },
});
