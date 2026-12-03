-- Banners and posters set from the admin panel.
CREATE TYPE "BannerKind" AS ENUM ('BANNER', 'POSTER');
CREATE TYPE "BannerLink" AS ENUM ('NONE', 'URL', 'CATEGORY', 'LISTING');

CREATE TABLE "Banner" (
    "id" UUID NOT NULL,
    "kind" "BannerKind" NOT NULL DEFAULT 'BANNER',
    "title" TEXT NOT NULL,
    "message" TEXT,
    "ctaLabel" TEXT,
    "imageKey" TEXT NOT NULL,
    "imageWidth" INTEGER NOT NULL,
    "imageHeight" INTEGER NOT NULL,
    "linkType" "BannerLink" NOT NULL DEFAULT 'NONE',
    "linkValue" TEXT,
    "cityId" UUID,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "views" INTEGER NOT NULL DEFAULT 0,
    "clicks" INTEGER NOT NULL DEFAULT 0,
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Banner_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Banner_isActive_startsAt_endsAt_idx" ON "Banner"("isActive", "startsAt", "endsAt");
