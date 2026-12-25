-- Supabase can serve every table in "public" through its Data API to anyone holding the
-- project's publishable key. Orders carry names, phone numbers and addresses, so switch
-- row-level security on with no policies: nothing is readable that way. This server
-- connects as the owner of the tables, which row-level security does not restrict.
ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Category" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MenuItem" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Order" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "OrderItem" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "OrderStatusHistory" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "StoreSettings" ENABLE ROW LEVEL SECURITY;
