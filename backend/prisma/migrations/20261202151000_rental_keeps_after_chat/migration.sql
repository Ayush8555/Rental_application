-- Rentals and their reviews outlive the chat they started in (chats are deleted after 180 days).

-- DropForeignKey
ALTER TABLE "Rental" DROP CONSTRAINT "Rental_chatId_fkey";

-- AlterTable
ALTER TABLE "Rental" ALTER COLUMN "chatId" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "Rental" ADD CONSTRAINT "Rental_chatId_fkey" FOREIGN KEY ("chatId") REFERENCES "Chat"("id") ON DELETE SET NULL ON UPDATE CASCADE;

