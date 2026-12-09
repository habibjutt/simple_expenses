import { test, expect } from "@playwright/test";

// Mobile social sign-in: Apple (native identity token) and Google/GitHub
// (browser OAuth through Better Auth's expo plugin). The providers themselves
// can't be reached from a test, so these cover what the server decides alone.

// Better Auth limits /sign-in/* to a few requests per IP every few seconds; each
// request here comes from its own address.
let ipCounter = Math.floor(Math.random() * 200);
const freshIp = () => ({
  "x-forwarded-for": `10.${(ipCounter >> 8) & 255}.${ipCounter++ & 255}.${Math.floor(Math.random() * 250) + 1}`,
});

test("Sign in with Apple rejects an invalid identity token", async ({
  request,
}) => {
  const res = await request.post("/api/auth/sign-in/social", {
    headers: freshIp(),
    data: { provider: "apple", idToken: { token: "not-a-jwt", nonce: "n" } },
  });

  expect(res.status()).toBeGreaterThanOrEqual(400);
  expect(res.status()).toBeLessThan(500);
  expect(res.headers()["set-auth-token"]).toBeUndefined();
});

test("Sign in with Apple rejects an identity token that isn't signed by Apple", async ({
  request,
}) => {
  const b64 = (value: object) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  const forged = `${b64({ alg: "RS256", kid: "forged" })}.${b64({
    iss: "https://appleid.apple.com",
    aud: "com.fixpenses.app",
    sub: "000000.forged",
    email: "forged@example.com",
    email_verified: true,
    exp: Math.floor(Date.now() / 1000) + 3600,
  })}.c2ln`;

  const res = await request.post("/api/auth/sign-in/social", {
    headers: freshIp(),
    data: { provider: "apple", idToken: { token: forged } },
  });

  expect(res.status()).toBeGreaterThanOrEqual(400);
  expect(res.status()).toBeLessThan(500);
  expect(res.headers()["set-auth-token"]).toBeUndefined();
});

test("the app's fixpenses:// scheme is a trusted callback, other schemes and hosts are not", async ({
  request,
}) => {
  const post = (callbackURL: string) =>
    request.post("/api/auth/sign-in/social", {
      headers: freshIp(),
      data: { provider: "apple", callbackURL },
    });

  // Origin checks run before the provider is looked up or used
  expect((await post("https://evil.example/")).status()).toBe(403);
  expect((await post("evilapp://")).status()).toBe(403);
  expect((await post("fixpenses://")).status()).not.toBe(403);
  expect((await post("fixpenses:///dashboard")).status()).not.toBe(403);
});

test("the Expo authorization proxy only forwards to other https sites", async ({
  request,
}) => {
  const proxy = (authorizationURL: string, oauthState?: string) =>
    request.get("/api/auth/expo-authorization-proxy", {
      params: { authorizationURL, ...(oauthState ? { oauthState } : {}) },
      maxRedirects: 0,
    });

  const ok = await proxy("https://accounts.google.com/o/oauth2/v2/auth", "s1");
  expect(ok.status()).toBe(302);
  expect(ok.headers()["location"]).toContain("accounts.google.com");
  expect(ok.headers()["set-cookie"]).toContain("oauth_state");

  expect((await proxy("http://accounts.google.com/auth")).status()).toBe(400);
  expect((await proxy("javascript:alert(1)")).status()).toBe(400);
  // Our own origin would make this an open redirect into the app
  const own = new URL(test.info().project.use.baseURL ?? "http://localhost");
  expect((await proxy(`${own.origin}/api/auth/anything`)).status()).toBe(400);
});
