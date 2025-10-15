-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_DamageRecord" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "bookingId" TEXT NOT NULL,
    "bookingLineId" TEXT,
    "damageType" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "costCents" INTEGER NOT NULL,
    "isProcessed" BOOLEAN NOT NULL DEFAULT false,
    "repairStatus" TEXT NOT NULL DEFAULT 'needs_assessment',
    "repairNotes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "DamageRecord_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "DamageRecord_bookingLineId_fkey" FOREIGN KEY ("bookingLineId") REFERENCES "BookingLine" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_DamageRecord" ("bookingId", "bookingLineId", "costCents", "createdAt", "damageType", "description", "id", "isProcessed", "updatedAt") SELECT "bookingId", "bookingLineId", "costCents", "createdAt", "damageType", "description", "id", "isProcessed", "updatedAt" FROM "DamageRecord";
DROP TABLE "DamageRecord";
ALTER TABLE "new_DamageRecord" RENAME TO "DamageRecord";
CREATE INDEX "DamageRecord_bookingId_idx" ON "DamageRecord"("bookingId");
CREATE INDEX "DamageRecord_repairStatus_idx" ON "DamageRecord"("repairStatus");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
