-- AlterTable
ALTER TABLE "Booking" ADD COLUMN "returnedAt" DATETIME;
ALTER TABLE "Booking" ADD COLUMN "totalDamageCost" INTEGER;

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_BookingLine" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "bookingId" TEXT NOT NULL,
    "productId" TEXT,
    "rawLabel" TEXT,
    "packageId" TEXT,
    "qty" INTEGER NOT NULL DEFAULT 1,
    "unitPrice" INTEGER,
    "vatRate" INTEGER,
    "isMapped" BOOLEAN NOT NULL DEFAULT false,
    "qtyReturned" INTEGER NOT NULL DEFAULT 0,
    "isDamaged" BOOLEAN NOT NULL DEFAULT false,
    "damageNotes" TEXT,
    "damageCost" INTEGER,
    "returnedAt" DATETIME,
    CONSTRAINT "BookingLine_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "BookingLine_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "BookingLine_packageId_fkey" FOREIGN KEY ("packageId") REFERENCES "Package" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_BookingLine" ("bookingId", "id", "isMapped", "packageId", "productId", "qty", "rawLabel", "unitPrice", "vatRate") SELECT "bookingId", "id", "isMapped", "packageId", "productId", "qty", "rawLabel", "unitPrice", "vatRate" FROM "BookingLine";
DROP TABLE "BookingLine";
ALTER TABLE "new_BookingLine" RENAME TO "BookingLine";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
