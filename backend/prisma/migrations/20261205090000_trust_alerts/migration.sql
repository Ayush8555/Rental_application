-- CreateEnum
CREATE TYPE "RentalCheck" AS ENUM ('OK', 'PROBLEM');

-- CreateEnum
CREATE TYPE "ReturnCondition" AS ENUM ('OK', 'DAMAGE', 'MISSING');

-- CreateEnum
CREATE TYPE "RentalIssueKind" AS ENUM ('DAMAGE', 'NOT_RETURNED', 'NOT_AS_SHOWN', 'DEPOSIT_NOT_RETURNED');

-- CreateEnum
CREATE TYPE "RentalIssueStatus" AS ENUM ('OPEN', 'RESOLVED');

-- AlterTable
ALTER TABLE "Rental" ADD COLUMN     "depositReturned" BOOLEAN,
ADD COLUMN     "lateReminders" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
ADD COLUMN     "photosPurgedAt" TIMESTAMP(3),
ADD COLUMN     "remindedEndEve" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "returnCondition" "ReturnCondition",
ADD COLUMN     "seekerCheck" "RentalCheck",
ADD COLUMN     "seekerCheckAt" TIMESTAMP(3),
ADD COLUMN     "seekerNote" TEXT,
ADD COLUMN     "seekerPhotos" TEXT[];

-- Keep the old "late reminder sent" as day 1.
UPDATE "Rental" SET "lateReminders" = ARRAY[1] WHERE "remindedLate" = true;
ALTER TABLE "Rental" DROP COLUMN "remindedLate";

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "recentClearedAt" TIMESTAMP(3),
ADD COLUMN     "replyMinutes" INTEGER,
ADD COLUMN     "replyRate" INTEGER,
ADD COLUMN     "replyStatsAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "RentalIssue" (
    "id" UUID NOT NULL,
    "rentalId" UUID NOT NULL,
    "raisedById" UUID NOT NULL,
    "kind" "RentalIssueKind" NOT NULL,
    "note" TEXT NOT NULL,
    "photos" TEXT[],
    "status" "RentalIssueStatus" NOT NULL DEFAULT 'OPEN',
    "adminNote" TEXT,
    "handledById" UUID,
    "handledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RentalIssue_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SearchAlert" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "cityId" UUID NOT NULL,
    "categoryId" UUID,
    "query" TEXT,
    "maxPaise" INTEGER,
    "period" TEXT,
    "verifiedOnly" BOOLEAN NOT NULL DEFAULT false,
    "key" TEXT NOT NULL,
    "matchCount" INTEGER NOT NULL DEFAULT 0,
    "lastNotifiedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SearchAlert_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RentalIssue_status_createdAt_idx" ON "RentalIssue"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "RentalIssue_rentalId_raisedById_kind_key" ON "RentalIssue"("rentalId", "raisedById", "kind");

-- CreateIndex
CREATE INDEX "SearchAlert_cityId_expiresAt_idx" ON "SearchAlert"("cityId", "expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "SearchAlert_userId_key_key" ON "SearchAlert"("userId", "key");

-- CreateIndex
CREATE INDEX "Rental_status_closedAt_idx" ON "Rental"("status", "closedAt");

-- AddForeignKey
ALTER TABLE "RentalIssue" ADD CONSTRAINT "RentalIssue_rentalId_fkey" FOREIGN KEY ("rentalId") REFERENCES "Rental"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RentalIssue" ADD CONSTRAINT "RentalIssue_raisedById_fkey" FOREIGN KEY ("raisedById") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SearchAlert" ADD CONSTRAINT "SearchAlert_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

