-- The dates a seeker asked to book from the item page.
ALTER TABLE "Chat" ADD COLUMN "requestStart" DATE;
ALTER TABLE "Chat" ADD COLUMN "requestEnd" DATE;
