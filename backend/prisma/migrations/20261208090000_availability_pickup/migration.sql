-- Lister-closed days on an item.
CREATE TABLE "ListingBlock" (
    "id" UUID NOT NULL,
    "listingId" UUID NOT NULL,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ListingBlock_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ListingBlock_dates_check" CHECK ("endDate" >= "startDate")
);
CREATE INDEX "ListingBlock_listingId_endDate_idx" ON "ListingBlock"("listingId", "endDate");
ALTER TABLE "ListingBlock" ADD CONSTRAINT "ListingBlock_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "Listing"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Pickup point for a confirmed rental (only the two people see it).
ALTER TABLE "Rental" ADD COLUMN "pickupText" TEXT,
ADD COLUMN "pickupLat" DOUBLE PRECISION,
ADD COLUMN "pickupLng" DOUBLE PRECISION,
ADD COLUMN "pickupSetAt" TIMESTAMP(3);
