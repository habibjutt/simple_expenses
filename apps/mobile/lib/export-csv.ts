import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { API_URL } from "./api";
import { tokenManager } from "./auth-token";

/** The export needs a plan the user doesn't have (the server answered 403). */
export class ExportPlanError extends Error {}

/**
 * Downloads the transactions CSV (one month, or everything without a period)
 * with the bearer token, saves it in the cache and opens the share sheet.
 * Throws ExportPlanError on 403 and Error with the server's message otherwise.
 */
export async function exportTransactionsCsv(period?: {
  month: number;
  year: number;
}): Promise<void> {
  const token = await tokenManager.getToken();
  const qs = period ? `?month=${period.month}&year=${period.year}` : "";
  // A download can be big, so it gets longer than an API call; the timer covers reading the body too
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, 60_000);
  try {
    return await download(controller.signal, token, qs, period);
  } catch (e) {
    if (timedOut)
      throw new Error(
        "The export took too long. Check your connection and try again.",
      );
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

async function download(
  signal: AbortSignal,
  token: string | null,
  qs: string,
  period?: { month: number; year: number },
): Promise<void> {
  let res: Response;
  try {
    res = await fetch(
      `${API_URL.replace(/\/+$/, "")}/api/v1/transactions/export${qs}`,
      {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        signal,
      },
    );
  } catch (e) {
    if (signal.aborted) throw e;
    throw new Error(
      "Couldn't reach the server. Check your connection and try again.",
    );
  }
  if (!res.ok) {
    let message = `Export failed (${res.status})`;
    let planLimit = false;
    try {
      const body = await res.json();
      if (body && typeof body.error === "string") message = body.error;
      planLimit = body?.planLimitReached === true;
    } catch {}
    // Only the plan refusal gets the Premium prompt; other 403s show the server's message
    if (res.status === 403 && planLimit) throw new ExportPlanError(message);
    throw new Error(message);
  }
  const csv = await res.text();

  const name = period
    ? `transactions-${period.year}-${String(period.month).padStart(2, "0")}.csv`
    : "transactions-export.csv";
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  file.write(csv);

  if (!(await Sharing.isAvailableAsync())) {
    throw new Error("Sharing isn't available on this device.");
  }
  await Sharing.shareAsync(file.uri, {
    mimeType: "text/csv",
    UTI: "public.comma-separated-values-text",
    dialogTitle: "Export transactions",
  });
}
