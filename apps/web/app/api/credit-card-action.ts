"use server";

import { db } from "@/lib/db";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import type { ActionResult } from "@/lib/validations";
import * as creditCardService from "@/lib/services/credit-cards";
import * as invoiceService from "@/lib/services/invoices";
import { ServiceError, toActionError } from "@/lib/services/errors";

export async function createCreditCard(
  formData: FormData,
): Promise<ActionResult> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }

  try {
    await creditCardService.createCreditCard(session.user.id, {
      name: formData.get("name"),
      billGenerationDate: formData.get("billGenerationDate"),
      paymentDate: formData.get("paymentDate"),
      cardLimit: formData.get("cardLimit"),
      currency: formData.get("currency"),
    });
  } catch (error) {
    return toActionError(error);
  }

  revalidatePath("/");
}

export async function updateCreditCard(
  cardId: string,
  formData: FormData,
): Promise<ActionResult> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }

  try {
    await creditCardService.updateCreditCard(session.user.id, cardId, {
      name: formData.get("name"),
      billGenerationDate: formData.get("billGenerationDate"),
      paymentDate: formData.get("paymentDate"),
      cardLimit: formData.get("cardLimit"),
      currency: formData.get("currency"),
    });
  } catch (error) {
    return toActionError(error);
  }

  revalidatePath("/");
}

export async function getCreditCards() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }

  const cards = await db.credit_card.findMany({
    where: {
      userId: session.user.id,
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  return cards;
}

export async function deleteCreditCard(cardId: string) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }

  await creditCardService.deleteCreditCard(session.user.id, cardId);

  revalidatePath("/");
}

export async function getCreditCardDetails(cardId: string) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }

  const card = await db.credit_card.findFirst({
    where: { id: cardId, userId: session.user.id },
    include: {
      transactions: {
        orderBy: {
          date: "desc",
        },
      },
    },
  });

  if (!card) {
    throw new Error("Credit card not found or unauthorized");
  }

  return card;
}

export async function getUpcomingInvoice(
  cardId: string,
  month?: number,
  year?: number,
) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }

  try {
    const { card, bill, transactions, invoice } =
      await invoiceService.getCardBill(session.user.id, cardId, {
        month,
        year,
      });
    return {
      billStartDate: bill.billStartDate,
      billEndDate: bill.billEndDate,
      paymentDueDate: bill.paymentDueDate,
      transactions,
      totalAmount: bill.totalAmount,
      card,
      invoice,
      previousBalanceOwed: bill.previousBalanceOwed,
      remainingAmount: bill.remainingAmount,
      // From the ledger: a bill can be paid by earlier payments or credit with no stored invoice
      isPaid: bill.isPaid,
    };
  } catch (error) {
    if (error instanceof ServiceError) throw new Error(error.message);
    throw error;
  }
}

/**
 * Pays `paymentAmount` of the bill of the period ending on `billEndDate`.
 * The server works out what the bill is; the start and due dates sent by older
 * callers are ignored.
 */
export async function payInvoice(
  cardId: string,
  bankAccountId: string,
  billStartDate: Date,
  billEndDate: Date,
  paymentDueDate: Date,
  paymentAmount: number,
): Promise<ActionResult> {
  void billStartDate;
  void paymentDueDate;
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }

  try {
    await invoiceService.payInvoice(session.user.id, {
      creditCardId: cardId,
      bankAccountId,
      periodEnd: new Date(billEndDate).toISOString(),
      amount: paymentAmount,
    });
  } catch (error) {
    return toActionError(error);
  }

  revalidatePath("/");
  revalidatePath(`/credit-card/${cardId}`);
}
