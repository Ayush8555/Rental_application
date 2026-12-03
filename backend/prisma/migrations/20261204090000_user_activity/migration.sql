
-- CreateEnum
CREATE TYPE "ActivityType" AS ENUM ('LOGIN', 'LOGOUT', 'SEARCH', 'VIEW_ITEM', 'SAVE_ITEM', 'CHAT_START', 'BOOKING_REQUEST', 'WHATSAPP_TAP', 'LISTING_CREATE', 'LISTING_EDIT', 'REPORT', 'PLAN_BUY', 'BOOST_BUY', 'ITEM_REQUEST');

-- CreateTable
CREATE TABLE "UserActivity" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "type" "ActivityType" NOT NULL,
    "listingId" UUID,
    "otherUserId" UUID,
    "chatId" UUID,
    "query" TEXT,
    "categoryId" UUID,
    "cityId" UUID,
    "resultCount" INTEGER,
    "deviceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserActivity_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "UserActivity_userId_createdAt_idx" ON "UserActivity"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "UserActivity_userId_type_createdAt_idx" ON "UserActivity"("userId", "type", "createdAt");

-- CreateIndex
CREATE INDEX "UserActivity_createdAt_idx" ON "UserActivity"("createdAt");

-- AddForeignKey
ALTER TABLE "UserActivity" ADD CONSTRAINT "UserActivity_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

