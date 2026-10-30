import { type APIRequestContext, expect } from "@playwright/test";

/**
 * Tests that make the app send an email need a server that sends it somewhere
 * harmless. A server configured with EMAIL_PROVIDER=smtp, SMTP_HOST=localhost,
 * SMTP_PORT=1025 delivers to Mailpit (docker; UI and API on :8025). Start the
 * tests with MAILPIT_URL=http://localhost:8025 to run them; without it they are
 * skipped, so they can't send real mail through a Resend-configured server.
 */
export const MAILPIT_URL = process.env.MAILPIT_URL;

export const emailTestsSkipReason =
  "needs a server that sends to Mailpit (set MAILPIT_URL, see e2e/fixtures/mailpit.ts)";

interface MailpitMessage {
  ID: string;
  Subject: string;
}

/** The emails Mailpit holds for the address, oldest first. */
async function messagesTo(request: APIRequestContext, address: string) {
  const res = await request.get(`${MAILPIT_URL}/api/v1/search`, {
    params: { query: `to:${address}` },
  });
  expect(res.status()).toBe(200);
  const { messages } = (await res.json()) as { messages: MailpitMessage[] };
  return [...messages].reverse();
}

/** Waits for the address to have received `count` emails in all, and returns them. */
export async function waitForEmails(
  request: APIRequestContext,
  address: string,
  count: number,
) {
  let messages: MailpitMessage[] = [];
  await expect
    .poll(async () => (messages = await messagesTo(request, address)).length, {
      timeout: 15_000,
    })
    .toBe(count);
  return messages;
}

/** How many emails the address has now, after giving the app time to send any. */
export async function countEmailsAfterSettling(
  request: APIRequestContext,
  address: string,
) {
  await new Promise((resolve) => setTimeout(resolve, 1500));
  return (await messagesTo(request, address)).length;
}

/** The first link in the email that starts with `prefix`, HTML-unescaped. */
export async function linkInEmail(
  request: APIRequestContext,
  messageId: string,
  prefix: string,
) {
  const res = await request.get(`${MAILPIT_URL}/api/v1/message/${messageId}`);
  expect(res.status()).toBe(200);
  const { HTML, Text } = (await res.json()) as { HTML: string; Text: string };
  const match = `${HTML}\n${Text}`.match(
    new RegExp(`${prefix.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}[^"'<>\\s]+`),
  );
  expect(match, `no link starting with ${prefix} in the email`).not.toBeNull();
  return match![0].replace(/&amp;/g, "&");
}
