
-- CreateEnum
CREATE TYPE "RentalStatus" AS ENUM ('PROPOSED', 'CONFIRMED', 'ACTIVE', 'RETURNED', 'DECLINED', 'CANCELLED', 'EXPIRED');

-- AlterEnum
ALTER TYPE "UploadPurpose" ADD VALUE 'handover';

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "ratingCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "ratingSum" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "Rental" (
    "id" UUID NOT NULL,
    "chatId" UUID NOT NULL,
    "listingId" UUID NOT NULL,
    "ownerId" UUID NOT NULL,
    "seekerId" UUID NOT NULL,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "rentPaise" INTEGER NOT NULL,
    "depositPaise" INTEGER NOT NULL DEFAULT 0,
    "note" TEXT,
    "status" "RentalStatus" NOT NULL DEFAULT 'PROPOSED',
    "proposedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "confirmedAt" TIMESTAMP(3),
    "handedAt" TIMESTAMP(3),
    "returnedAt" TIMESTAMP(3),
    "closedAt" TIMESTAMP(3),
    "closedBy" UUID,
    "handoverNote" TEXT,
    "handoverPhotos" TEXT[],
    "returnNote" TEXT,
    "returnPhotos" TEXT[],
    "remindedStart" BOOLEAN NOT NULL DEFAULT false,
    "remindedEnd" BOOLEAN NOT NULL DEFAULT false,
    "remindedLate" BOOLEAN NOT NULL DEFAULT false,
    "remindedReview" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Rental_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Review" (
    "id" UUID NOT NULL,
    "rentalId" UUID NOT NULL,
    "authorId" UUID NOT NULL,
    "subjectId" UUID NOT NULL,
    "bySeeker" BOOLEAN NOT NULL,
    "rating" INTEGER NOT NULL,
    "text" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Review_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Rental_listingId_status_startDate_idx" ON "Rental"("listingId", "status", "startDate");

-- CreateIndex
CREATE INDEX "Rental_chatId_proposedAt_idx" ON "Rental"("chatId", "proposedAt");

-- CreateIndex
CREATE INDEX "Rental_ownerId_status_idx" ON "Rental"("ownerId", "status");

-- CreateIndex
CREATE INDEX "Rental_seekerId_status_idx" ON "Rental"("seekerId", "status");

-- CreateIndex
CREATE INDEX "Rental_status_startDate_idx" ON "Rental"("status", "startDate");

-- CreateIndex
CREATE INDEX "Review_subjectId_createdAt_idx" ON "Review"("subjectId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Review_rentalId_authorId_key" ON "Review"("rentalId", "authorId");

-- AddForeignKey
ALTER TABLE "Rental" ADD CONSTRAINT "Rental_chatId_fkey" FOREIGN KEY ("chatId") REFERENCES "Chat"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Rental" ADD CONSTRAINT "Rental_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "Listing"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Rental" ADD CONSTRAINT "Rental_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Rental" ADD CONSTRAINT "Rental_seekerId_fkey" FOREIGN KEY ("seekerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Review" ADD CONSTRAINT "Review_rentalId_fkey" FOREIGN KEY ("rentalId") REFERENCES "Rental"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Review" ADD CONSTRAINT "Review_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Review" ADD CONSTRAINT "Review_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Rules the database itself enforces, whatever the code does.
ALTER TABLE "Review" ADD CONSTRAINT "Review_rating_range" CHECK ("rating" BETWEEN 1 AND 5);
ALTER TABLE "Rental" ADD CONSTRAINT "Rental_dates_order" CHECK ("endDate" >= "startDate");
ALTER TABLE "Rental" ADD CONSTRAINT "Rental_money_positive" CHECK ("rentPaise" >= 0 AND "depositPaise" >= 0);
ALTER TABLE "User" ADD CONSTRAINT "User_rating_totals" CHECK ("ratingSum" >= 0 AND "ratingCount" >= 0);
