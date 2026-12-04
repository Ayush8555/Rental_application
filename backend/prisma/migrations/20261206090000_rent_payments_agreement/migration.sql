-- CreateEnum
CREATE TYPE "RentalPayKind" AS ENUM ('RENT', 'DEPOSIT');

-- CreateEnum
CREATE TYPE "RentalPayMethod" AS ENUM ('UPI', 'CASH');

-- CreateEnum
CREATE TYPE "RentalPayStatus" AS ENUM ('CLAIMED', 'RECEIVED', 'NOT_RECEIVED');

-- AlterTable
ALTER TABLE "Rental" ADD COLUMN     "agreedAt" TIMESTAMP(3),
ADD COLUMN     "agreedIp" TEXT,
ADD COLUMN     "agreementData" JSONB,
ADD COLUMN     "agreementHash" TEXT,
ADD COLUMN     "agreementVersion" TEXT,
ADD COLUMN     "receiptNo" TEXT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "payoutName" TEXT,
ADD COLUMN     "payoutUpdatedAt" TIMESTAMP(3),
ADD COLUMN     "payoutUpi" TEXT;

-- CreateTable
CREATE TABLE "RentalPayment" (
    "id" UUID NOT NULL,
    "rentalId" UUID NOT NULL,
    "kind" "RentalPayKind" NOT NULL,
    "method" "RentalPayMethod" NOT NULL,
    "status" "RentalPayStatus" NOT NULL,
    "amountPaise" INTEGER NOT NULL,
    "utr" TEXT,
    "claimedAt" TIMESTAMP(3),
    "receivedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RentalPayment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RentalPayment_status_receivedAt_idx" ON "RentalPayment"("status", "receivedAt");

-- CreateIndex
CREATE UNIQUE INDEX "RentalPayment_rentalId_kind_key" ON "RentalPayment"("rentalId", "kind");

-- CreateIndex
CREATE UNIQUE INDEX "Rental_receiptNo_key" ON "Rental"("receiptNo");

-- AddForeignKey
ALTER TABLE "RentalPayment" ADD CONSTRAINT "RentalPayment_rentalId_fkey" FOREIGN KEY ("rentalId") REFERENCES "Rental"("id") ON DELETE CASCADE ON UPDATE CASCADE;

