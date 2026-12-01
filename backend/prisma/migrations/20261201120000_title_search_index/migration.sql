-- Brings back the title search index that 20261126182820_reward_bank dropped
-- by mistake. It is now declared in schema.prisma, so later migrations keep it.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX IF NOT EXISTS "Listing_title_trgm_idx" ON "Listing" USING GIN ("title" gin_trgm_ops);
