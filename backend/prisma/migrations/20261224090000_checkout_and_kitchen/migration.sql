-- Guest checkout, payment tracking, kitchen board and store settings.
--
-- Additive: no table or column is dropped, and every new required column has a
-- database default, so a server still running the previous release keeps working.
-- Prisma sends this file as one transaction: it applies completely or not at all.

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('UNPAID', 'PAID');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('CARD', 'CASH');

-- CreateEnum
CREATE TYPE "FulfilmentType" AS ENUM ('DELIVERY', 'PICKUP');

-- AlterTable
ALTER TABLE "Category" ADD COLUMN "sortOrder" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "MenuItem"
    ADD COLUMN "description" TEXT,
    ADD COLUMN "spiceLevel" INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN "vegetarian" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "featured" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "OrderItem" ADD COLUMN "note" TEXT;

-- AlterTable
-- orderNumber and trackingToken start out nullable; they are filled in below.
ALTER TABLE "Order"
    ALTER COLUMN "userId" DROP NOT NULL,
    ADD COLUMN "orderNumber" INTEGER,
    ADD COLUMN "trackingToken" TEXT,
    ADD COLUMN "subtotal" DOUBLE PRECISION NOT NULL DEFAULT 0,
    ADD COLUMN "deliveryFee" DOUBLE PRECISION NOT NULL DEFAULT 0,
    ADD COLUMN "tax" DOUBLE PRECISION NOT NULL DEFAULT 0,
    ADD COLUMN "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'UNPAID',
    ADD COLUMN "paymentMethod" "PaymentMethod" NOT NULL DEFAULT 'CARD',
    ADD COLUMN "paidAt" TIMESTAMP(3),
    ADD COLUMN "stripeSessionId" TEXT,
    ADD COLUMN "fulfilment" "FulfilmentType" NOT NULL DEFAULT 'DELIVERY',
    ADD COLUMN "contactName" TEXT,
    ADD COLUMN "phone" TEXT,
    ADD COLUMN "address" TEXT,
    ADD COLUMN "area" TEXT,
    ADD COLUMN "notes" TEXT,
    ADD COLUMN "placedAt" TIMESTAMP(3),
    ADD COLUMN "supersededAt" TIMESTAMP(3),
    ADD COLUMN "replacesId" TEXT;

-- CreateTable
CREATE TABLE "StoreSettings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "acceptingOrders" BOOLEAN NOT NULL DEFAULT true,
    "closedMessage" TEXT,
    "etaMinMinutes" INTEGER NOT NULL DEFAULT 30,
    "etaMaxMinutes" INTEGER NOT NULL DEFAULT 45,

    CONSTRAINT "StoreSettings_pkey" PRIMARY KEY ("id")
);

INSERT INTO "StoreSettings" ("id") VALUES (1);

-- Backfill: number existing orders 1001, 1002, ... from oldest to newest, then
-- let the sequence carry on after the last one.
CREATE SEQUENCE "Order_orderNumber_seq" AS INTEGER OWNED BY "Order"."orderNumber";

UPDATE "Order" o
SET "orderNumber" = numbered.n
FROM (
    SELECT "id", 1000 + ROW_NUMBER() OVER (ORDER BY "createdAt", "id") AS n FROM "Order"
) numbered
WHERE numbered."id" = o."id";

SELECT setval('"Order_orderNumber_seq"', GREATEST((SELECT MAX("orderNumber") FROM "Order"), 1000));

ALTER TABLE "Order"
    ALTER COLUMN "orderNumber" SET DEFAULT nextval('"Order_orderNumber_seq"'),
    ALTER COLUMN "orderNumber" SET NOT NULL;

-- Backfill: a tracking link for every existing order.
UPDATE "Order" SET "trackingToken" = gen_random_uuid()::text;

ALTER TABLE "Order"
    ALTER COLUMN "trackingToken" SET DEFAULT gen_random_uuid()::text,
    ALTER COLUMN "trackingToken" SET NOT NULL;

-- Backfill: split the stored total. Anything charged on top of the dishes was the
-- flat 150 delivery fee plus tax; the oldest orders were charged neither. LEAST
-- keeps subtotal + fee + tax equal to the total even if the gap is under 150.
UPDATE "Order" o
SET "subtotal" = split."subtotal",
    "deliveryFee" = LEAST(150, GREATEST(o."total" - split."subtotal", 0)),
    "tax" = GREATEST(o."total" - split."subtotal" - 150, 0)
FROM (
    SELECT ord."id", COALESCE(SUM(item."quantity" * item."priceAtOrder"), ord."total") AS "subtotal"
    FROM "Order" ord
    LEFT JOIN "OrderItem" item ON item."orderId" = ord."id"
    GROUP BY ord."id"
) split
WHERE split."id" = o."id";

-- Backfill: the previous version never recorded payment. An order that staff moved
-- past PENDING was accepted by the kitchen, so treat it as paid and placed when it
-- was created. PENDING orders may be abandoned checkouts and CANCELLED ones were not
-- served: both stay UNPAID and unplaced, which keeps them off the kitchen board and
-- out of the sales figures.
UPDATE "Order"
SET "paymentStatus" = 'PAID',
    "paidAt" = "createdAt",
    "placedAt" = "createdAt"
WHERE "status" NOT IN ('PENDING', 'CANCELLED');

UPDATE "Order" o
SET "contactName" = u."name"
FROM "User" u
WHERE u."id" = o."userId";

-- CreateIndex
CREATE UNIQUE INDEX "Order_orderNumber_key" ON "Order"("orderNumber");

-- CreateIndex
CREATE UNIQUE INDEX "Order_trackingToken_key" ON "Order"("trackingToken");

-- CreateIndex
CREATE UNIQUE INDEX "Order_stripeSessionId_key" ON "Order"("stripeSessionId");

-- CreateIndex
CREATE UNIQUE INDEX "Order_replacesId_key" ON "Order"("replacesId");

-- CreateIndex
CREATE INDEX "Order_status_placedAt_idx" ON "Order"("status", "placedAt");

-- CreateIndex
CREATE INDEX "Order_userId_createdAt_idx" ON "Order"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "Order_createdAt_idx" ON "Order"("createdAt");

-- CreateIndex
CREATE INDEX "OrderItem_orderId_idx" ON "OrderItem"("orderId");

-- CreateIndex
CREATE INDEX "OrderItem_menuItemId_idx" ON "OrderItem"("menuItemId");

-- CreateIndex
CREATE INDEX "OrderStatusHistory_orderId_idx" ON "OrderStatusHistory"("orderId");

-- CreateIndex
CREATE INDEX "MenuItem_categoryId_idx" ON "MenuItem"("categoryId");

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_replacesId_fkey"
    FOREIGN KEY ("replacesId") REFERENCES "Order"("id") ON DELETE SET NULL ON UPDATE CASCADE;
