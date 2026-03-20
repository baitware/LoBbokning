-- CreateTable
CREATE TABLE "AccessoryType" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "variants" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Product" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sku" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "isPurchase" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "categoryId" TEXT,
    "defaultPrice" INTEGER,
    "studentPrice" INTEGER,
    "unit" TEXT DEFAULT 'dygn',
    "dealX" INTEGER,
    "dealPrice" INTEGER,
    "studentDealPrice" INTEGER,
    "qtyOnHand" INTEGER,
    "storageUnit" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Product_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Product" ("active", "categoryId", "createdAt", "dealPrice", "dealX", "defaultPrice", "id", "name", "qtyOnHand", "sku", "storageUnit", "studentDealPrice", "studentPrice", "type", "unit", "updatedAt") SELECT "active", "categoryId", "createdAt", "dealPrice", "dealX", "defaultPrice", "id", "name", "qtyOnHand", "sku", "storageUnit", "studentDealPrice", "studentPrice", "type", "unit", "updatedAt" FROM "Product";
DROP TABLE "Product";
ALTER TABLE "new_Product" RENAME TO "Product";
CREATE UNIQUE INDEX "Product_sku_key" ON "Product"("sku");
CREATE INDEX "Product_type_idx" ON "Product"("type");
CREATE INDEX "Product_active_idx" ON "Product"("active");
CREATE INDEX "Product_categoryId_idx" ON "Product"("categoryId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
