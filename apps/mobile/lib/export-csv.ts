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
export async function exportTransactionsCsv(period?: { month: number; year: number }): Promise<void> {
  const token = await tokenManager.getToken();
  const qs = period ? `?month=${period.month}&year=${period.year}` : "";
  let res: Response;
  try {
    res = await fetch(`${API_URL.replace(/\/+$/, "")}/api/v1/transactions/export${qs}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  } catch {
    throw new Error("Couldn't reach the server. Check your connection and try again.");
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
