/*
  Warnings:

  - You are about to drop the column `externalRef` on the `Booking` table. All the data in the column will be lost.
  - You are about to drop the column `notesInternal` on the `Booking` table. All the data in the column will be lost.

*/
-- CreateTable
CREATE TABLE "Allocation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "productId" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "qty" INTEGER NOT NULL,
    "start" DATETIME NOT NULL,
    "end" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Allocation_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Allocation_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Booking" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "status" TEXT NOT NULL,
    "source" TEXT,
    "title" TEXT,
    "pickupAt" DATETIME,
    "returnAt" DATETIME,
    "notesCustomer" TEXT,
    "prepBufferMin" INTEGER DEFAULT 0,
    "postBufferMin" INTEGER DEFAULT 0,
    "customerId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Booking_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Booking" ("createdAt", "customerId", "id", "notesCustomer", "pickupAt", "postBufferMin", "prepBufferMin", "returnAt", "source", "status", "title", "updatedAt") SELECT "createdAt", "customerId", "id", "notesCustomer", "pickupAt", "postBufferMin", "prepBufferMin", "returnAt", "source", "status", "title", "updatedAt" FROM "Booking";
DROP TABLE "Booking";
ALTER TABLE "new_Booking" RENAME TO "Booking";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
