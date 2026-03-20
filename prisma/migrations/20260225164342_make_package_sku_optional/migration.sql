-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Package" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sku" TEXT,
    "name" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "defaultPrice" INTEGER,
    "studentPrice" INTEGER,
    "unit" TEXT DEFAULT 'dygn',
    "dealX" INTEGER,
    "dealPrice" INTEGER,
    "studentDealPrice" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_Package" ("active", "createdAt", "dealPrice", "dealX", "defaultPrice", "id", "name", "sku", "studentDealPrice", "studentPrice", "unit", "updatedAt") SELECT "active", "createdAt", "dealPrice", "dealX", "defaultPrice", "id", "name", "sku", "studentDealPrice", "studentPrice", "unit", "updatedAt" FROM "Package";
DROP TABLE "Package";
ALTER TABLE "new_Package" RENAME TO "Package";
CREATE UNIQUE INDEX "Package_sku_key" ON "Package"("sku");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
