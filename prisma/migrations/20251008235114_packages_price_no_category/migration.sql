/*
  Warnings:

  - You are about to drop the column `categoryId` on the `Package` table. All the data in the column will be lost.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Package" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sku" TEXT,
    "name" TEXT NOT NULL,
    "defaultPrice" INTEGER,
    "active" BOOLEAN NOT NULL DEFAULT true
);
INSERT INTO "new_Package" ("active", "defaultPrice", "id", "name", "sku") SELECT "active", "defaultPrice", "id", "name", "sku" FROM "Package";
DROP TABLE "Package";
ALTER TABLE "new_Package" RENAME TO "Package";
CREATE UNIQUE INDEX "Package_sku_key" ON "Package"("sku");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
