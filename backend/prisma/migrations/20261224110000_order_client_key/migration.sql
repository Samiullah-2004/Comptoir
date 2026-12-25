-- The browser's own name for an order, so that sending the same order twice places it once.
-- Null on every order from before, which a unique index allows any number of times.
ALTER TABLE "Order" ADD COLUMN "clientKey" TEXT;

CREATE UNIQUE INDEX "Order_clientKey_key" ON "Order"("clientKey");
