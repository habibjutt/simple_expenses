import { createAuthClient } from "better-auth/react";
import { adminClient } from "better-auth/client/plugins";

export const authClient = createAuthClient({
  // The browser talks to the site it is on, so one Docker image works on every domain.
  baseURL:
    typeof window === "undefined"
      ? process.env.NEXT_PUBLIC_BETTER_AUTH_URL || "http://localhost:3000"
      : window.location.origin,
  plugins: [adminClient()],
});

export const {
  signUp,
  signIn,
  signOut,
  useSession,
  getSession,
  changePassword,
  requestPasswordReset,
  resetPassword,
  sendVerificationEmail,
} = authClient;
