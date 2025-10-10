-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Booking" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "source" TEXT,
    "externalRef" TEXT,
    "title" TEXT,
    "pickupAt" DATETIME,
    "returnAt" DATETIME,
    "notesCustomer" TEXT,
    "prepBufferMin" INTEGER DEFAULT 0,
    "postBufferMin" INTEGER DEFAULT 0,
    "paymentMethod" TEXT NOT NULL DEFAULT 'INVOICE',
    "depositAmount" INTEGER,
    "customerId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Booking_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Booking" ("createdAt", "customerId", "externalRef", "id", "notesCustomer", "pickupAt", "postBufferMin", "prepBufferMin", "returnAt", "source", "status", "title", "updatedAt") SELECT "createdAt", "customerId", "externalRef", "id", "notesCustomer", "pickupAt", "postBufferMin", "prepBufferMin", "returnAt", "source", "status", "title", "updatedAt" FROM "Booking";
DROP TABLE "Booking";
ALTER TABLE "new_Booking" RENAME TO "Booking";
CREATE INDEX "Booking_status_idx" ON "Booking"("status");
CREATE INDEX "Booking_pickupAt_idx" ON "Booking"("pickupAt");
CREATE INDEX "Booking_returnAt_idx" ON "Booking"("returnAt");
CREATE INDEX "Booking_customerId_idx" ON "Booking"("customerId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
