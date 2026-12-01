-- AlterTable
ALTER TABLE "transaction" ADD COLUMN     "isBillPayment" BOOLEAN NOT NULL DEFAULT false;
UPDATE "transaction" SET "isBillPayment" = true WHERE "paidInvoiceId" IS NOT NULL;
