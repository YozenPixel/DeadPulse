-- Replayed ingestions stored the same reading several times: keep the first
DELETE FROM "PriceHistory" AS copy
USING "PriceHistory" AS original
WHERE copy."offerId" = original."offerId"
  AND copy."date" = original."date"
  AND copy."id" > original."id";

-- DropIndex
DROP INDEX "PriceHistory_offerId_date_idx";

-- CreateIndex
CREATE UNIQUE INDEX "PriceHistory_offerId_date_key" ON "PriceHistory"("offerId", "date");
