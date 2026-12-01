"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { IdSchema, EditInvoiceSchema } from "@/lib/validations/invoice";
import type { ActionResult } from "@/lib/validations";
import * as invoiceService from "@/lib/services/invoices";
import { toActionError } from "@/lib/services/errors";

async function sessionUserId() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("Unauthorized");
  return session.user.id;
}

export async function deleteInvoice(invoiceId: string): Promise<ActionResult> {
  const idParse = IdSchema.safeParse({ id: invoiceId });
  if (!idParse.success) {
    return { error: idParse.error.issues[0].message };
  }
  const userId = await sessionUserId();
  try {
    await invoiceService.deleteInvoice(userId, invoiceId);
  } catch (error) {
    return toActionError(error);
  }
  revalidatePath("/");
  revalidatePath("/credit-card/[id]", "page");
}

export async function editInvoice(
  invoiceId: string,
  newBankAccountId: string | null,
): Promise<ActionResult> {
  const parse = EditInvoiceSchema.safeParse({ invoiceId, newBankAccountId });
  if (!parse.success) {
    return { error: parse.error.issues[0].message };
  }
  const userId = await sessionUserId();
  try {
    await invoiceService.changePaymentAccount(
      userId,
      invoiceId,
      newBankAccountId,
    );
  } catch (error) {
    return toActionError(error);
  }
  revalidatePath("/");
  revalidatePath("/credit-card/[id]", "page");
}

export async function unpayInvoice(invoiceId: string): Promise<ActionResult> {
  const idParse = IdSchema.safeParse({ id: invoiceId });
  if (!idParse.success) {
    return { error: idParse.error.issues[0].message };
  }
  const userId = await sessionUserId();
  try {
    await invoiceService.unpayInvoice(userId, invoiceId);
  } catch (error) {
    return toActionError(error);
  }
  revalidatePath("/");
  revalidatePath("/credit-card/[id]", "page");
}
