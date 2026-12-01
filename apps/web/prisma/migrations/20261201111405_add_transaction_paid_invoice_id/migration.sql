-- AlterTable
ALTER TABLE "transaction" ADD COLUMN     "paidInvoiceId" TEXT;

-- CreateIndex
CREATE INDEX "transaction_paidInvoiceId_idx" ON "transaction"("paidInvoiceId");

-- AddForeignKey
ALTER TABLE "transaction" ADD CONSTRAINT "transaction_paidInvoiceId_fkey" FOREIGN KEY ("paidInvoiceId") REFERENCES "invoice"("id") ON DELETE SET NULL ON UPDATE CASCADE;
