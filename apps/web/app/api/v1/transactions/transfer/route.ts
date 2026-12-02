import { getApiUser, api } from "@/lib/api-auth";
import { sanitizeString } from "@/lib/sanitize";
import { toApiResponse, ValidationError } from "@/lib/services/errors";
import {
  asRecord,
  createTransfer,
  transferLegNames,
} from "@/lib/services/transactions";

// POST /api/v1/transactions/transfer
// Transfer from a bank account to pay a credit card or to another bank account
export async function POST(request: Request) {
  const user = await getApiUser(request);
  if (!user) return api.unauthorized();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return api.badRequest("Invalid JSON body");
  }

  try {
    const {
      fromBankAccountId,
      toBankAccountId,
      amount,
      date,
      description,
      notes,
    } = asRecord(body);

    if (!fromBankAccountId || !toBankAccountId || amount == null || !date)
      throw new ValidationError(
        "fromBankAccountId, toBankAccountId, amount, and date are required",
      );
    if (
      description != null &&
      (typeof description !== "string" || description.length > 255)
    )
      throw new ValidationError(
        "description must be text of at most 255 characters",
      );
    if (notes != null && (typeof notes !== "string" || notes.length > 255))
      throw new ValidationError("notes must be text of at most 255 characters");

    // The description names both legs, as on web ("Transfer to <account>:
    // <description>"). Clients from before it existed sent it as the notes.
    const label = sanitizeString(
      typeof description === "string" && description.trim()
        ? description
        : typeof notes === "string"
          ? notes
          : "",
    );
    const cleanNotes = typeof notes === "string" ? sanitizeString(notes) : "";

    const { amount: moved } = await createTransfer(user.id, {
      fromAccountId: fromBankAccountId,
      toAccountId: toBankAccountId,
      amount,
      date,
      notes: cleanNotes || null,
      legNames: transferLegNames(label),
    });

    return api.ok({ success: true, amount: moved });
  } catch (error) {
    return toApiResponse(error);
  }
}
