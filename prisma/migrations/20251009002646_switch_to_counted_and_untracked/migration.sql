/*
  Warnings:

  - You are about to drop the column `bulkOnHand` on the `Product` table. All the data in the column will be lost.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Product" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sku" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "defaultPrice" INTEGER,
    "vatRate" INTEGER,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "qtyOnHand" INTEGER NOT NULL DEFAULT 0,
    "location" TEXT,
    "categoryId" TEXT,
    CONSTRAINT "Product_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Product" ("active", "categoryId", "defaultPrice", "id", "location", "name", "sku", "type", "vatRate") SELECT "active", "categoryId", "defaultPrice", "id", "location", "name", "sku", "type", "vatRate" FROM "Product";
DROP TABLE "Product";
ALTER TABLE "new_Product" RENAME TO "Product";
CREATE UNIQUE INDEX "Product_sku_key" ON "Product"("sku");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
